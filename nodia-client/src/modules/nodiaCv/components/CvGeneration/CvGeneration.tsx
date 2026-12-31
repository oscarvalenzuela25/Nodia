import { useId, useImperativeHandle, useRef, useState, type Ref } from "react";
import { Alert, Box, Button, Divider, LinearProgress, Stack, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import { visuallyHidden } from "@mui/utils";
import AutoAwesomeOutlined from "@mui/icons-material/AutoAwesomeOutlined";
import DescriptionOutlined from "@mui/icons-material/DescriptionOutlined";
import { zodResolver } from "@hookform/resolvers/zod";
import CvDocumentLoading from "../CvDocumentLoading";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { sileo } from "sileo";
import BaseModal from "../../../../components/BaseModal";
import QueryErrorAlert from "../../../../components/QueryErrorAlert";
import SelectSingleInput from "../../../../components/inputs/SelectSingleInput";
import TextInput from "../../../../components/inputs/TextInput";
import { getHttpErrorMessage } from "../../../../config/httpFeedback";
import type { NodiaAiSelection } from "../../../nodiaAi/infrastructure/types";
import { cvEligibilityReasonKey } from "../../infrastructure/eligibilityPresentation";
import {
  cvDefaultPdfTemplate,
  cvInputIdentity,
  cvOfferSchema,
  sameCvSelection,
  type CvOffer,
  type CvRequirement,
} from "../../infrastructure/generationSchema";
import {
  useCvCatalog,
  useCvEligibility,
  useCvHttpNotice,
  useCvProfilesForGeneration,
} from "../../infrastructure/generations";
import { useProfileDetail } from "../../infrastructure/profiles";
import { cvProfileForLanguage, cvProfileLanguages } from "../../infrastructure/profileLocales";
import type { CvPdfTemplate, CvVersionLanguage } from "../../infrastructure/pdfVersions";
import { useCvDraftExit } from "../../infrastructure/useCvDraftExit";
import { useCvProfileDraft } from "../../infrastructure/useCvProfileDraft";
import {
  useCvGenerationWorkflow,
  type CvGenerationView,
} from "../../infrastructure/useCvGenerationWorkflow";
import CvModelSelector from "../CvModelSelector";
import CvOfferJsonInput, { useCvOfferJson } from "../CvOfferJsonInput";
import { CvAiEditDialog } from "../CvAiEditDialog/CvAiEditDialog";
import CvDraftPdf, { type CvDraftPdfHandle } from "../CvDraftPdf/CvDraftPdf";
import CvOfferAnalysis from "../CvRequirements/CvOfferAnalysis";
import CvApplicationDocuments from "../CvApplicationDocuments";
import CvTechnologies from "../CvTechnologies/CvTechnologies";
import CvDraftDocument from "./CvDraftDocument";
import ReviewEvidenceDialog from "./ReviewEvidenceDialog";
import { cvPreviewCoverage, cvPreviewPresentation } from "./previewPresentation";
import { useCvEvidenceHighlight } from "./useCvEvidenceHighlight";
import { cvFieldsGrid, cvModeChoice, cvOfferSourceChoice, cvPrimaryHover, cvWorkspaceColumn, cvWorkspaceGrid, cvWorkspaceHeading } from "./styles";

const primaryAction = { minHeight: 44, width: { xs: "100%", sm: "auto" }, flexShrink: 0 };
const wrap = { overflowWrap: "anywhere" } as const;

export type CvGenerationHandle = { leave: (action: () => void) => void };
type Props = {
  active: boolean;
  onCreateProfile: () => void;
  onDenial: () => void;
  onOpenVersions: () => void;
  ref?: Ref<CvGenerationHandle>;
};
type ReviewTarget = { view: CvGenerationView; requirement: CvRequirement };
type EditTarget = { view: CvGenerationView; selection: NodiaAiSelection };
type DraftMode = "profile" | "offer";
type OfferSource = "manual" | "json";
type OfferLanguageChoice = CvVersionLanguage | "both";
type TemplateChoice = { draftId: string; template: CvPdfTemplate };

export default function CvGeneration({ active, onCreateProfile, onDenial, onOpenVersions, ref }: Props) {
  const { t, i18n } = useTranslation("nodiaCv");
  const id = useId();
  const [mode, setMode] = useState<DraftMode>("profile");
  const currentMode = mode;
  const general = currentMode === "profile";
  const offerActive = active && !general;
  const [offerSource, setOfferSource] = useState<OfferSource>("manual");
  const jsonOffer = useCvOfferJson();
  const [profileId, setProfileId] = useState<string | null>(null);
  const [offerLanguage, setOfferLanguage] = useState<OfferLanguageChoice>("es");
  const [previewLanguage, setPreviewLanguage] = useState<CvVersionLanguage | null>(null);
  const [selection, setSelection] = useState<NodiaAiSelection | null>(null);
  const [workingSelection, setWorkingSelection] = useState<NodiaAiSelection | null>(null);
  const [selectionDirty, setSelectionDirty] = useState(false);
  const [reviewTarget, setReviewTarget] = useState<ReviewTarget | null>(null);
  const [editTarget, setEditTarget] = useState<EditTarget | null>(null);
  const [savedRevisions, setSavedRevisions] = useState<Partial<Record<DraftMode, string>>>({});
  const [templateChoices, setTemplateChoices] = useState<Partial<Record<DraftMode, TemplateChoice>>>({});
  const templateChoice = templateChoices[currentMode];
  const setTemplateChoice = (choice: TemplateChoice) => setTemplateChoices(previous => ({ ...previous, [currentMode]: choice }));
  const [writingVersion, setWritingVersion] = useState(false);
  const pdfRef = useRef<CvDraftPdfHandle>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const previewTitle = useRef<HTMLHeadingElement>(null);
  const modelTrigger = useRef<HTMLButtonElement>(null);
  const prepareTitle = useRef<HTMLHeadingElement>(null);
  if (!active && reviewTarget) setReviewTarget(null);
  if (!active && editTarget) setEditTarget(null);

  const profiles = useCvProfilesForGeneration(active);
  const profileDetail = useProfileDetail(active ? profileId : null);
  const catalog = useCvCatalog(offerActive);
  const candidateSelection = selectionDirty ? workingSelection : selection;
  const eligibility = useCvEligibility(candidateSelection, offerActive);
  const firstWorkflow = useCvGenerationWorkflow(active, onDenial, null, offerActive);
  const secondWorkflow = useCvGenerationWorkflow(offerActive, onDenial);

  useCvHttpNotice(profiles.error, onDenial);
  useCvHttpNotice(profileDetail.error, onDenial);
  useCvHttpNotice(offerActive ? catalog.error : null, onDenial);
  useCvHttpNotice(offerActive ? eligibility.error : null, onDenial);
  useCvHttpNotice(offerActive ? firstWorkflow.status.error : null, onDenial);
  useCvHttpNotice(offerActive ? secondWorkflow.status.error : null, onDenial);

  const emptyOffer: CvOffer = {
    language: "es",
    vacancy_title: "",
    vacancy_company: "",
    offer_text: "",
  };
  const { control, handleSubmit, reset } = useForm<CvOffer>({
    resolver: zodResolver(cvOfferSchema),
    mode: "onTouched",
    defaultValues: emptyOffer,
  });
  const watched = useWatch({ control });
  const validated = !general && offerSource === "manual" ? cvOfferSchema.safeParse(watched) : null;
  const offer = general ? null : offerSource === "json" ? jsonOffer.offer : validated?.data;
  const profile =
    profileDetail.data?.id === profileId && !profileDetail.isError ? profileDetail.data : undefined;
  const profileLanguages = profile ? cvProfileLanguages(profile) : [];
  const primaryProfileLanguage = profileLanguages.includes("es") ? "es" : (profileLanguages[0] ?? "es");
  const bothForOffer = offerLanguage === "both" && profileLanguages.length === 2;
  const primaryOfferLanguage = offerLanguage !== "both" && profileLanguages.includes(offerLanguage)
    ? offerLanguage : primaryProfileLanguage;
  const documentLanguage = general || bothForOffer
    ? (previewLanguage && profileLanguages.includes(previewLanguage) ? previewLanguage : primaryProfileLanguage)
    : primaryOfferLanguage;
  const alternateWorkflowVisible = bothForOffer && documentLanguage === "en";
  const workflow = alternateWorkflowVisible ? secondWorkflow : firstWorkflow;
  const listedProfiles = profiles.data?.pages.flatMap((page) => page.items) ?? [];
  const noProfiles = profiles.isSuccess && profiles.data.pages[0].total === 0;
  const listedProfile = listedProfiles.find((item) => item.id === profileId);
  const profileOption = listedProfile ?? profile;
  const profileOptions = profile && !listedProfile ? [profile, ...listedProfiles] : listedProfiles;
  const profileRevisionCurrent = Boolean(profile && profileOption?.revision === profile.revision);
  const generalActive = active && general && profileRevisionCurrent && !profiles.isError;
  const spanishProfile = profile && cvProfileForLanguage(profile, "es");
  const englishProfile = profile && cvProfileForLanguage(profile, "en");
  const spanishDraft = useCvProfileDraft(generalActive, spanishProfile, "es", onDenial);
  const englishDraft = useCvProfileDraft(generalActive, englishProfile, "en", onDenial);
  const fromProfile = documentLanguage === "en" ? englishDraft : spanishDraft;
  const otherProfileDraft = documentLanguage === "en" ? spanishDraft : englishDraft;
  const connections = catalog.data?.pages.flatMap((page) => page.items) ?? [];
  const selectedMode = connections
    .find((connection) => connection.connection_id === selection?.connection_id && connection.is_active)
    ?.modes.find((candidate) => candidate.mode === selection?.mode && candidate.cv_transport === "available");
  const listedModel = selectedMode?.models.find((model) => model.model_id === selection?.model_id);
  const selectionListed = Boolean(
    listedModel &&
    (selection?.effort_id === null ||
      listedModel.efforts.some((effort) => effort.effort_id === selection?.effort_id)),
  );
  const draftInput =
    profile && profileRevisionCurrent && selection && offer
      ? { ...offer, language: documentLanguage, profile_id: profile.id, profile_revision: profile.revision, selection }
      : null;
  const identity = draftInput ? cvInputIdentity(draftInput) : null;
  const otherWorkflow = alternateWorkflowVisible ? firstWorkflow : secondWorkflow;
  const admissionWorkflow = bothForOffer && !workflow.uncertain &&
    (otherWorkflow.uncertain || (!workflow.priorRequest && !workflow.admissionError))
    ? otherWorkflow : workflow;
  const otherIdentity = draftInput && bothForOffer
    ? cvInputIdentity({ ...draftInput, language: documentLanguage === "es" ? "en" : "es" }) : null;
  const visible = general ? fromProfile.view : workflow.visible;
  const expectAlternate = general ? profileLanguages.length === 2 : bothForOffer;
  const otherVisible = general ? otherProfileDraft.view : otherWorkflow.visible;
  const companion = expectAlternate && otherVisible && (general || cvInputIdentity(otherVisible.intent) === otherIdentity)
    ? otherVisible : null;
  const template = templateChoice &&
    [visible?.receipt.id, visible?.receipt.edit?.base_generation_id, companion?.receipt.id, companion?.receipt.edit?.base_generation_id].includes(templateChoice.draftId)
    ? templateChoice.template
    : visible?.receipt.source_version?.template ?? cvDefaultPdfTemplate;
  const draftView = visible && (general || (!workflow.busy && !workflow.uncertain &&
    !selectionDirty && identity === cvInputIdentity(visible.intent))) ? visible : null;
  const draft = draftView?.receipt.draft;
  const review = draftView?.receipt.review;
  const draftId = draftView?.receipt.id ?? null;
  const highlight = useCvEvidenceHighlight(draftId, previewRef, draft?.requirements);
  const { activeRequirement, pinnedRequirement } = highlight;
  const preview = draftView && cvPreviewPresentation(draftView, i18n.getFixedT(draftView.receipt.language, "nodiaCv"));
  const describeEvidence = (requirement: CvRequirement) => t(
    preview?.linkedRequirements.has(requirement.id) ? "preview_evidence_linked" : "preview_evidence_missing",
    { quote: requirement.quote },
  );
  const visibleReview = visible?.receipt.review;
  const companionReview = companion?.receipt.review;
  const alternate = companion && companionReview
    ? { generationId: companion.receipt.id, revision: companionReview.revision, language: companion.receipt.language }
    : undefined;
  const waitingForLanguage = expectAlternate && (!alternate || (general ? otherProfileDraft.busy
    : otherWorkflow.status.isFetching || otherWorkflow.status.isError));
  const currentRevisionKey = visible && visibleReview ? visible.receipt.id + ":" + visibleReview.revision : null;
  const revisionKey = currentRevisionKey ? [currentRevisionKey, ...(alternate
    ? [alternate.generationId + ":" + alternate.revision] : [])].sort().join(",") : null;
  const unsaved = Boolean(revisionKey && revisionKey !== savedRevisions[currentMode] &&
    (!general || templateChoice?.draftId === draftId));
  const exit = useCvDraftExit({
    unsaved,
    save: () => pdfRef.current?.saveForExit() ?? Promise.resolve(false),
    retire: (saved) => {
      if (general) { spanishDraft.clear(); englishDraft.clear(); }
      else { firstWorkflow.discardDraft(); secondWorkflow.discardDraft(); }
      if (!saved) sileo.success({ title: t("draft_exit_discarded") });
    },
  });
  const clearFields = () => {
    firstWorkflow.clearPresentation();
    secondWorkflow.clearPresentation();
    spanishDraft.clear();
    englishDraft.clear();
    reset(emptyOffer);
    jsonOffer.clear();
    setProfileId(null);
    setOfferLanguage("es");
    setPreviewLanguage(null);
    setSelection(null);
    setWorkingSelection(null);
    setSelectionDirty(false);
    setSavedRevisions({});
    setReviewTarget(null);
    setEditTarget(null);
    setTemplateChoices({});
  };
  useImperativeHandle(ref, () => ({
    leave: (action) => exit.request(() => {
      if (visible) clearFields();
      action();
    }),
  }));
  const hasFields = Boolean(profileId || (!general && (
    selection || selectionDirty || workflow.receipt ||
    admissionWorkflow.uncertain || admissionWorkflow.priorRequest || admissionWorkflow.admissionError ||
    watched.offer_text || watched.vacancy_title || watched.vacancy_company || jsonOffer.hasInput
  )));
  const offerBusy = firstWorkflow.busy || (bothForOffer && secondWorkflow.busy);
  const offerWorking = firstWorkflow.working || (bothForOffer && secondWorkflow.working);
  const inputsBusy = general ? spanishDraft.busy || englishDraft.busy || profileDetail.isFetching : offerBusy || offerWorking;
  const modeLocked = inputsBusy || writingVersion || Boolean(editTarget || reviewTarget);
  const selectMode = (next: DraftMode | null) => {
    if (next && !modeLocked) exit.request(() => setMode(next));
  };
  const selectProfile = (next: string | null) => {
    if (next === profileId) return;
    exit.request(() => {
      setProfileId(next);
      setPreviewLanguage(null);
      setOfferLanguage("es");
    });
  };
  const reloadProfile = () => { void Promise.all([profileDetail.refetch(), profiles.refetch()]); };
  const clearForm = () => exit.request(() => {
    if (general) {
      spanishDraft.clear();
      englishDraft.clear();
      setProfileId(null);
      setPreviewLanguage(null);
      reset({ ...emptyOffer, offer_text: watched.offer_text ?? "",
        vacancy_title: watched.vacancy_title ?? "", vacancy_company: watched.vacancy_company ?? "" });
      setTemplateChoices(previous => ({ ...previous, profile: undefined }));
      setSavedRevisions(previous => ({ ...previous, profile: undefined }));
    } else clearFields();
    requestAnimationFrame(() => prepareTitle.current?.focus());
    if (!unsaved) sileo.success({ title: t("generation_fields_cleared") });
  });
  const chooseAnotherModel = () => {
    modelTrigger.current?.focus();
    if (modelTrigger.current?.getAttribute("aria-expanded") === "false") modelTrigger.current.click();
  };
  const unknownSame = offerActive && identity !== null && workflow.hasUnknown(identity);
  const appliedEligibility =
    eligibility.isSuccess && sameCvSelection(eligibility.data.selection, selection)
      ? eligibility.data
      : null;
  const eligible = appliedEligibility?.eligible === true && !eligibility.isFetching;
  const blocked =
    !offerActive ||
    !draftInput ||
    (offerSource === "json" && jsonOffer.fileReading) ||
    !profileOption ||
    profileDetail.isFetching ||
    profiles.isError ||
    profiles.isFetching ||
    !eligible ||
    !selectionListed ||
    selectionDirty ||
    catalog.isError ||
    catalog.isFetching ||
    offerBusy ||
    offerWorking ||
    writingVersion ||
    Boolean(admissionWorkflow.uncertain) ||
    Boolean(unknownSame);
  const status = workflow.receipt?.state;
  const displayedState = workflow.expired
    ? "generation_expired"
    : status && (status !== "ready" || draftView)
      ? "generation_state." + status
      : null;

  const submitOffer = (values: Omit<CvOffer, "language">) => {
    if (blocked || !profile || !selection) return;
    const firstLanguage = bothForOffer ? "es" : primaryOfferLanguage;
    const input = { ...values, language: firstLanguage, profile_id: profile.id, profile_revision: profile.revision, selection } as const;
    const secondaryInput = { ...input, language: "en" } as const;
    const needsFirst = !bothForOffer || !firstWorkflow.visible ||
      cvInputIdentity(firstWorkflow.visible.intent) !== cvInputIdentity(input);
    const needsSecond = bothForOffer && (!secondWorkflow.visible ||
      cvInputIdentity(secondWorkflow.visible.intent) !== cvInputIdentity(secondaryInput));
    const begin = async () => {
      if (needsFirst || !needsSecond) {
        const primary = cvProfileForLanguage(profile, firstLanguage);
        if (!primary || !await firstWorkflow.generate(input, primary)) return;
      }
      if (needsSecond || !needsFirst) {
        const secondary = cvProfileForLanguage(profile, "en");
        if (secondary) await secondWorkflow.generate(secondaryInput, secondary);
      }
    };
    if (bothForOffer && needsFirst !== needsSecond) {
      void begin();
      return;
    }
    exit.request(() => { void begin(); });
  };
  const submitManual = handleSubmit(
    submitOffer,
    (errors) => {
      if (errors.offer_text) requestAnimationFrame(() => document.getElementById(id + "-offer")?.focus());
      else if (errors.vacancy_title)
        requestAnimationFrame(() => document.getElementById(id + "-vacancy_title")?.focus());
      else if (errors.vacancy_company)
        requestAnimationFrame(() => document.getElementById(id + "-vacancy_company")?.focus());
    },
  );
  const forPreviewAvailable = Boolean(preview);
  const pdfReady = general ? !fromProfile.busy :
    !workflow.status.isFetching && !workflow.status.isError && !workflow.busy;
  const reviewReady = Boolean(draftView && review && pdfReady && !writingVersion);
  const editSelection = draftView?.receipt.selection;
  const openReview = (requirement: CvRequirement) => {
    if (reviewReady && draftView) setReviewTarget({ view: draftView, requirement });
  };
  const candidateError = eligibility.error ? getHttpErrorMessage(eligibility.error) : null;
  const showAppliedEligibility =
    offerActive &&
    selection &&
    sameCvSelection(candidateSelection, selection) &&
    selectionListed &&
    !selectionDirty &&
    !catalog.isError &&
    !catalog.isFetching &&
    !eligibility.isFetching &&
    (eligibility.isError || (appliedEligibility && (selection.mode === "agentic" || !eligible)));

  return (
    <Box sx={{ containerType: "inline-size", minWidth: 0 }}>
      <Box sx={cvWorkspaceGrid}>
        <Stack spacing={3} sx={{ minWidth: 0, containerType: "inline-size" }}>
          <Stack
            component="section"
            spacing={2.25}
            sx={cvWorkspaceColumn}
            aria-labelledby={id + "-prepare"}
          >
            <Stack direction="row" useFlexGap
              sx={{ gap: 1, flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" }}>
              <Typography id={id + "-prepare"} ref={prepareTitle} tabIndex={-1}
                component="h2" variant="h6" sx={cvWorkspaceHeading}>
                {t("generation_prepare")}
              </Typography>
              <Button type="button" variant="text" sx={primaryAction} onClick={clearForm}
                disabled={!hasFields || modeLocked || (!general && workflow.working)}>
                {t("generation_clear_fields")}
              </Button>
            </Stack>
            <ToggleButtonGroup exclusive value={mode} disabled={modeLocked}
                aria-label={t("generation_mode_label")} onChange={(_event, next: DraftMode | null) => selectMode(next)}
                color="primary" sx={{ width: { xs: "100%", sm: "fit-content" } }}>
                <ToggleButton value="profile" sx={cvModeChoice}>
                  {t("generation_mode_general")}
                </ToggleButton>
                <ToggleButton value="offer" sx={cvModeChoice}>
                  {t("generation_mode_offer")}
                </ToggleButton>
            </ToggleButtonGroup>
            <QueryErrorAlert isError={profiles.isError} isFetching={profiles.isFetching}
              onRetry={profiles.refetch} retryVariant="outlined" />
            {profileId && (
              <QueryErrorAlert
                isError={profileDetail.isError}
                isFetching={profileDetail.isFetching}
                onRetry={profileDetail.refetch}
                retryVariant="outlined"
              />
            )}
            {noProfiles && (
              <Alert severity="info">
                <Stack spacing={1} sx={{ alignItems: { xs: "stretch", sm: "flex-start" } }}>
                  <Typography variant="body2">{t("generate_needs_profile")}</Typography>
                  <Button variant="outlined" color="inherit" sx={primaryAction} onClick={onCreateProfile}>
                    {t("new_profile")}
                  </Button>
                </Stack>
              </Alert>
            )}
            <Stack
              component="form"
              spacing={2}
              noValidate
              onSubmit={(event) => {
                if (!general && offerSource === "manual") {
                  void submitManual(event);
                  return;
                }
                event.preventDefault();
                if (!general && jsonOffer.offer) submitOffer(jsonOffer.offer);
              }}
            >
              <SelectSingleInput
                id={id + "-profile"}
                label={t("generation_profile")}
                value={profileId}
                options={profileOptions.map((item) => ({ value: item.id, label: item.profile_name }))}
                disabled={profiles.isFetching || profiles.isError || noProfiles || inputsBusy || writingVersion}
                helperText={
                  profileId && !profileOption && !profiles.isFetching
                    ? t("generation_profile_unavailable")
                    : undefined
                }
                onChange={selectProfile}
                hasMore={profiles.hasNextPage}
                loadingOptions={profiles.isFetchingNextPage}
                onLoadMore={() => {
                  if (!profiles.isFetching) void profiles.fetchNextPage();
                }}
              />
              {!general && (
                <ToggleButtonGroup
                  exclusive value={offerSource} color="primary" size="small" disabled={modeLocked}
                  aria-label={t("generation_offer_source.label")} sx={{ alignSelf: "flex-end" }}
                  onChange={(_event, next: OfferSource | null) => {
                    if (next && !modeLocked) exit.request(() => setOfferSource(next));
                  }}
                >
                  <ToggleButton value="manual" sx={cvOfferSourceChoice}>{t("generation_offer_source.manual")}</ToggleButton>
                  <ToggleButton value="json" sx={cvOfferSourceChoice}>{t("generation_offer_source.json")}</ToggleButton>
                </ToggleButtonGroup>
              )}
              {!general && profileLanguages.length === 2 && (
                <SelectSingleInput
                  id={id + "-language"}
                  label={t("generation_language")}
                  value={offerLanguage}
                  options={[
                    { label: t("generation_spanish"), value: "es" },
                    { label: t("generation_english"), value: "en" },
                    { label: t("generation_both_languages"), value: "both" },
                  ]}
                  clearable={false}
                  disabled={inputsBusy || writingVersion}
                  onChange={(value) => {
                    if (value !== "es" && value !== "en" && value !== "both") return;
                    if (value === offerLanguage) return;
                    exit.request(() => {
                      setOfferLanguage(value);
                      setPreviewLanguage(null);
                    });
                  }}
                />
              )}
              {general && !profileId && !profiles.isFetching && !noProfiles && !profiles.isError && (
                <Typography variant="body2" color="text.secondary">{t("generation_profile_hint")}</Typography>
              )}
              {!general && offerSource === "json" && (
                <CvOfferJsonInput id={id + "-offer-json"} disabled={modeLocked} input={jsonOffer} />
              )}
              {!general && offerSource === "manual" && <>
              <Box sx={cvFieldsGrid}>
                {(["vacancy_title", "vacancy_company"] as const).map((name) => (
                  <Controller
                    key={name}
                    control={control}
                    name={name}
                    render={({ field, fieldState }) => (
                      <TextInput
                        id={id + "-" + name}
                        name={field.name}
                        label={t("generation_" + name)}
                        value={field.value}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                        disabled={inputsBusy || writingVersion}
                        error={Boolean(fieldState.error)}
                        helperText={fieldState.error?.message ? t(fieldState.error.message) : undefined}
                      />
                    )}
                  />
                ))}
              </Box>
              <Controller
                control={control}
                name="offer_text"
                render={({ field, fieldState }) => (
                  <TextInput
                    id={id + "-offer"}
                    name={field.name}
                    label={t("generation_offer")}
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    disabled={inputsBusy || writingVersion}
                    required
                    error={Boolean(fieldState.error)}
                    helperText={fieldState.error?.message ? t(fieldState.error.message) : undefined}
                    multiline
                    minRows={6}
                    maxRows={12}
                  />
                )}
              />
              </>}
              {!general && <>
              <Divider />
              <Stack sx={{
                gap: 1.5,
                "@container (min-width: 31rem)": {
                  flexDirection: "row", alignItems: "center", justifyContent: "space-between",
                },
              }}>
                <CvModelSelector
                  triggerRef={modelTrigger}
                  connections={connections}
                  selection={selection}
                  onSelectionChange={setWorkingSelection}
                  onDirtyChange={setSelectionDirty}
                  onApply={setSelection}
                  eligibility={eligibility.data ?? null}
                  eligibilityBusy={eligibility.isFetching}
                  eligibilityError={candidateError}
                  onRetryEligibility={() => {
                    void eligibility.refetch();
                  }}
                  isLoading={catalog.isLoading}
                  isFetching={catalog.isFetching}
                  isSaving={false}
                  readOnly={inputsBusy || writingVersion}
                  error={catalog.error ? getHttpErrorMessage(catalog.error) : null}
                  onRetry={() => {
                    void catalog.refetch();
                  }}
                  hasMore={catalog.hasNextPage}
                  onLoadMore={() => {
                    if (!catalog.isFetching) void catalog.fetchNextPage();
                  }}
                />
                <Button
                  type="submit"
                  variant="contained"
                  startIcon={<AutoAwesomeOutlined />}
                  sx={[primaryAction, cvPrimaryHover]}
                  loading={offerBusy && !admissionWorkflow.uncertain}
                  disabled={blocked}
                >
                  {t("generation_start")}
                </Button>
              </Stack>
              </>}
            </Stack>
            {!general && <>
            {selection && catalog.isSuccess && !catalog.isFetching && !selectionListed && !selectionDirty && (
              <Alert severity="warning">{t("model_selector.selection_missing")}</Alert>
            )}
            {showAppliedEligibility && (
              <Alert severity={eligibility.isError ? "error" : eligible ? "success" : "info"} role="status">
                <Stack spacing={1} sx={{ alignItems: { xs: "stretch", sm: "flex-start" } }}>
                  <Typography variant="body2">
                    {eligibility.isError
                      ? (candidateError ?? t("core:server_error_alert"))
                      : t(cvEligibilityReasonKey(appliedEligibility?.reason_code ?? null))}
                  </Typography>
                  {!eligible && (
                    <Button
                      color="inherit"
                      variant="outlined"
                      sx={primaryAction}
                      disabled={eligibility.isFetching || workflow.busy || workflow.working}
                      onClick={() => { void eligibility.refetch(); }}
                    >
                      {t("nodiaAi:configuration.check_again")}
                    </Button>
                  )}
                </Stack>
              </Alert>
            )}
            {offerWorking && <LinearProgress aria-label={t("generation_working")} />}
            {displayedState && (
              <Typography role="status" variant="body2" color="text.secondary">
                {t(displayedState)}
              </Typography>
            )}
            {status === "failed" && (
              <Alert severity="error">
                {t("generation_failure." + workflow.receipt?.error_code, {
                  defaultValue: t("generation_failed"),
                })}
              </Alert>
            )}
            {status === "unknown" && (
              <Alert severity="warning">
                <Stack spacing={1}>
                  <Typography variant="body2">{t(unknownSame
                    ? "generation_unknown_change_model"
                    : "generation_unknown_help")}</Typography>
                  <Stack direction={{ xs: "column", sm: "row" }} sx={{ gap: 1, flexWrap: "wrap" }}>
                    {unknownSame && (
                      <Button type="button" color="inherit" variant="outlined" sx={primaryAction}
                        disabled={catalog.isFetching || eligibility.isFetching || workflow.busy}
                        onClick={chooseAnotherModel}>
                        {t("generation_change_model")}
                      </Button>
                    )}
                    <Button type="button" color="inherit" sx={primaryAction} loading={workflow.status.isFetching}
                      onClick={() => { void workflow.status.refetch(); }}>
                      {t("generation_check_status")}
                    </Button>
                  </Stack>
                </Stack>
              </Alert>
            )}
            {admissionWorkflow.admissionError !== null && (
              <Alert severity="error">{getHttpErrorMessage(admissionWorkflow.admissionError)}</Alert>
            )}
            {admissionWorkflow.priorRequest && (
              <Alert role="status" severity={admissionWorkflow.priorRequest === "working" ? "info" : "warning"}>
                <Stack spacing={1} sx={{ alignItems: { xs: "stretch", sm: "flex-start" } }}>
                  <Typography variant="body2">{t("generation_prior." + admissionWorkflow.priorRequest)}</Typography>
                  {admissionWorkflow.priorRequest === "missing" && (
                    <Button variant="outlined" color="inherit" sx={primaryAction}
                      loading={admissionWorkflow.busy} disabled={offerBusy || offerWorking || writingVersion}
                      onClick={() => { void admissionWorkflow.checkPrior(); }}>
                      {t("generation_check_status")}
                    </Button>
                  )}
                </Stack>
              </Alert>
            )}
            {admissionWorkflow.uncertain && (
              <Alert severity="warning">
                <Stack spacing={1.25}>
                  {bothForOffer && <Typography component="strong" variant="body2">
                    {t("document_language." + admissionWorkflow.uncertain.intent.input.language)}
                  </Typography>}
                  <Typography variant="body2">
                    {t(
                      admissionWorkflow.uncertain.receiptMissing
                        ? "generation_receipt_missing"
                        : "generation_admission_uncertain",
                    )}
                  </Typography>
                  <Stack direction={{ xs: "column", sm: "row" }} sx={{ gap: 1, flexWrap: "wrap" }}>
                    <Button
                      color="inherit"
                      variant="outlined"
                      loading={admissionWorkflow.busy}
                      sx={primaryAction}
                      onClick={() => {
                        void admissionWorkflow.recover();
                      }}
                    >
                      {t("generation_recover")}
                    </Button>
                    {admissionWorkflow.uncertain.receiptMissing && (
                      <Button
                        color="inherit"
                        variant="outlined"
                        disabled={admissionWorkflow.busy}
                        sx={primaryAction}
                        onClick={admissionWorkflow.resend}
                      >
                        {t("generation_resend_same")}
                      </Button>
                    )}
                  </Stack>
                </Stack>
              </Alert>
            )}
            <QueryErrorAlert
              isError={workflow.status.isError}
              isFetching={workflow.status.isFetching}
              onRetry={workflow.status.refetch}
              retryVariant="outlined"
            />
            </>}
            {profileOption && profile && !profileRevisionCurrent && !profileDetail.isFetching && (
              <Alert severity="info" action={<Button color="inherit" sx={{ minHeight: 44 }} disabled={profiles.isFetching}
                onClick={reloadProfile}>{t("core:retry")}</Button>}>
                {t("stale_profile")}
              </Alert>
            )}
            {general && fromProfile.error !== null && (
              <Alert severity="error" action={<Button variant="outlined" color="inherit" sx={{ minHeight: 44 }}
                disabled={profileDetail.isFetching || profiles.isFetching}
                onClick={fromProfile.outdated ? reloadProfile : fromProfile.retry}>{t("core:retry")}</Button>}>
                {getHttpErrorMessage(fromProfile.error)}
              </Alert>
            )}
          </Stack>
        {!general && draftView && draft && preview && (
          <CvOfferAnalysis key={draftView.receipt.id}
            analysis={{
              requirements: draft.requirements,
              facts: [...draft.selectedFacts, ...draft.remainingFacts],
              evidence: review?.evidence ?? [],
              confirmed_requirement_ids: review?.confirmed_requirement_ids,
            }}
            interaction={{
              previewId: id + "-preview-panel",
              ...highlight.target,
              coverage: (requirement) => cvPreviewCoverage(requirement, preview),
            }}
            onReview={openReview}
            reviewDisabled={!reviewReady}
            onChangeTab={highlight.clear}
            technologies={
              <CvTechnologies view={draftView} disabled={!reviewReady || Boolean(reviewTarget)}
                onSave={(input) => workflow.review(draftView, input)}
                onReload={() => workflow.reloadReview(draftView)} />
            }
          />
        )}
        </Stack>
        <Stack component="section" spacing={2} sx={cvWorkspaceColumn} ref={previewRef}
          id={id + "-preview-panel"} aria-labelledby={id + "-preview"} data-cv-preview-draft={draftId ?? undefined}
          data-cv-scroll-requirement={highlight.scrollRequirementId}>
          <Stack spacing={0.75}>
            <Typography id={id + "-preview"} ref={previewTitle} tabIndex={-1} component="h2" variant="h6" sx={cvWorkspaceHeading}>
              {t("generation_preview")}
            </Typography>
            {expectAlternate && (
              <ToggleButtonGroup exclusive value={documentLanguage} aria-label={t("generation_preview_language")}
                onChange={(_event, next: CvVersionLanguage | null) => { if (next) setPreviewLanguage(next); }}
                disabled={writingVersion || Boolean(reviewTarget) || Boolean(editTarget)}
                sx={{ width: { xs: "100%", sm: "fit-content" } }}>
                {(["es", "en"] as const).map(language => (
                  <ToggleButton key={language} value={language} sx={cvModeChoice}>{t(`document_language.${language}`)}</ToggleButton>
                ))}
              </ToggleButtonGroup>
            )}
            {expectAlternate && waitingForLanguage && (
              <Typography variant="body2" color="text.secondary" role="status">
                {t("generation_waiting_for_languages")}
              </Typography>
            )}
            {activeRequirement && (
              <Typography variant="body2" color="text.secondary" sx={wrap}>{describeEvidence(activeRequirement)}</Typography>
            )}
            <Box role="status" sx={visuallyHidden}>{pinnedRequirement && describeEvidence(pinnedRequirement)}</Box>
            {draftView && (draftView.receipt.vacancy_title || draftView.receipt.vacancy_company) && (
              <Typography variant="body2" color="text.secondary" sx={wrap}>
                {[draftView.receipt.vacancy_title, draftView.receipt.vacancy_company]
                  .filter(Boolean)
                  .join(" · ")}
              </Typography>
            )}
          </Stack>
          {!general && draftView && review && (
            <Button variant="outlined" startIcon={<AutoAwesomeOutlined />}
              disabled={!reviewReady || !editSelection || Boolean(reviewTarget)}
              onClick={() => { if (editSelection) setEditTarget({ view: draftView, selection: editSelection }); }}
              sx={{ ...primaryAction, alignSelf: { sm: "flex-start" } }}>
              {t("ai_edit.open")}
            </Button>
          )}
          {revisionKey && revisionKey === savedRevisions[currentMode] && (
            <Button variant="outlined" sx={{ ...primaryAction, alignSelf: { sm: "flex-start" } }}
              onClick={onOpenVersions}>{t("versions_open_history")}</Button>
          )}
          {visible && visibleReview && revisionKey !== savedRevisions[currentMode] && (
            <Box hidden={!forPreviewAvailable}>
              <CvDraftPdf key={currentRevisionKey} ref={pdfRef} generationId={visible.receipt.id}
                revision={visibleReview.revision} language={visible.receipt.language} active={active}
                alternate={alternate} waitingForLanguage={waitingForLanguage}
                nameTitle={general ? t("generation_mode_general") : visible.receipt.vacancy_title || visible.profile.profile_name}
                initialTemplate={template}
                onTemplateChange={(next) => setTemplateChoice({ draftId: visible.receipt.id, template: next })}
                disabled={!pdfReady || Boolean(reviewTarget)} onDenial={onDenial}
                onSaved={() => {
                  if (revisionKey) setSavedRevisions(previous => ({ ...previous, [currentMode]: revisionKey }));
                }} onSavingChange={setWritingVersion}
                onRefresh={general ? fromProfile.refresh : () => { void workflow.status.refetch(); }}
                onOpenVersions={onOpenVersions} />
            </Box>
          )}
          {preview && draftView ? (
            <CvDraftDocument view={draftView} presentation={preview} activeRequirement={activeRequirement} template={template} />
          ) : (general ? inputsBusy : workflow.status.isLoading) ? (
            <CvDocumentLoading minHeight={180} framed />
          ) : (
            <Stack
              spacing={1}
              sx={{
                alignItems: "center",
                textAlign: "center",
                py: 3,
                px: 1,
                border: 1,
                borderColor: "divider",
              }}
            >
              <DescriptionOutlined color="action" />
              <Typography variant="body2" color="text.secondary">
                {t(general ? "generation_profile_preview_empty" : "generation_preview_empty")}
              </Typography>
            </Stack>
          )}
        </Stack>
      </Box>
      {active && !general && draftView && preview && (
        <Box sx={{ mt: 3 }}><CvApplicationDocuments view={draftView} onDenial={onDenial} /></Box>
      )}
      {offerActive && editTarget && (
        <CvAiEditDialog base={editTarget.view} selection={editTarget.selection}
          connectionLabel={connections.find(item => item.connection_id === editTarget.selection.connection_id)?.label}
          onDenial={onDenial} onClose={(outcome) => {
            setEditTarget(null);
            if (outcome === "applied") requestAnimationFrame(() => previewTitle.current?.focus());
          }}
          onApply={async (next) => {
            const applied = await workflow.applyEdit(editTarget.view, next);
            if (applied === "applied") setTemplateChoice({ draftId: next.receipt.id, template });
            return applied;
          }}
        />
      )}
      {exit.open && (
        <BaseModal open size="sm" title={t("draft_exit_title")} ariaDescribedBy={`${id}-draft-exit-description`}
          onClose={exit.keepEditing} showCloseButton={false} disableEscapeKeyDown={exit.saving}
          actions={
            <Stack direction={{ xs: "column", sm: "row" }} sx={{ width: "100%", gap: 1, justifyContent: "flex-end", flexWrap: "wrap" }}>
              <Button autoFocus color="inherit" disabled={exit.saving}
                sx={{ ...primaryAction, mr: { sm: "auto" } }} onClick={exit.keepEditing}>{t("draft_exit_keep")}</Button>
              <Button variant="outlined" color="error" disabled={exit.saving || writingVersion}
                sx={primaryAction} onClick={exit.discard}>{t("draft_exit_discard")}</Button>
              <Button variant="contained" loading={exit.saving} disabled={!pdfReady || waitingForLanguage || writingVersion || Boolean(reviewTarget)}
                sx={primaryAction} onClick={() => void exit.saveAndLeave()}>{t("draft_exit_save")}</Button>
            </Stack>
          }>
          <Typography id={`${id}-draft-exit-description`} variant="body2" color="text.secondary">
            {t("draft_exit_description")}
          </Typography>
          {exit.saveFailed && <Alert severity="error">{t("draft_exit_save_error")}</Alert>}
        </BaseModal>
      )}
      {active &&
        reviewTarget?.view.receipt.review &&
        draftView?.receipt.id === reviewTarget.view.receipt.id && (
          <ReviewEvidenceDialog
            key={reviewTarget.view.receipt.id + ":" + reviewTarget.requirement.id}
            requirement={reviewTarget.requirement}
            facts={[
              ...(reviewTarget.view.receipt.draft?.selectedFacts ?? []),
              ...(reviewTarget.view.receipt.draft?.remainingFacts ?? []),
            ].filter((fact) => reviewTarget.requirement.evidenceIds.includes(fact.id))}
            baseline={reviewTarget.view.receipt.review}
            onSave={(input) => workflow.review(reviewTarget.view, input)}
            onReload={() => workflow.reloadReview(reviewTarget.view)}
            onError={workflow.reportError}
            onClose={() => setReviewTarget(null)}
          />
        )}
    </Box>
  );
}
