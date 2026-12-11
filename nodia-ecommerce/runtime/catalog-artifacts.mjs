import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, readdir, rename, stat, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { preparedDocument, scopeSchema } from "./catalog-cache-policy.mjs";

export const maxDocumentBytes = 512 * 1024;
export const maxPreparedRoutes = 512;
export const maxPreparedBytes = 16 * 1024 * 1024;

const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
const artifactFile = /^doc-[a-f0-9]{64}\.bin$/;
const safeHeaderValue = z.string().max(8192).regex(/^[^\r\n\0]*$/);
const preservedHeaders = [
  "content-type", "content-language", "content-security-policy", "x-content-type-options",
  "x-robots-tag", "referrer-policy", "permissions-policy", "cross-origin-opener-policy",
  "cross-origin-resource-policy", "cross-origin-embedder-policy",
];
const targetSchema = z.string().max(256).refine((target) => preparedDocument(target) !== null);
const entrySchema = z.strictObject({
  file: z.string().regex(artifactFile),
  size: z.number().int().min(1).max(maxDocumentBytes),
  headers: z.partialRecord(z.enum(preservedHeaders), safeHeaderValue),
});
const manifestSchema = z.strictObject({
  format: z.literal(1),
  build: z.string().max(128),
  scope: scopeSchema,
  entries: z.array(z.tuple([targetSchema, entrySchema])).max(maxPreparedRoutes),
  dirty: z.array(targetSchema).max(maxPreparedRoutes),
});

export function documentHeaders(headers, target) {
  if (headers.has("set-cookie") || headers.has("vary") || headers.has("content-encoding")) return null;
  const contentType = headers.get("content-type")?.split(";", 1)[0].trim();
  const accepted = target === "/sitemap.xml" ? ["application/xml", "text/xml"]
    : target === "/robots.txt" ? ["text/plain"] : ["text/html"];
  if (!accepted.includes(contentType)) return null;
  const entries = preservedHeaders.filter((name) => headers.has(name)).map((name) => [name, headers.get(name)]);
  return entries.every(([, value]) => safeHeaderValue.safeParse(value).success) ? Object.fromEntries(entries) : null;
}

export async function readRenderedBody(response) {
  if (!response.body) return Buffer.alloc(0);
  const reader = response.body.getReader();
  const parts = [];
  let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return Buffer.concat(parts, size);
      size += value.byteLength;
      if (size > maxDocumentBytes) {
        await reader.cancel();
        return null;
      }
      parts.push(value);
    }
  } finally {
    reader.releaseLock();
  }
}

export function catalogArtifacts(directory, host, build) {
  const path = join(directory, digest(build), digest(host));
  const manifest = join(path, "manifest.json");

  async function writeAtomically(file, bytes) {
    await mkdir(path, { recursive: true, mode: 0o700 });
    const temporary = join(path, "write-" + randomUUID() + ".tmp");
    try {
      await writeFile(temporary, bytes, { flag: "wx", mode: 0o600 });
      await rename(temporary, file);
    } finally {
      await unlink(temporary).catch(() => undefined);
    }
  }

  return {
    async load() {
      try {
        if ((await stat(manifest)).size > 2 * 1024 * 1024) return null;
        const parsed = manifestSchema.safeParse(JSON.parse(await readFile(manifest, "utf8")));
        if (!parsed.success || parsed.data.scope.host !== host || parsed.data.build !== build) return null;
        const { scope, entries, dirty } = parsed.data;
        if (entries.some(([target, entry]) => !documentHeaders(new Headers(entry.headers), target))) return null;
        return { scope, entries: new Map(entries), dirty: new Set(dirty) };
      } catch {
        return null;
      }
    },
    async read(entry) {
      try {
        const body = await readFile(join(path, entry.file));
        return body.length === entry.size && entry.file === "doc-" + digest(body) + ".bin" ? body : null;
      } catch {
        return null;
      }
    },
    async write(body, headers) {
      const file = "doc-" + digest(body) + ".bin";
      await writeAtomically(join(path, file), body);
      return { file, size: body.length, headers };
    },
    save({ scope, entries, dirty }) {
      const next = { format: 1, build, scope, entries: [...entries], dirty: [...dirty] };
      return writeAtomically(manifest, JSON.stringify(next));
    },
    async prune(preserved) {
      const files = await readdir(path).catch(() => []);
      for (const file of files) {
        if (artifactFile.test(file) && !preserved.has(file)) {
          await unlink(join(path, file)).catch(() => undefined);
        }
      }
    },
  };
}
