import {
  cacheHost, catalogInvalidation, controlledResponse, preparedDocument, privateCache, sameEpoch,
} from "./catalog-cache-policy.mjs";
import {
  catalogArtifacts, documentHeaders, maxPreparedBytes, maxPreparedRoutes, readRenderedBody,
} from "./catalog-artifacts.mjs";

const maxQueuedDocuments = 8;
const maxResidentHosts = 32;

function responseFor(target, resolution) {
  const location = resolution.status === 308 ? "https://" + resolution.canonicalHost + target : undefined;
  return controlledResponse(resolution.status, location);
}

function documentResponse({ status, headers, body }, cacheStatus) {
  const responseHeaders = new Headers(headers);
  responseHeaders.set("Cache-Control", privateCache);
  responseHeaders.set("X-Nodia-Document-Cache", cacheStatus);
  responseHeaders.set("Content-Length", String(body.length));
  return new Response(body.length ? body : null, { status, headers: responseHeaders });
}

function scheduleIo(record, work) {
  const next = record.io.then(work);
  record.io = next.catch(() => undefined);
  return next;
}

function insertDocument(snapshot, target, document) {
  snapshot.entries.delete(target);
  snapshot.entries.set(target, document);
  let bytes = [...snapshot.entries.values()].reduce((total, entry) => total + entry.size, 0);
  for (const [path, entry] of snapshot.entries) {
    if (snapshot.entries.size <= maxPreparedRoutes && bytes <= maxPreparedBytes) break;
    snapshot.entries.delete(path);
    bytes -= entry.size;
  }
}

export class CatalogDocumentCache {
  #hosts = new Map();
  #renders = new Map();
  #renderTail = Promise.resolve();
  #pollIndex = 0;
  #pollPending;

  constructor({ directory, build, revision, render }) {
    this.directory = directory;
    this.build = build;
    this.revision = revision;
    this.render = render;
  }

  async request(url, target) {
    if (!preparedDocument(target)) return null;
    const host = cacheHost(url.hostname);
    if (!host) return controlledResponse(404);

    // Read bytes aside from authority. Even a complete file can only be served after the host/revision check.
    const known = this.#hosts.get(host);
    if (known) {
      this.#hosts.delete(host);
      this.#hosts.set(host, known);
    }
    const candidate = known?.active?.entries.get(target);
    const stored = candidate ? await known.artifacts.read(candidate) : null;
    for (let attempt = 0; attempt < 2; attempt++) {
      const observed = await this.#observe(host);
      if (observed.status !== 200) return responseFor(target, observed);
      const { record, snapshot } = observed;
      const entry = snapshot.entries.get(target);
      if (entry) {
        if (!this.#isCurrent(record, snapshot)) continue;
        if (entry === candidate && stored) {
          return documentResponse({ status: 200, headers: entry.headers, body: stored }, "hit");
        }
        const body = await record.artifacts.read(entry);
        if (body) {
          const latest = await this.revision.read(host);
          if (latest.status !== 200) return responseFor(target, latest);
          if (!this.#isCurrent(record, snapshot) || !sameEpoch(snapshot.scope, latest.scope)) continue;
          return documentResponse({ status: 200, headers: entry.headers, body }, "hit");
        }
      }
      const result = await this.#regenerate(record, snapshot, target);
      if (result.retry) continue;
      if (result.bypass) return null;
      if (result.denied) return responseFor(target, result.denied);
      return documentResponse(result, "miss");
    }
    return controlledResponse(503);
  }

  async #observe(host) {
    let record = this.#hosts.get(host);
    if (!record) {
      const authorized = await this.revision.read(host);
      if (authorized.status !== 200) return authorized;
      record = this.#hosts.get(host);
      if (!record) {
        if (this.#hosts.size >= maxResidentHosts) {
          const idle = [...this.#hosts].find(([, store]) => !store.reading && !store.rendering && !store.saving);
          if (!idle) return { status: 503 };
          this.#hosts.delete(idle[0]);
        }
        const artifacts = catalogArtifacts(this.directory, host, this.build);
        record = {
          artifacts, active: null, acked: null, io: Promise.resolve(), needsSave: false, reading: 0, rendering: 0,
        };
        record.loaded = artifacts.load().then((manifest) => { record.active = manifest; });
        this.#hosts.set(host, record);
      }
    }
    record.reading++;
    try {
      await record.loaded;
      for (let attempt = 0; attempt < 2; attempt++) {
        const previous = record.active;
        const result = await this.revision.read(host, previous?.scope.catalogRevision);
        if (result.status !== 200) return result;
        if (record.active && sameEpoch(record.active.scope, result.scope)) {
          return { status: 200, record, snapshot: record.active };
        }
        if (record.active !== previous) continue;
        const entries = new Map();
        const dirty = new Set(previous?.dirty);
        if (previous) {
          const invalidates = catalogInvalidation(previous.scope, result.scope, result.changes);
          for (const [target, entry] of previous.entries) {
            if (invalidates(target)) dirty.add(target);
            else entries.set(target, entry);
          }
        }
        while (dirty.size > maxPreparedRoutes) dirty.delete(dirty.values().next().value);
        record.active = { scope: result.scope, entries, dirty };
        record.needsSave = true;
        void this.#persist(record);
        return { status: 200, record, snapshot: record.active };
      }
    } finally {
      record.reading--;
    }
    return { status: 503 };
  }

  #isCurrent(record, snapshot) {
    return this.#hosts.get(snapshot.scope.host) === record && record.active === snapshot;
  }

  #persist(record) {
    if (record.saving) return record.saving;
    record.saving = scheduleIo(record, async () => {
      let persisted = record.active;
      while (record.needsSave) {
        record.needsSave = false;
        persisted = record.active;
        const saved = { ...persisted, entries: new Map(persisted.entries), dirty: new Set(persisted.dirty) };
        try {
          await record.artifacts.save(saved);
          const preserved = new Set([...saved.entries.values(), ...record.active.entries.values()].map((entry) => entry.file));
          await record.artifacts.prune(preserved);
        } catch {
          record.needsSave = true;
          return;
        }
      }
      const { host, storeId, catalogRevision } = persisted.scope;
      const ack = storeId + ":" + catalogRevision;
      if (record.acked !== ack && await this.revision.acknowledge(host, catalogRevision)) record.acked = ack;
    }).catch(() => undefined).finally(() => { record.saving = undefined; });
    return record.saving;
  }

  #regenerate(record, snapshot, target) {
    const key = JSON.stringify([snapshot.scope, target]);
    const existing = this.#renders.get(key);
    if (existing) return existing;
    if (this.#renders.size >= maxQueuedDocuments) return Promise.resolve({ denied: { status: 503 } });
    if (!this.#isCurrent(record, snapshot)) return Promise.resolve({ retry: true });
    record.rendering++;
    const pending = this.#renderTail
      .then(() => this.#produce(record, snapshot, target))
      .catch(() => ({ denied: { status: 503 } }))
      .finally(() => {
        record.rendering--;
        this.#renders.delete(key);
      });
    this.#renderTail = pending.then(() => undefined);
    this.#renders.set(key, pending);
    return pending;
  }

  async #produce(record, snapshot, target) {
    if (!this.#isCurrent(record, snapshot)) return { retry: true };
    const { scope } = snapshot;
    const response = await this.render(new Request("https://" + scope.host + target, {
      signal: AbortSignal.timeout(15_000),
    }));
    const preparedHeaders = documentHeaders(response.headers, target);
    if ((response.status === 200 && !preparedHeaders) || response.headers.has("set-cookie")) {
      await response.body?.cancel();
      return { bypass: true };
    }
    const body = await readRenderedBody(response);
    if (!body) return { bypass: true };
    if (response.status >= 500) return { denied: { status: 503 } };

    return scheduleIo(record, async () => {
      if (!this.#isCurrent(record, snapshot)) return { retry: true };
      const storable = response.status === 200 && body.length > 0;
      const document = storable ? await record.artifacts.write(body, preparedHeaders).catch(() => null) : null;
      const latest = await this.revision.read(scope.host);
      if (latest.status !== 200) return { denied: latest };
      if (!this.#isCurrent(record, snapshot) || !sameEpoch(scope, latest.scope)) return { retry: true };
      if (document) insertDocument(snapshot, target, document);
      const finishedDirtyRoute = (document || !storable) && snapshot.dirty.delete(target);
      if (document || finishedDirtyRoute) {
        record.needsSave = true;
        void this.#persist(record);
      }
      return { status: response.status, headers: response.headers, body };
    });
  }

  sweep() {
    if (this.#pollPending) return this.#pollPending;
    this.#pollPending = this.#poll().catch(() => undefined).finally(() => { this.#pollPending = undefined; });
    return this.#pollPending;
  }

  async #poll() {
    const hosts = [...this.#hosts.keys()];
    if (!hosts.length) return;
    this.#pollIndex %= hosts.length;
    const host = hosts[this.#pollIndex++];
    const observed = await this.#observe(host);
    if (observed.status !== 200) return;
    const { record, snapshot } = observed;
    if (!this.#isCurrent(record, snapshot)) return;
    await this.#persist(record);
    const target = snapshot.dirty.values().next().value;
    if (!target) return;
    const regenerated = await this.#regenerate(record, snapshot, target);
    if (regenerated.bypass && this.#isCurrent(record, snapshot)) {
      snapshot.dirty.delete(target);
      record.needsSave = true;
    }
    await this.#persist(record);
  }
}
