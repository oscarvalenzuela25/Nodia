import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { sileo } from "sileo";
import type { NodiaAiSelection } from "../../../nodiaAi/infrastructure/types";
import { sameCvSelection } from "../../infrastructure/generationSchema";
import { useCvEligibility } from "../../infrastructure/generations";
import type { LinkedInContent } from "../../infrastructure/linkedinContentSchema";
import {
  linkedInTranslationTargetLanguage,
  type LinkedInTranslationReceipt,
} from "../../infrastructure/linkedinTranslationSchema";
import type { CvContentLanguage } from "../../infrastructure/profileSchema";
import { useLinkedInTranslation } from "../../infrastructure/useLinkedInTranslation";
import type { LinkedInForm } from "./draft";
import {
  linkedInTranslationDraftHash, linkedInTranslationDraftSignature,
  linkedInTranslationHasDestinationText, linkedInTranslationSource, mergeLinkedInTranslation,
} from "./translationDraft";

type Flow = { kind: "configure" | "replace"; source: CvContentLanguage; signature: string; scope: string };
type Selection = { value: NodiaAiSelection; scope: string };
type Application = { status: "ready"; variant: LinkedInForm["variants"][CvContentLanguage]; signature: string }
  | { status: "stale" | "invalid_result" | "failed" };
type Editor = {
  profileId: string;
  scope: string;
  enabled: boolean;
  canStart: boolean;
  language: CvContentLanguage;
  base: LinkedInContent;
  readDraft: () => LinkedInForm;
  readCurrent: () => Promise<LinkedInContent | undefined>;
  onStage: (language: CvContentLanguage, variant: LinkedInForm["variants"][CvContentLanguage]) => void;
};

export function useLinkedInTranslationEditor({
  profileId, scope, enabled, canStart, language, base, readDraft, readCurrent, onStage,
}: Editor) {
  const { t } = useTranslation("nodiaCv");
  const translation = useLinkedInTranslation(profileId, enabled);
  const [flow, setFlow] = useState<Flow | null>(null);
  const [configuration, setConfiguration] = useState<Selection | null>(null);
  const [dispatching, setDispatching] = useState(false);
  const [processed, setProcessed] = useState<string | null>(null);
  const [applicationError, setApplicationError] = useState<"stale" | "invalid_result" | "failed" | null>(null);
  const [canValidateAgain, setCanValidateAgain] = useState(false);
  const mounted = useRef(false);
  const dispatchLock = useRef(false);
  const selection = enabled && configuration?.scope === scope ? configuration.value : null;
  const eligibility = useCvEligibility(selection, enabled);
  const eligible = selection && !eligibility.isFetching && !eligibility.isError && eligibility.data?.eligible
    && sameCvSelection(eligibility.data.selection, selection);
  const newResult = translation.result?.result && translation.result.id !== processed ? translation.result : null;
  const busy = enabled && (dispatching || translation.pending || Boolean(newResult));
  const dialog = enabled && flow?.scope === scope ? flow : null;
  const target = linkedInTranslationTargetLanguage(dialog?.source ?? language);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const verify = useEffectEvent(async (receipt: LinkedInTranslationReceipt): Promise<Application> => {
    if (!receipt.result || !translation.session()) return { status: "stale" };
    const fresh = await readCurrent();
    const draft = readDraft();
    const signature = linkedInTranslationDraftSignature(draft);
    const digest = await linkedInTranslationDraftHash(signature);
    if (!translation.session() || receipt.profile_id !== profileId || fresh?.revision !== receipt.content_revision
      || fresh.profile_revision !== receipt.profile_revision || Date.parse(receipt.expires_at) <= Date.now()
      || digest !== receipt.base_draft_sha256) return { status: "stale" };
    const source = linkedInTranslationSource(draft.variants[receipt.source_language]);
    const variant = source && mergeLinkedInTranslation(draft.variants[receipt.language], source, receipt.result);
    return variant ? { status: "ready", variant, signature } : { status: "invalid_result" };
  });

  const settle = useEffectEvent((receipt: LinkedInTranslationReceipt, application: Application) => {
    if (!translation.session()) return;
    setProcessed(receipt.id);
    if (application.status === "ready" && linkedInTranslationDraftSignature(readDraft()) === application.signature) {
      onStage(receipt.language, application.variant);
      translation.markApplied(receipt);
      setApplicationError(null);
      sileo.success({ title: t("linkedin_translation.applied") });
      return;
    }
    const status = application.status === "ready" ? "stale" : application.status;
    setApplicationError(status);
    if (status === "failed") {
      setCanValidateAgain(true);
    } else {
      translation.markApplied(receipt);
      sileo.error({ title: t(`linkedin_translation.${status}`) });
    }
  });

  useEffect(() => {
    if (!enabled || !newResult || dispatching || translation.pending) return;
    let active = true;
    void verify(newResult).then(
      outcome => { if (active) settle(newResult, outcome); },
      () => { if (active) settle(newResult, { status: "failed" }); },
    );
    return () => { active = false; };
  }, [dispatching, enabled, newResult, scope, translation.pending]);

  async function dispatch(intent: Flow, model: NodiaAiSelection) {
    if (!enabled || !canStart || busy || dispatchLock.current || translation.uncertain
      || intent.scope !== scope || !translation.session()) return;
    const draft = readDraft();
    const source = linkedInTranslationSource(draft.variants[intent.source]);
    if (!source || intent.signature !== linkedInTranslationDraftSignature(draft)) {
      setFlow(null);
      return;
    }
    dispatchLock.current = true;
    setDispatching(true);
    setFlow(null);
    setConfiguration({ value: model, scope });
    setApplicationError(null);
    setCanValidateAgain(false);
    try {
      const hash = await linkedInTranslationDraftHash(intent.signature);
      if (!mounted.current || !translation.session()) return;
      await translation.translate({
        request_key: crypto.randomUUID(),
        profile_revision: base.profile_revision,
        content_revision: base.revision,
        source_language: intent.source,
        base_draft_sha256: hash,
        selection: model,
        source,
      });
    } catch {
      if (mounted.current && translation.session()) {
        setApplicationError("failed");
        sileo.error({ title: t("linkedin_translation.failed") });
      }
    } finally {
      dispatchLock.current = false;
      if (mounted.current) setDispatching(false);
    }
  }

  function request(configure = false) {
    if (!enabled || !canStart || busy || dispatchLock.current || translation.uncertain || eligibility.isFetching) return;
    const draft = readDraft();
    if (!linkedInTranslationSource(draft.variants[language]) || !translation.session()) return;
    const next = { source: language, signature: linkedInTranslationDraftSignature(draft), scope };
    if (configure || !eligible || !selection) {
      setFlow({ ...next, kind: "configure" });
    } else if (linkedInTranslationHasDestinationText(draft.variants[target])) {
      setFlow({ ...next, kind: "replace" });
    } else {
      void dispatch({ ...next, kind: "replace" }, selection);
    }
  }

  function check() {
    if (busy || dispatchLock.current) return;
    if (canValidateAgain) {
      setCanValidateAgain(false);
      setApplicationError(null);
      setProcessed(null);
    } else {
      void translation.check();
    }
  }

  return {
    busy, dialog, target, selection, eligibilityBusy: eligibility.isFetching,
    replace: Boolean(dialog && linkedInTranslationHasDestinationText(readDraft().variants[target])),
    progress: translation.activity === "checking" ? "linkedin_translation.checking" : "linkedin_translation.working",
    failure: translation.failure, uncertain: translation.uncertain, applicationError, canValidateAgain,
    request, check, dismiss: () => { if (!busy && !dispatchLock.current) setFlow(null); },
    start: (model: NodiaAiSelection) => { if (dialog) void dispatch(dialog, model); },
  } as const;
}
