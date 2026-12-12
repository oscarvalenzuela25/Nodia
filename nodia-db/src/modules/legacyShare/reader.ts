import { z } from "zod";
import { importByteLimits, type ImportResult } from "../formats/application/formatTypes";
import { workerJob } from "../formats/application/workerJob";
import { fitsDiagram } from "../formats/domain/importPlan";
import type { DiagramDocument } from "../library/domain/document";

export type ShareProblem = "disabled" | "invalid" | "notFound" | "timeout" | "unavailable";
export type ShareResult = { ok: true; document: DiagramDocument } | { ok: false; problem: ShareProblem };

const invalid = { ok: false, problem: "invalid" } as const;
const envelope = z.object({
  data: z.object({
    // The DB-00 response had no id. Check it whenever the broker supplies one.
    id: z.string().optional(),
    files: z.object({
      "share.json": z.object({
        filename: z.literal("share.json").optional(),
        truncated: z.literal(false).optional(),
        content: z.string().min(1),
      }),
    }),
  }),
});

function isHttpsOrigin(origin: string | null): origin is string {
  if (!origin) return false;
  try {
    const url = new URL(origin);
    return url.protocol === "https:" && url.origin === origin;
  } catch {
    return false;
  }
}

async function readEnvelope(response: Response, signal: AbortSignal): Promise<string | null> {
  const limit = importByteLimits.json;
  const mime = response.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (mime !== "application/json" || !response.body || Number(response.headers.get("content-length")) > limit) return null;

  // Bound decoded bytes even if Content-Length is absent or measures compressed data.
  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  const stopReading = () => { void reader.cancel().catch(() => undefined); };
  signal.addEventListener("abort", stopReading, { once: true });
  let bytes = 0;
  let text = "";
  try {
    while (true) {
      const chunk = await reader.read();
      bytes += chunk.value?.byteLength ?? 0;
      if (bytes > limit) return null;
      try {
        text += decoder.decode(chunk.value, { stream: !chunk.done });
      } catch {
        return null;
      }
      if (chunk.done) return text;
    }
  } finally {
    signal.removeEventListener("abort", stopReading);
    reader.releaseLock();
  }
}

function shareContent(text: string, id: string): string | null {
  try {
    const parsed = envelope.safeParse(JSON.parse(text));
    if (!parsed.success) return null;
    const { data } = parsed.data;
    if (data.id !== undefined && data.id !== id) return null;
    return data.files["share.json"].content;
  } catch {
    return null;
  }
}

async function decodeCopy(text: string, id: string, signal: AbortSignal): Promise<ShareResult> {
  const result = await workerJob<{ text: string; name: string }, ImportResult>(
    () => new Worker(new URL("../formats/application/readJson.worker.ts", import.meta.url), { type: "module" }),
    { text, name: "" }, signal,
  );
  if (!result.ok) return invalid;
  const { document } = result;
  const { loadedFromGistId, gistId, extras } = document.metadata;
  if (document.kind !== "diagram" || !document.name.trim() || !fitsDiagram(document.content)
    || (loadedFromGistId && loadedFromGistId !== id) || (gistId && gistId !== id)) return invalid;

  // A snapshot can supply provenance, never a local key or a remote write target.
  return { ok: true, document: {
    ...document,
    id: crypto.randomUUID(),
    metadata: { loadedFromGistId: id, lastModified: null, extras },
  } };
}

/** brokerOrigin must come from the application's qualified configuration, never from the link. */
export async function readLegacyShare(
  search: string, brokerOrigin: string | null, signal: AbortSignal,
): Promise<ShareResult> {
  signal.throwIfAborted();
  const ids = new URLSearchParams(search).getAll("shareId");
  if (ids.length !== 1 || !/^[A-Za-z0-9_-]{1,128}$/.test(ids[0])) return invalid;
  if (!isHttpsOrigin(brokerOrigin)) return { ok: false, problem: "disabled" };

  const request = new AbortController();
  const cancel = () => request.abort();
  signal.addEventListener("abort", cancel, { once: true });
  const timer = window.setTimeout(cancel, 12_000);
  try {
    const response = await fetch(brokerOrigin + "/gists/" + ids[0], {
      method: "GET", mode: "cors", credentials: "omit", redirect: "error",
      referrerPolicy: "no-referrer", cache: "no-store", signal: request.signal,
    });
    request.signal.throwIfAborted();
    if (response.status === 404) return { ok: false, problem: "notFound" };
    if (response.status !== 200) return { ok: false, problem: "unavailable" };
    const text = await readEnvelope(response, request.signal);
    request.signal.throwIfAborted();
    const content = text && shareContent(text, ids[0]);
    if (!content) return invalid;
    return await decodeCopy(content, ids[0], request.signal);
  } catch {
    signal.throwIfAborted();
    return { ok: false, problem: request.signal.aborted ? "timeout" : "unavailable" };
  } finally {
    window.clearTimeout(timer);
    signal.removeEventListener("abort", cancel);
    request.abort();
  }
}
