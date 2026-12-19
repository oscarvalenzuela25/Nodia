import { useQuery } from "@tanstack/react-query";
import { mainInstance } from "../../../config/api";
import { apiPath } from "../../../config/apiPath";
import { notifyHttpError } from "../../../config/httpFeedback";
import useAuthStore, { hasActiveSession } from "../../../store/authStore";
import {
  linkedinGenerationInput, linkedinGenerationReceipt, linkedinPromptCatalog, linkedInReceiptMatches,
  type LinkedInGenerationInput,
} from "./linkedinGenerationSchema";
import { useProfileScope } from "./profiles";

const root = apiPath("/nodia-cv");
const path = (profileId: string) => `${root}/profiles/${encodeURIComponent(profileId)}/linkedin-generations`;

export type LinkedInGenerationScope = ReturnType<typeof useProfileScope>["scope"];

export function linkedInGenerationSession(scope: LinkedInGenerationScope) {
  const auth = useAuthStore.getState();
  return hasActiveSession(auth) && auth.user?.id === scope[1] && auth.sessionVersion === scope[2];
}

export function useLinkedInPrompts() {
  const { scope, active } = useProfileScope();
  return useQuery({
    queryKey: [...scope, "linkedin-prompts"] as const,
    enabled: active, gcTime: 0, retry: false, networkMode: "always",
    meta: { errorNotification: "handled-locally" },
    queryFn: async ({ signal, queryKey }) => {
      try {
        const { data } = await mainInstance.get<unknown>(`${root}/linkedin-generation-prompts`, {
          signal, expectedAuthSessionVersion: queryKey[2],
        });
        return linkedinPromptCatalog.parse(data);
      } catch (error) {
        if (!signal.aborted && linkedInGenerationSession(["nodiaCv", queryKey[1], queryKey[2]])) notifyHttpError(error);
        throw error;
      }
    },
  });
}

function parseReceipt(data: unknown, profileId: string, key?: string) {
  const receipt = linkedinGenerationReceipt.parse(data);
  if (receipt.profile_id !== profileId || (key && receipt.request_key !== key)) {
    throw new Error("Unexpected LinkedIn generation identity");
  }
  return receipt;
}

export async function startLinkedInGeneration(profileId: string, input: LinkedInGenerationInput, version: number, signal: AbortSignal) {
  const intent = linkedinGenerationInput.parse(input);
  const { data } = await mainInstance.post<unknown>(path(profileId), intent, {
    signal, expectedAuthSessionVersion: version, retryUnauthorized: false,
  });
  const receipt = parseReceipt(data, profileId);
  if (!linkedInReceiptMatches(receipt, intent)) throw new Error("Unexpected LinkedIn generation intent");
  return receipt;
}

export async function readLinkedInGeneration(profileId: string, version: number, signal: AbortSignal, key?: string) {
  const suffix = key ? `requests/${encodeURIComponent(key)}` : "current";
  const { data } = await mainInstance.get<unknown>(`${path(profileId)}/${suffix}`, { signal, expectedAuthSessionVersion: version });
  return data === null && !key ? null : parseReceipt(data, profileId, key);
}
