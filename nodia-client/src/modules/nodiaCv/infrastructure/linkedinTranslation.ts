import { mainInstance } from "../../../config/api";
import { apiPath } from "../../../config/apiPath";
import {
  linkedinTranslationInput, linkedinTranslationReceipt, linkedInTranslationReceiptMatches, type LinkedInTranslationInput,
} from "./linkedinTranslationSchema";

const root = apiPath("/nodia-cv");
const path = (profileId: string) => `${root}/profiles/${encodeURIComponent(profileId)}/linkedin-translations`;

function parseReceipt(data: unknown, profileId: string, key: string) {
  const receipt = linkedinTranslationReceipt.parse(data);
  if (receipt.profile_id !== profileId || receipt.request_key !== key) {
    throw new Error("Unexpected LinkedIn translation identity");
  }
  return receipt;
}

export async function startLinkedInTranslation(profileId: string, input: LinkedInTranslationInput, version: number, signal: AbortSignal) {
  const intent = linkedinTranslationInput.parse(input);
  const { data } = await mainInstance.post<unknown>(path(profileId), intent, {
    signal, expectedAuthSessionVersion: version, retryUnauthorized: false,
  });
  const receipt = parseReceipt(data, profileId, intent.request_key);
  if (!linkedInTranslationReceiptMatches(receipt, intent)) throw new Error("Unexpected LinkedIn translation intent");
  return receipt;
}

export async function readLinkedInTranslation(profileId: string, version: number, signal: AbortSignal, key?: string) {
  if (!key) return null;
  const suffix = `requests/${encodeURIComponent(key)}`;
  const { data } = await mainInstance.get<unknown>(`${path(profileId)}/${suffix}`, { signal, expectedAuthSessionVersion: version });
  return parseReceipt(data, profileId, key);
}
