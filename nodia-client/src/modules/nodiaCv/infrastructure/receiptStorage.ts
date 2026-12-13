import { z } from "zod";

const key = "nodia-cv-recovery";
const markerSchema = z.object({
  owner: z.string(),
  requestKey: z.uuidv4(),
  previousKeys: z.array(z.uuidv4()).optional(),
  pending: z.record(z.uuidv4(), z.string().regex(/^[a-f0-9]{64}$/)).optional().catch(undefined),
});

type ReceiptReference = { requestKey: string; pendingFingerprint?: string };

function readMarker() {
  try {
    const stored = window.sessionStorage.getItem(key);
    return stored ? markerSchema.safeParse(JSON.parse(stored)).data : undefined;
  } catch {
    return undefined;
  }
}

export function cvReceiptReferences(owner?: string): ReceiptReference[] {
  const marker = readMarker();
  if (!marker || marker.owner !== owner) return [];
  return [marker.requestKey, ...(marker.previousKeys ?? [])].map(requestKey => ({
    requestKey,
    pendingFingerprint: marker.pending?.[requestKey],
  }));
}

export function cvRecoveryKeys(owner?: string) {
  return cvReceiptReferences(owner).map(reference => reference.requestKey);
}

export async function cvReceiptFingerprint(identity: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(identity));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

function writeReferences(owner: string, references: ReceiptReference[]) {
  try {
    const [requestKey, ...previousKeys] = references.map(reference => reference.requestKey);
    if (requestKey) {
      const pending = Object.fromEntries(references.flatMap(reference =>
        reference.pendingFingerprint ? [[reference.requestKey, reference.pendingFingerprint]] : []));
      window.sessionStorage.setItem(key, JSON.stringify({
        owner,
        requestKey,
        previousKeys: previousKeys.length ? previousKeys : undefined,
        pending: Object.keys(pending).length ? pending : undefined,
      }));
    } else {
      window.sessionStorage.removeItem(key);
    }
  } catch {
    // In-memory recovery still works when this tab cannot access storage.
  }
}

export function rememberCvReceipt(owner: string, requestKey: string, pendingFingerprint?: string) {
  const otherReferences = cvReceiptReferences(owner).filter(reference => reference.requestKey !== requestKey);
  writeReferences(owner, [{ requestKey, pendingFingerprint }, ...otherReferences]);
}

export function clearCvReceipt(owner: string, requestKey: string) {
  const references = cvReceiptReferences(owner);
  const remaining = references.filter(reference => reference.requestKey !== requestKey);
  if (remaining.length !== references.length) writeReferences(owner, remaining);
}

export function discardOtherCvReceipt(owner?: string) {
  const marker = readMarker();
  if (marker && marker.owner !== owner) writeReferences(marker.owner, []);
}
