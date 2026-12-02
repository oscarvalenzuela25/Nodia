import { useCallback, useEffect, useRef } from "react";
import { useMutation } from "@tanstack/react-query";
import { sileo } from "sileo";
import { getServerErrorCode } from "../../../config/axiosInstance";
import { notifyHttpError } from "../../../config/httpFeedback";
import useAuthStore, { hasActiveSession } from "../../../store/authStore";
import i18n from "../../../translate";
import { prepareCvProfileDraft } from "./generations";
import type { CvProfileDraftInput } from "./generationSchema";
import type { ProfileRecord } from "./profileSchema";
import { profileAccessDenied, useProfileScope } from "./profiles";
import { cvHttpStatus } from "./useCvGenerationWorkflow";

type Attempt = {
  identity: string;
  version: number;
  profile: ProfileRecord;
  input: CvProfileDraftInput;
};

export function useCvProfileDraft(
  enabled: boolean,
  profile: ProfileRecord | undefined,
  language: CvProfileDraftInput["language"],
  onDenial: () => void,
) {
  const { scope, active } = useProfileScope();
  const [, actor, version] = scope;
  const identity = enabled && active && profile ? JSON.stringify([actor, version, profile.id, profile.revision, language]) : null;
  const current = useRef<Attempt | null>(null);
  const visibleIdentity = useRef<string | null>(null);
  const applies = (attempt: Attempt) => {
    const auth = useAuthStore.getState();
    return current.current === attempt && visibleIdentity.current === attempt.identity &&
      auth.user?.id === actor && auth.sessionVersion === attempt.version && hasActiveSession(auth);
  };
  const { mutate, reset, variables, isPending, data, error } = useMutation({
    mutationFn: ({ input, version }: Attempt) => prepareCvProfileDraft(input, version),
    gcTime: 0,
    networkMode: "always",
    retry: false,
    onSuccess: (_value, attempt) => {
      if (applies(attempt)) sileo.success({ title: i18n.t("nodiaCv:generation_profile_ready") });
    },
    onError: (failure, attempt) => {
      if (!applies(attempt)) return;
      if (profileAccessDenied(failure)) onDenial();
      notifyHttpError(failure);
    },
  });
  const prepare = useCallback((forceNew = false) => {
    if (!identity || !profile) return;
    const previous = current.current;
    const key = !forceNew && previous?.identity === identity ? previous.input.request_key : crypto.randomUUID();
    const attempt = { identity, version, profile, input: {
      request_key: key, profile_id: profile.id, profile_revision: profile.revision, language,
    } };
    current.current = attempt;
    mutate(attempt);
  }, [identity, language, mutate, profile, version]);
  useEffect(() => {
    visibleIdentity.current = identity;
    if (identity && current.current?.identity !== identity) prepare();
    return () => { visibleIdentity.current = null; };
  }, [identity, prepare]);

  const matches = identity !== null && variables?.identity === identity;
  return {
    busy: identity !== null && (!matches || isPending),
    view: matches && data ? { ...data, profile: variables.profile } : null,
    error: matches ? error : null,
    outdated: matches && cvHttpStatus(error) === 409 && getServerErrorCode(error) === "nodiaCv:stale_profile",
    retry: () => { if (!isPending) prepare(cvHttpStatus(error) === 410); },
    refresh: () => { if (!isPending) prepare(true); },
    clear: () => { current.current = null; reset(); },
  };
}
