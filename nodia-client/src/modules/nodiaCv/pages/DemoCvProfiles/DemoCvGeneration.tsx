import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Box, Button, LinearProgress, Paper, Stack, ToggleButton, ToggleButtonGroup, Tooltip, Typography } from "@mui/material";
import DescriptionOutlined from "@mui/icons-material/DescriptionOutlined";
import LockOutlined from "@mui/icons-material/LockOutlined";
import { Skeleton } from "boneyard-js/react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { sileo } from "sileo";
import SelectSingleInput from "../../../../components/inputs/SelectSingleInput";
import { canUseDemoData, demoStorageErrorKey, notifyDemoChange } from "../../../../demo/demoQuerySync";
import { cvFieldsGrid, cvModeChoice, cvWorkspaceGrid, cvWorkspaceHeading, cvWorkspaceSection } from "../../components/CvGeneration/styles";
import CvPdfReview from "../../components/CvPdfReview";
import CvVersionNameDialog from "../../components/CvVersionNameDialog";
import { DemoCvPdfError } from "../../infrastructure/demoCvPdfDocument";
import { demoCvProfilesKey, DemoProfileError, readDemoProfiles } from "../../infrastructure/demoProfiles";
import { DemoCvVersionError, nextDemoCvVersionNumber, renderDemoCvLocales, saveDemoCvVersion } from "../../infrastructure/demoCvVersions";
import { cvDefaultPdfTemplate, cvPdfTemplateSchema } from "../../infrastructure/generationSchema";
import { CvPdfIntegrityError, type CvPdfTemplate, type CvVersionLanguage } from "../../infrastructure/pdfVersions";
import type { ProfileRecord } from "../../infrastructure/profileSchema";
import { cvVersionDefaultName } from "../../infrastructure/versionNames";
import { ProfilesHeader, ProfileNotice, profileAction } from "./styles";
import useDemoCvLifetime from "./useDemoCvLifetime";

type Props = {
  loginState: { demoReturnPath: string };
  onOpenProfiles: () => void;
  onOpenVersions: () => void;
};

function pdfErrorKey(error: unknown) {
  if (error instanceof CvPdfIntegrityError) return "pdf_integrity_failed";
  return error instanceof DemoCvPdfError ? error.code : "pdf_render_failed";
}

function errorKey(error: unknown) {
  return error instanceof DemoProfileError || error instanceof DemoCvVersionError ? error.key : demoStorageErrorKey(error);
}

export default function DemoCvGeneration({ loginState, onOpenProfiles, onOpenVersions }: Props) {
  const { t } = useTranslation("nodiaCv");
  const client = useQueryClient();
  const [profileId, setProfileId] = useState<string | null>(null);
  const [previewLanguage, setPreviewLanguage] = useState<CvVersionLanguage | null>(null);
  const [template, setTemplate] = useState<CvPdfTemplate>(cvDefaultPdfTemplate);
  const [aiHintOpen, setAiHintOpen] = useState(false);
  const [naming, setNaming] = useState(false);
  const lifetime = useDemoCvLifetime();
  const busyOperation = useRef(false);
  const saveKeys = useRef(new Map<string, string>());

  const profiles = useQuery({
    queryKey: demoCvProfilesKey,
    queryFn: ({ signal }) => readDemoProfiles(signal),
    gcTime: 0,
    networkMode: "always",
    retry: false,
    meta: { errorNotification: "handled-locally" },
  });
  const prepare = useMutation({
    networkMode: "always",
    retry: false,
    gcTime: 0,
    mutationFn: async (input: { profile: ProfileRecord; template: CvPdfTemplate; signal: AbortSignal }) => {
      input.signal.throwIfAborted();
      const result = await renderDemoCvLocales(input.profile, input.template, input.signal);
      const alternateBytes = result.alternate && {
        buffer: await result.alternate.pdf.arrayBuffer(), sha256: result.alternate.description.sha256,
      };
      input.signal.throwIfAborted();
      return {
        ...result,
        alternateBytes,
        profileId: input.profile.id,
        profileRevision: input.profile.revision,
        requestKey: crypto.randomUUID(),
      };
    },
  });
  const save = useMutation({
    networkMode: "always",
    retry: false,
    gcTime: 0,
    mutationFn: ({ input, signal }: { input: Parameters<typeof saveDemoCvVersion>[0]; signal: AbortSignal }) =>
      saveDemoCvVersion(input, signal),
  });

  const selected = profiles.data?.find(record => record.id === profileId);
  const prepared = prepare.data;
  const draft = prepared && selected && selected.id === prepared.profileId &&
    selected.revision === prepared.profileRevision ? prepared : undefined;
  const showingAlternate = draft?.alternate && draft.alternate.language === previewLanguage;
  const nextNumber = useQuery({
    queryKey: ["demo", "cv-version-next-number", naming ? draft?.requestKey : null],
    queryFn: ({ signal }) => nextDemoCvVersionNumber(signal),
    enabled: naming && Boolean(draft),
    gcTime: 0,
    networkMode: "always",
    retry: false,
    meta: { errorNotification: "handled-locally" },
  });
  const busy = profiles.isLoading || profiles.isFetching || prepare.isPending || save.isPending;
  const obsolete = Boolean(prepared && !draft && profiles.data);
  const prepareError = prepare.isError && pdfErrorKey(prepare.error);
  const saveError = save.isError && errorKey(save.error);
  const profileReadError = profiles.isError && demoStorageErrorKey(profiles.error);
  const nextNumberError = nextNumber.isError ? errorKey(nextNumber.error) : undefined;

  useEffect(() => {
    if (nextNumberError && canUseDemoData()) sileo.error({ title: t(nextNumberError) });
  }, [nextNumber.error, nextNumberError, t]);

  function clearPrepared() {
    prepare.reset();
    save.reset();
    setNaming(false);
    setPreviewLanguage(null);
    saveKeys.current.clear();
  }

  function signalForAction() {
    const signal = lifetime.current?.signal;
    return busy || busyOperation.current || !signal || signal.aborted || !canUseDemoData() ? undefined : signal;
  }

  async function preparePdf() {
    const signal = signalForAction();
    if (!signal || !selected) return;
    busyOperation.current = true;
    clearPrepared();
    try {
      await prepare.mutateAsync({ profile: selected, template, signal });
      if (!signal.aborted && canUseDemoData()) sileo.success({ title: t("pdf_prepared") });
    } catch (error) {
      if (!signal.aborted && canUseDemoData()) {
        sileo.error({ title: t(pdfErrorKey(error)) });
      }
    } finally {
      busyOperation.current = false;
    }
  }

  async function savePdf(name: string) {
    const signal = signalForAction();
    if (!signal || !selected || !draft || save.isSuccess) return;
    busyOperation.current = true;
    const prior = saveKeys.current.get(name);
    const requestKey = prior ?? (saveKeys.current.size === 0 ? draft.requestKey : crypto.randomUUID());
    saveKeys.current.set(name, requestKey);
    try {
      const version = await save.mutateAsync({ input: {
        requestKey,
        name,
        profile: { id: selected.id, revision: selected.revision },
        template,
        language: draft.language,
        pdf: new Blob([draft.bytes.buffer], { type: "application/pdf" }),
        description: draft.description,
        alternate: draft.alternate,
      }, signal });
      if (!signal.aborted && canUseDemoData()) {
        setNaming(false);
        sileo.success({ title: t("version_saved", { number: version.version_number }) });
      }
      await notifyDemoChange(client);
    } catch (error) {
      if (!signal.aborted && canUseDemoData()) {
        const key = errorKey(error);
        if (key) sileo.error({ title: t(key) });
      }
    } finally {
      busyOperation.current = false;
    }
  }

  return (
    <Box sx={{ minWidth: 0, containerType: "inline-size" }}>
      <Box sx={cvWorkspaceGrid}>
      <Stack component="section" spacing={2} sx={{ ...cvWorkspaceSection, containerType: "inline-size" }}
        aria-labelledby="demo-cv-prepare">
        <ProfilesHeader>
          <Box>
            <Typography component="h2" variant="h6" id="demo-cv-prepare" sx={cvWorkspaceHeading}>{t("generation_prepare")}</Typography>
            <Typography color="text.secondary" variant="body2">{t("demo_generation_description")}</Typography>
          </Box>
          <Button component={Link} to="/login" state={loginState} variant="outlined" sx={profileAction}>
            {t("auth:login_title")}
          </Button>
        </ProfilesHeader>
        <Stack direction="row" spacing={1} role="group" aria-label={t("generation_mode_label")}
          sx={{ alignSelf: { xs: "stretch", sm: "flex-start" }, minWidth: 0 }}>
          <ToggleButton value="profile" type="button" size="small" selected sx={cvModeChoice}>
            <DescriptionOutlined fontSize="small" sx={{ mr: 0.75 }} />{t("generation_mode_general")}
          </ToggleButton>
          <Tooltip title={t("demo_ai_locked")} describeChild open={aiHintOpen}
            onOpen={() => setAiHintOpen(true)} onClose={() => setAiHintOpen(false)}>
            <ToggleButton value="offer" type="button" size="small" aria-disabled="true"
              onClick={() => setAiHintOpen(true)} onFocus={() => setAiHintOpen(true)} onBlur={() => setAiHintOpen(false)}
              sx={[cvModeChoice, { color: "text.secondary", cursor: "help" }]}>
              <LockOutlined fontSize="small" sx={{ mr: 0.75 }} />{t("generation_mode_offer")}
            </ToggleButton>
          </Tooltip>
        </Stack>
        {profileReadError && (
          <Alert severity="error" action={<Button variant="outlined" color="inherit" disabled={profiles.isFetching}
            onClick={() => { void profiles.refetch(); }}>{t("core:retry")}</Button>}>{t(profileReadError)}</Alert>
        )}
        {profiles.isLoading && <Skeleton loading name="demo-cv-generation"><Paper variant="outlined" sx={{ height: 112 }} /></Skeleton>}
        {profiles.data && profiles.isFetching && <LinearProgress aria-label={t("updating_profiles")} />}
        {profiles.data?.length === 0 && !profiles.isError ? (
          <ProfileNotice variant="outlined">
            <Typography component="h3" variant="h6">{t("empty_profiles")}</Typography>
            <Typography color="text.secondary">{t("empty_profiles_description")}</Typography>
            <Button variant="contained" sx={profileAction} disabled={busy} onClick={onOpenProfiles}>{t("tabs.profiles")}</Button>
          </ProfileNotice>
        ) : (
          <Box sx={cvFieldsGrid}>
            <SelectSingleInput label={t("generation_profile")} value={selected?.id ?? null}
              disabled={busy || profiles.isError}
              options={(profiles.data ?? []).map(profile => ({ value: profile.id, label: profile.profile_name }))}
              onChange={next => { setProfileId(next); clearPrepared(); }} fullWidth />
            <SelectSingleInput label={t("pdf_template")} value={template} disabled={busy} clearable={false}
              options={cvPdfTemplateSchema.options.map(value => ({ value, label: t(`pdf_templates.${value}`) }))}
              onChange={next => {
                const parsed = cvPdfTemplateSchema.safeParse(next);
                if (parsed.success) { setTemplate(parsed.data); clearPrepared(); }
              }} fullWidth />
          </Box>
        )}
        {profileId && profiles.data && !selected && <Alert severity="warning">{t("generation_profile_unavailable")}</Alert>}
        {obsolete && selected && <Alert severity="warning">{t("stale_profile")}</Alert>}
        {prepareError && <Alert severity="error">{t(prepareError)}</Alert>}
        {profiles.data?.length !== 0 && (
          <Button variant="contained" startIcon={<DescriptionOutlined />} loading={prepare.isPending}
            disabled={busy || !selected || profiles.isError} sx={{ ...profileAction, alignSelf: { xs: "stretch", sm: "flex-start" } }}
            onClick={() => { void preparePdf(); }}>{t("demo_generation_action")}</Button>
        )}
      </Stack>
      {draft && (
        <Stack component="section" spacing={2} sx={cvWorkspaceSection} aria-labelledby="demo-cv-pdf">
          <Typography component="h2" variant="h6" id="demo-cv-pdf" sx={cvWorkspaceHeading}>{t("pdf_panel_title")}</Typography>
          {draft.alternate && (
            <ToggleButtonGroup exclusive value={showingAlternate ? draft.alternate.language : draft.language}
              aria-label={t("generation_preview_language")} disabled={busy}
              onChange={(_event, next: CvVersionLanguage | null) => { if (next) setPreviewLanguage(next); }}>
              {[draft.language, draft.alternate.language].map(locale => (
                <ToggleButton key={locale} value={locale} sx={cvModeChoice}>{t(`document_language.${locale}`)}</ToggleButton>
              ))}
            </ToggleButtonGroup>
          )}
          <CvPdfReview key={draft.requestKey + (showingAlternate ? draft.alternate?.language : draft.language)}
            description={showingAlternate ? draft.alternate!.description : draft.description}
            bytes={showingAlternate ? draft.alternateBytes ?? null : draft.bytes}
            filename={`cv-general-${showingAlternate ? draft.alternate?.language : draft.language}.pdf`} showTextOnOpen />
          {save.data ? (
            <ProfilesHeader>
              <Typography role="status" color="text.secondary">{t("version_saved", { number: save.data.version_number })}</Typography>
              <Button variant="outlined" sx={profileAction} disabled={busy} onClick={onOpenVersions}>{t("versions_open_history")}</Button>
            </ProfilesHeader>
          ) : (
            <Button variant="contained" loading={save.isPending} disabled={busy || profiles.isError}
              sx={{ ...profileAction, alignSelf: { xs: "stretch", sm: "flex-start" } }}
              onClick={() => { save.reset(); setNaming(true); }}>{t("version_save")}</Button>
          )}
          {naming && (
            <CvVersionNameDialog mode="save" preparing={nextNumber.isFetching} busy={busy}
              initialName={nextNumber.data === undefined ? undefined :
                cvVersionDefaultName(nextNumber.data, t("generation_mode_general"), t)}
              error={saveError && saveError !== "nodiaCv:version_name_conflict" ? t(saveError) :
                nextNumberError ? t(nextNumberError) : null}
              fieldError={saveError === "nodiaCv:version_name_conflict" ? t(saveError) : null}
              onRetrySuggestion={nextNumber.isError && !saveError ? () => { void nextNumber.refetch(); } : undefined}
              onClose={() => { save.reset(); setNaming(false); }} onSubmit={savePdf} />
          )}
        </Stack>
      )}
      </Box>
    </Box>
  );
}
