import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { isAxiosError, isCancel } from "axios";
import { sileo } from "sileo";
import { mainInstance } from "../../../config/api";
import { apiPath } from "../../../config/apiPath";
import { getHttpErrorMessage, notifyHttpError } from "../../../config/httpFeedback";
import { canUseDemoData, demoStorageErrorKey, notifyDemoChange } from "../../../demo/demoQuerySync";
import { authorizationKeys } from "../../../services/authorizationService";
import useAuthStore, { hasActiveSession } from "../../../store/authStore";
import i18n from "../../../translate";
import { DemoLinkedInContentError, readDemoLinkedInContent, writeDemoLinkedInContent } from "./demoLinkedinContent";
import { DemoProfileError } from "./demoProfiles";
import { linkedInContentSchema, linkedInContentWriteSchema, linkedinWriteMatches, type LinkedInContent, type LinkedInContentWrite } from "./linkedinContentSchema";
import { profileWriteMayHaveCommitted } from "./profileWriteFeedback";
import { profileAccessDenied, useProfileScope } from "./profiles";

export {
  linkedInLinkSchema, linkedInVariantInputSchema, linkedInContentWriteSchema, linkedinAboutText,
  linkedinHeadlineLimit, linkedinAboutLimit, linkedinLinkLabelLimit, linkedinLinkUrlLimit,
  type LinkedInContent, type LinkedInContentWrite, type LinkedInVariantInput, type LinkedInVariants, type LinkedInLink,
} from "./linkedinContentSchema";

const pathFor = (id: string) => apiPath(`/nodia-cv/profiles/${encodeURIComponent(id)}/linkedin-content`);

function parseContent(value: unknown, id: string): LinkedInContent {
  const content = linkedInContentSchema.parse(value);
  if (content.profile_id !== id) throw new Error("Unexpected LinkedIn content profile identity");
  return content;
}

type HttpContext = { version: number; signal?: AbortSignal };

export async function fetchLinkedInContent(id: string, { version, signal }: HttpContext) {
  const response = await mainInstance.get<unknown>(pathFor(id), { signal, expectedAuthSessionVersion: version });
  return parseContent(response.data, id);
}

export async function putLinkedInContent(id: string, input: LinkedInContentWrite, context: HttpContext) {
  const command = linkedInContentWriteSchema.parse(input);
  try {
    const response = await mainInstance.put<unknown>(pathFor(id), command, {
      signal: context.signal, expectedAuthSessionVersion: context.version,
    });
    return parseContent(response.data, id);
  } catch (error) {
    // A lost response can mean the conditional PUT already applied. Observe once without replaying it.
    if (!isCancel(error) && !context.signal?.aborted && profileWriteMayHaveCommitted(error)) {
      const observed = await fetchLinkedInContent(id, context).catch(() => undefined);
      if (observed && linkedinWriteMatches(observed, command)) return observed;
    }
    throw error;
  }
}

export function linkedinContentConflict(error: unknown): boolean {
  return error instanceof DemoLinkedInContentError && error.code === "conflict"
    || isAxiosError(error) && error.response?.status === 409;
}

function demoErrorKey(error: unknown) {
  return error instanceof DemoProfileError || error instanceof DemoLinkedInContentError ? error.key : demoStorageErrorKey(error);
}

export function linkedinContentErrorMessage(error: unknown, demo: boolean): string {
  const key = demo && demoErrorKey(error);
  return key ? i18n.t(key) : getHttpErrorMessage(error);
}

function linkedInQueryKey(profileId: string | null, demo: boolean, scope: ReturnType<typeof useProfileScope>["scope"]) {
  return demo
    ? ["demo", "cv-linkedin-content", scope[2], profileId] as const
    : [...scope, "linkedin-content", profileId] as const;
}

type LinkedInQueryKey = ReturnType<typeof linkedInQueryKey>;

function currentLinkedInScope(key: LinkedInQueryKey) {
  const auth = useAuthStore.getState();
  return auth.sessionVersion === key[2] && (key[0] === "demo" ? canUseDemoData() : auth.user?.id === key[1] && hasActiveSession(auth));
}

function useLinkedInScope(profileId: string | null, demo: boolean) {
  const { scope, active } = useProfileScope();
  const sessionStatus = useAuthStore(state => state.sessionStatus);
  const enabled = profileId !== null && (demo ? sessionStatus === "anonymous" && canUseDemoData() : active);
  return { enabled, queryKey: linkedInQueryKey(profileId, demo, scope) };
}

function notifyLinkedInError(error: unknown, demo: boolean) {
  if (!demo) {
    notifyHttpError(error);
    return;
  }
  const key = demoErrorKey(error);
  if (key) sileo.error({ title: i18n.t(key) });
}

function clearDeniedQueries(client: QueryClient, error: unknown, key: LinkedInQueryKey) {
  if (key[0] === "demo" || !profileAccessDenied(error)) return;
  void client.invalidateQueries({ queryKey: [...authorizationKeys.context(), key[1]] });
  client.removeQueries({ queryKey: key.slice(0, 3), type: "inactive" });
}

export function useLinkedInContent(profileId: string | null, demo: boolean) {
  const { enabled, queryKey } = useLinkedInScope(profileId, demo);
  return useQuery({
    queryKey,
    enabled,
    gcTime: 0, retry: false,
    networkMode: "always",
    refetchOnWindowFocus: "always",
    meta: { errorNotification: "handled-locally" },
    queryFn: async ({ signal, queryKey: key, client }) => {
      const id = key[0] === "demo" ? key[3] : key[4];
      const visitor = key[0] === "demo";
      if (id === null || !currentLinkedInScope(key)) throw new DOMException("CV profile context ended", "AbortError");
      try {
        const record = visitor ? await readDemoLinkedInContent(id, signal)
          : await fetchLinkedInContent(id, { version: key[2], signal });
        if (!currentLinkedInScope(key)) throw new DOMException("CV profile context ended", "AbortError");
        return record;
      } catch (error) {
        if (!signal.aborted && currentLinkedInScope(key)) {
          clearDeniedQueries(client, error, key);
          notifyLinkedInError(error, visitor);
        }
        throw error;
      }
    },
  });
}

export function useWriteLinkedInContent(profileId: string | null, demo: boolean) {
  const { queryKey } = useLinkedInScope(profileId, demo);
  const client = useQueryClient();
  return useMutation({
    mutationKey: queryKey,
    gcTime: 0, retry: false, networkMode: "always",
    mutationFn: async (input: LinkedInContentWrite) => {
      if (profileId === null || !currentLinkedInScope(queryKey)) throw new DOMException("CV profile context ended", "AbortError");
      const record = demo ? await writeDemoLinkedInContent(profileId, input)
        : await putLinkedInContent(profileId, input, { version: queryKey[2] });
      if (!currentLinkedInScope(queryKey)) throw new DOMException("CV profile context ended", "AbortError");
      return record;
    },
    onSuccess: async record => {
      if (record.profile_id !== profileId || !currentLinkedInScope(queryKey)) return;
      await client.cancelQueries({ queryKey, exact: true });
      if (!currentLinkedInScope(queryKey)) return;
      client.setQueryData(queryKey, record);
      if (demo) void notifyDemoChange(client);
      sileo.success({ title: i18n.t("nodiaCv:linkedin_saved") });
    },
    onError: error => {
      if (!currentLinkedInScope(queryKey)) return;
      clearDeniedQueries(client, error, queryKey);
      notifyLinkedInError(error, demo);
      if (linkedinContentConflict(error)) void client.invalidateQueries({ queryKey, exact: true });
    },
  });
}
