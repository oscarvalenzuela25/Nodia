import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { importByteLimits, type ImportResult } from "../../modules/formats/application/formatTypes";
import { parseImportedJson } from "../../modules/formats/application/readJson";
import { readLegacyShare } from "../../modules/legacyShare/reader";

const origin = "https://broker.invalid";
const search = "?shareId=db00-ok";
const sample = {
  title: "Diagrama de prueba",
  database: "generic",
  tables: [{
    id: 7, name: "legacy_probe_item", x: 0, y: 0, color: "#536D96",
    fields: [{ id: 0, name: "id", type: "INTEGER", primary: true, notNull: true }],
  }],
  relationships: [], subjectAreas: [], notes: [],
  transform: { pan: { x: 22, y: -3 }, zoom: 1.25 },
  customTypes: { generic: { MONEY: { name: "MONEY" } } },
};

function snapshot(document: unknown = sample, id?: string): Response {
  return Response.json({ data: { id, files: { "share.json": { content: JSON.stringify(document) } } } });
}

const get = vi.fn<typeof fetch>();

// jsdom lacks Worker. Run the same JSON parser across an asynchronous boundary.
class JsonWorker {
  onmessage?: (event: { data: ImportResult }) => void;
  terminate = vi.fn();

  postMessage({ text, name }: { text: string; name: string }) {
    queueMicrotask(() => this.onmessage?.({ data: parseImportedJson(text, name) }));
  }
}

function read(query = search, broker: string | null = origin) {
  return readLegacyShare(query, broker, new AbortController().signal);
}

beforeEach(() => {
  get.mockReset();
  vi.stubGlobal("fetch", get);
  vi.stubGlobal("Worker", JsonWorker);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("historical link reader", () => {
  it("reads the DB-00 envelope without sending credentials, following redirects or accepting a broker from the query", async () => {
    get.mockResolvedValueOnce(snapshot());
    const result = await read("?broker=https://untrusted.invalid&shareId=db00%2Dok&theme=light");
    expect(get).toHaveBeenCalledExactlyOnceWith(origin + "/gists/db00-ok", expect.objectContaining({
      method: "GET", mode: "cors", credentials: "omit", redirect: "error", cache: "no-store", referrerPolicy: "no-referrer",
    }));
    expect(result).toMatchObject({
      ok: true,
      document: {
        kind: "diagram", name: sample.title, database: sample.database, viewport: sample.transform,
        content: { tables: [{ id: 7, fields: [{ id: 0, primary: true }] }] },
        metadata: { loadedFromGistId: "db00-ok", extras: { customTypes: sample.customTypes } },
      },
    });
  });

  it("assigns a fresh identity and strips local keys and write references", async () => {
    get.mockResolvedValueOnce(snapshot({
      ...sample, diagramId: "existing", id: 17, gistId: "db00-ok", loadedFromGistId: "db00-ok",
    }, "db00-ok"));
    const result = await read();
    expect.assert(result.ok);
    expect(result.document.id).not.toBe("existing");
    expect(result.document.metadata).toEqual({
      loadedFromGistId: "db00-ok", lastModified: null, extras: { customTypes: sample.customTypes },
    });
  });

  it("does not request a missing or noncanonical HTTPS broker", async () => {
    for (const broker of [null, "not a URL", "http://localhost:5000", "https://u:p@broker.invalid",
      origin + "/path", origin + "?q=1", origin + "#fragment"]) {
      expect(await read(search, broker)).toEqual({ ok: false, problem: "disabled" });
    }
    expect(get).not.toHaveBeenCalled();
  });

  it("rejects ambiguous, unsafe and double-encoded IDs before fetching", async () => {
    for (const query of ["", "?shareId=", "?shareId=1&shareId=2", "?shareId=..", "?shareId=a%2Fb",
      "?shareId=%252F", "?shareId=%0A", "?shareId=id%3Fkey", "?shareId=" + "x".repeat(129)]) {
      expect(await read(query)).toEqual({ ok: false, problem: "invalid" });
    }
    expect(get).not.toHaveBeenCalled();
  });

  it("distinguishes missing links from network and service errors without retries", async () => {
    get.mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockRejectedValueOnce(new TypeError("offline"));
    expect(await read()).toEqual({ ok: false, problem: "notFound" });
    expect(await read()).toEqual({ ok: false, problem: "unavailable" });
    expect(await read()).toEqual({ ok: false, problem: "unavailable" });
    expect(get).toHaveBeenCalledTimes(3);
  });

  it("does not accept incomplete files, conflicting identities, templates or unsafe content", async () => {
    for (const response of [
      new Response("<html>"), Response.json({ data: {} }),
      Response.json({ data: { files: { "share.json": { content: "{bad" } } } }),
      Response.json({ data: { files: { "share.json": { content: JSON.stringify(sample), truncated: true } } } }),
      snapshot(sample, "another"), snapshot({ ...sample, loadedFromGistId: "another" }),
      snapshot({ ...sample, gistId: "another" }), snapshot({ ...sample, templateId: "template" }),
      snapshot({ ...sample, tables: [sample.tables[0], sample.tables[0]] }),
      snapshot({ ...sample, customTypes: { constructor: "invalid" } }),
    ]) {
      get.mockResolvedValueOnce(response);
      expect(await read()).toEqual({ ok: false, problem: "invalid" });
    }
  });

  it("enforces JSON byte limits even when Content-Length lies and reuses the diagram complexity budget", async () => {
    const valid = await snapshot().text();
    const overLimit = new Response(valid.padEnd(importByteLimits.json + 1), {
      headers: { "content-type": "application/json", "content-length": "100" },
    });
    get.mockResolvedValueOnce(overLimit);
    expect(await read()).toEqual({ ok: false, problem: "invalid" });

    const tables = Array.from({ length: 2001 }, (_, id) => ({ ...sample.tables[0], id }));
    get.mockResolvedValueOnce(snapshot({ ...sample, tables }));
    expect(await read()).toEqual({ ok: false, problem: "invalid" });
  });

  it("stops stalled streams after headers and distinguishes malformed UTF-8 from loss of service", async () => {
    vi.useFakeTimers();
    const headers = { "content-type": "application/json" };
    const cancel = vi.fn();
    get.mockResolvedValueOnce(new Response(new ReadableStream({ cancel }), { headers }))
      .mockResolvedValueOnce(new Response(new Uint8Array([0xff]), { headers }))
      .mockResolvedValueOnce(new Response(new ReadableStream({
        start(controller) { controller.error(new Error("lost connection")); },
      }), { headers }));
    const stalled = read();
    await vi.advanceTimersByTimeAsync(12_000);
    expect(await stalled).toEqual({ ok: false, problem: "timeout" });
    expect(cancel).toHaveBeenCalledOnce();
    expect(await read()).toEqual({ ok: false, problem: "invalid" });
    expect(await read()).toEqual({ ok: false, problem: "unavailable" });
  });

  it("aborts a stalled request and propagates navigation cancellation separately", async () => {
    vi.useFakeTimers();
    get.mockImplementation((_url, options) => new Promise((_resolve, reject) => {
      options?.signal?.addEventListener("abort", () => reject(options.signal?.reason));
    }));
    const stalled = read();
    await vi.advanceTimersByTimeAsync(12_000);
    expect(await stalled).toEqual({ ok: false, problem: "timeout" });

    const navigation = new AbortController();
    const cancelled = readLegacyShare(search, origin, navigation.signal);
    navigation.abort();
    await expect(cancelled).rejects.toBe(navigation.signal.reason);
    expect(vi.getTimerCount()).toBe(0);
  });
});
