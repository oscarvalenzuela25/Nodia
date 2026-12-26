import { useEffect, useId, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { Alert, Box, Button, Checkbox, FormControlLabel, IconButton, Paper, Stack, Tab, Tabs, Tooltip, Typography } from "@mui/material";
import AddOutlined from "@mui/icons-material/AddOutlined";
import CloseOutlined from "@mui/icons-material/CloseOutlined";
import DeleteOutlined from "@mui/icons-material/DeleteOutlined";
import ArrowUpwardOutlined from "@mui/icons-material/ArrowUpwardOutlined";
import ArrowDownwardOutlined from "@mui/icons-material/ArrowDownwardOutlined";
import HelpOutlineOutlined from "@mui/icons-material/HelpOutlineOutlined";
import SaveOutlined from "@mui/icons-material/SaveOutlined";
import { useTranslation } from "react-i18next";
import { Controller, useFieldArray, useForm, useWatch, type Control, type FieldErrors, type FieldPath, type UseFormSetValue } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import ConfirmDialog from "../../../../components/ConfirmDialog";
import TextInput from "../../../../components/inputs/TextInput";
import SelectSingleInput from "../../../../components/inputs/SelectSingleInput";
import { profileEditorSchema, profileEditorValues, profileRowLimit, type ProfileForm, type ProfileInput, type ProfileRecord } from "../../infrastructure/profileSchema";
import { cvAddProfileLanguage, cvProfileLanguages, cvRemoveProfileLanguage, type CvContentLanguage } from "../../infrastructure/profileLocales";
import { getProjectStatus, projectStatusLabel, projectStatuses, type ProjectStatus } from "../../infrastructure/projectStatus";
import { describeHttpProfileFailure, type ProfileWriteFailure } from "../../infrastructure/profileWriteFeedback";
import { collections, contactFields, personalFields, type ProfileCollection, type ProfileField } from "./profileFields";
import ProfileContactPhone from "./ProfileContactPhone";
import { ProfileEditorModal } from "./styles";

type FormControl = Control<ProfileForm, unknown, ProfileInput>;
const fieldGrid = { display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))" }, gap: 2 };
const target = { minHeight: 44, minWidth: 44 };
const sectionRule = { borderTop: 1, borderColor: "divider", pt: 2 };
const sectionHeading = { typography: "h6", fontFamily: "var(--nodia-editorial-display)", fontWeight: 600 };

type ActiveProfileHelp = { id: string; activated: boolean };
type ProfileHelp = {
  active: ActiveProfileHelp | null;
  setActive: Dispatch<SetStateAction<ActiveProfileHelp | null>>;
};
type ProfileFieldGroup = "personal" | "contact" | ProfileCollection;
type LocaleFieldPrefix = "" | `translations.${CvContentLanguage}.`;
type ProjectStatusField = { selected?: ProjectStatus; clearEndMonth: () => void; language: CvContentLanguage };
const sharedFields = personalFields.filter(item => item.name === "profile_name" || item.name === "full_name");
const localizedFields = personalFields.filter(item => !sharedFields.includes(item));

function ProfileInputField({ item, name, group, help, control, disabled, autoFocus, language, fullRow, projectStatus, contactPhone }: {
  item: ProfileField; name: FieldPath<ProfileForm>; control: FormControl; disabled: boolean; autoFocus?: boolean;
  group: ProfileFieldGroup; help: ProfileHelp; language?: CvContentLanguage; fullRow?: boolean; projectStatus?: ProjectStatusField;
  contactPhone?: LocaleFieldPrefix;
}) {
  const { t } = useTranslation("nodiaCv", { lng: language });
  const id = useId();
  const helpId = `${id}-help`;
  const label = t(`fields.${item.name}`);
  if (item.kind === "checkbox") {
    return (
      <Box sx={{ gridColumn: "1 / -1", minWidth: 0 }}>
        <Controller name={name} control={control} render={({ field }) => (
          <FormControlLabel label={label} disabled={disabled} sx={{ minHeight: target.minHeight, ml: 0, mr: 0 }}
            control={<Checkbox name={field.name} checked={field.value === true} onBlur={field.onBlur}
              onChange={(_, checked) => field.onChange(checked)} />} />
        )} />
      </Box>
    );
  }
  const helpOpen = !disabled && help.active?.id === helpId;
  const dismissHelp = (fromMouseLeave = false) => {
    help.setActive(current => current?.id === helpId && !(fromMouseLeave && current.activated) ? null : current);
  };
  const helpButton = (
    <IconButton
      id={helpId}
      type="button"
      size="small"
      aria-label={t("field_help_label", { field: label })}
      aria-expanded={helpOpen}
      disabled={disabled}
      onClick={() => help.setActive(current => current?.id === helpId && current.activated
        ? null
        : { id: helpId, activated: true })}
      onBlur={() => dismissHelp()}
      sx={{ width: { xs: 44, sm: 28 }, height: { xs: 44, sm: 28 }, flexShrink: 0, color: "text.secondary" }}
    >
      <HelpOutlineOutlined sx={{ fontSize: 18 }} />
    </IconButton>
  );
  const labelAdornment = disabled ? helpButton : (
    <Tooltip
      id={`${helpId}-description`}
      title={t(`field_help.${group}.${item.name}`)}
      slotProps={{ tooltip: { lang: language } }}
      open={helpOpen}
      onOpen={() => help.setActive({ id: helpId, activated: false })}
      // A tap also emits mouse events. Its help stays open until dismissed.
      onClose={event => dismissHelp(event.type === "mouseleave")}
      enterDelay={0}
      describeChild
      disableTouchListener
      arrow
    >
      {helpButton}
    </Tooltip>
  );
  if (contactPhone !== undefined) {
    return <ProfileContactPhone id={id} label={label} labelAdornment={labelAdornment} control={control}
      prefix={contactPhone} disabled={disabled} language={language} />;
  }
  const multiline = item.kind === "area" || item.kind === "lines";
  const hint = item.kind === "lines" ? t("one_per_line")
    : item.kind === "month" ? t("month_hint")
      : item.kind === "year" ? t("year_hint") : undefined;
  const type = item.kind === "email" || item.kind === "url" || item.kind === "tel" ? item.kind : "text";
  return (
    <Box sx={{ gridColumn: multiline || fullRow ? "1 / -1" : undefined, minWidth: 0 }}>
      <Controller name={name} control={control} render={({ field, fieldState }) => {
        const value = Array.isArray(field.value) ? field.value.join("\n") : typeof field.value === "string" ? field.value : "";
        const helperText = fieldState.error?.message ? t(fieldState.error.message) : hint;
        if (projectStatus) {
          return <SelectSingleInput id={id} label={label} labelAdornment={labelAdornment} value={projectStatus.selected ?? null}
            disabled={disabled} clearable={false} searchable={false} placeholder={t("project_status.choose")}
            onChange={next => {
              const choice = projectStatuses.find(status => status === next);
              if (!choice) return;
              if (choice === "in_progress") projectStatus.clearEndMonth();
              field.onChange(projectStatusLabel(choice, projectStatus.language));
            }}
            error={Boolean(fieldState.error)} helperText={helperText ?? (!projectStatus.selected && value
              ? t("project_status.previous", { status: value }) : undefined)}
            options={projectStatuses.map(status => ({ value: status, label: t(`project_status.${status}`) }))} />;
        }
        return item.kind === "status" ? (
          <SelectSingleInput id={id} label={label} labelAdornment={labelAdornment} value={value || "unspecified"} disabled={disabled} clearable={false}
            searchPlaceholder={t("core:search")} emptyOptionsContent={t("core:no_options_found")}
            onChange={next => field.onChange(next === "unspecified" ? "" : next)}
            error={Boolean(fieldState.error)} helperText={helperText}
            options={[{ value: "unspecified", label: t("status.unspecified") }, { value: "current", label: t("status.current") },
              { value: "finished", label: t("status.finished") }]} />
        ) : (
          <TextInput id={id} name={field.name} label={label} labelAdornment={labelAdornment} value={value} onChange={field.onChange} onBlur={field.onBlur} autoFocus={autoFocus}
            disabled={disabled} required={item.required} type={type} multiline={multiline} minRows={multiline ? 2 : undefined}
            maxRows={multiline ? 6 : undefined} placeholder={item.kind === "month" ? "YYYY-MM" : item.kind === "year" ? "YYYY" : undefined}
            inputMode={item.kind === "year" ? "numeric" : undefined} error={Boolean(fieldState.error)} helperText={helperText} />
        );
      }} />
    </Box>
  );
}

function ProjectFields({ fields, path, help, control, disabled, language, setValue }: {
  fields: ProfileField[]; path: `${LocaleFieldPrefix}projects.${number}`; help: ProfileHelp;
  control: FormControl; disabled: boolean; language: CvContentLanguage; setValue: UseFormSetValue<ProfileForm>;
}) {
  const [status, endMonth] = useWatch({ control, name: [`${path}.status`, `${path}.end_month`], exact: true });
  const selected = getProjectStatus(status, Boolean(endMonth));
  const inProgress = selected === "in_progress";
  const projectStatus: ProjectStatusField = {
    selected, language, clearEndMonth: () => setValue(`${path}.end_month`, "", { shouldDirty: true, shouldValidate: true }),
  };
  return (
    <Box sx={fieldGrid}>
      {fields.map(item => item.name === "end_month" && inProgress ? null : (
        <ProfileInputField key={item.name} item={item} name={`${path}.${item.name}` as FieldPath<ProfileForm>}
          group="projects" help={help} control={control} disabled={disabled} language={language}
          fullRow={item.name === "start_month" && inProgress} projectStatus={item.name === "status" ? projectStatus : undefined} />
      ))}
    </Box>
  );
}

function ProfileCollectionEditor({ definition, prefix, help, control, disabled, language, setValue }: {
  definition: (typeof collections)[number]; prefix: LocaleFieldPrefix; help: ProfileHelp; control: FormControl; disabled: boolean;
  language: CvContentLanguage; setValue: UseFormSetValue<ProfileForm>;
}) {
  const { t } = useTranslation("nodiaCv", { lng: language });
  const id = useId();
  const addButton = useRef<HTMLButtonElement>(null);
  const rowsRoot = useRef<HTMLDivElement>(null);
  const { fields, append, remove, move } = useFieldArray({
    control, name: `${prefix}${definition.name}`, keyName: "editorKey",
  });
  const focusRow = (index: number) => {
    requestAnimationFrame(() => {
      const field = rowsRoot.current?.querySelectorAll<HTMLElement>("[data-cv-editor-row]")[index]?.querySelector<HTMLElement>("input, textarea");
      (field ?? addButton.current)?.focus();
    });
  };
  return (
    <Stack component="section" aria-labelledby={id} spacing={2} sx={sectionRule}>
      <Stack direction={{ xs: "column", sm: "row" }} sx={{ alignItems: { xs: "stretch", sm: "center" }, justifyContent: "space-between", gap: 1 }}>
        <Typography id={id} component="h3" sx={sectionHeading}>{t(`sections.${definition.name}`)}</Typography>
        <Button ref={addButton} variant="outlined" startIcon={<AddOutlined />} sx={target}
          disabled={disabled || fields.length >= profileRowLimit}
          onClick={() => {
            const initial = definition.name === "projects"
              ? { ...definition.initial, status: projectStatusLabel("in_progress", language) }
              : definition.initial;
            append(initial, { shouldFocus: false });
            focusRow(fields.length);
          }}>
          {t(`add.${definition.name}`)}
        </Button>
      </Stack>
      <Stack ref={rowsRoot} spacing={1.5}>
        {fields.map((row, index) => (
          <Paper key={row.editorKey} data-cv-editor-row variant="outlined" sx={theme => ({
            p: { xs: 1.5, sm: 2 }, minWidth: 0,
            ...(theme.editorial && { px: 0, borderWidth: "0 0 1px", borderRadius: 0, bgcolor: "transparent" }),
          })}>
            <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 0.5, mb: 1.5 }}>
              <Typography component="h4" variant="subtitle2">{t(`items.${definition.name}`, { count: index + 1 })}</Typography>
              <Stack direction="row">
                <Tooltip title={t("move_up")}><span>
                  <IconButton type="button" size="small" sx={target} aria-label={t("move_up")} disabled={disabled || index === 0}
                    onClick={() => { move(index, index - 1); focusRow(index - 1); }}><ArrowUpwardOutlined fontSize="small" /></IconButton>
                </span></Tooltip>
                <Tooltip title={t("move_down")}><span>
                  <IconButton type="button" size="small" sx={target} aria-label={t("move_down")} disabled={disabled || index === fields.length - 1}
                    onClick={() => { move(index, index + 1); focusRow(index + 1); }}><ArrowDownwardOutlined fontSize="small" /></IconButton>
                </span></Tooltip>
                <Tooltip title={t("remove_row")}>
                  <IconButton type="button" size="small" color="error" sx={target} aria-label={t("remove_row")} disabled={disabled}
                    onClick={() => { remove(index); focusRow(Math.min(index, fields.length - 2)); }}><DeleteOutlined fontSize="small" /></IconButton>
                </Tooltip>
              </Stack>
            </Stack>
            {definition.name === "projects" ? (
              <ProjectFields fields={definition.fields} path={`${prefix}projects.${index}`} help={help}
                control={control} disabled={disabled} language={language} setValue={setValue} />
            ) : (
              <Box sx={fieldGrid}>
                {definition.fields.map(item => (
                  <ProfileInputField key={item.name} item={item} name={`${prefix}${definition.name}.${index}.${item.name}` as FieldPath<ProfileForm>}
                    group={definition.name} help={help} control={control} disabled={disabled} language={language} />
                ))}
              </Box>
            )}
          </Paper>
        ))}
      </Stack>
    </Stack>
  );
}

type Props = {
  title: string;
  values: ProfileForm;
  editing?: Pick<ProfileRecord, "id" | "revision">;
  onClose: () => void;
  onSave: (values: ProfileInput, intent: { requestKey: string } | Pick<ProfileRecord, "id" | "revision">) => Promise<unknown>;
  onReload?: () => Promise<ProfileRecord>;
  describeFailure?: (error: unknown) => ProfileWriteFailure;
};

export default function ProfileEditor({ title, values, editing, onClose, onSave, onReload, describeFailure = describeHttpProfileFailure }: Props) {
  const { t } = useTranslation("nodiaCv");
  const id = useId();
  const editor = useRef<HTMLFormElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const inFlight = useRef(false);
  const [discard, setDiscard] = useState(false);
  const [serverError, setServerError] = useState("");
  const [baseline, setBaseline] = useState(editing);
  const [conflict, setConflict] = useState(false);
  const [reloading, setReloading] = useState(false);
  const [uncertain, setUncertain] = useState<{ input: ProfileInput; key: string }>();
  const [activeHelp, setActiveHelp] = useState<ActiveProfileHelp | null>(null);
  const [languageRemoval, setLanguageRemoval] = useState<{ language: CvContentLanguage; open: boolean }>();
  const { handleSubmit, control, getValues, reset, setError, setValue, formState: { isDirty, isSubmitting, errors } } = useForm<ProfileForm, unknown, ProfileInput>({
    resolver: zodResolver(profileEditorSchema), defaultValues: values, mode: "onTouched",
  });
  const languages = useWatch({ control, compute: cvProfileLanguages });
  const [activeLanguage, setActiveLanguage] = useState<CvContentLanguage>(() => cvProfileLanguages(values)[0]);
  const primaryLanguage = languages[0];
  const otherLanguage = activeLanguage === "es" ? "en" : "es";
  const localeTabId = (language: CvContentLanguage) => `${id}-language-${language}`;
  const { t: tContent } = useTranslation("nodiaCv", { lng: activeLanguage });
  const busy = isSubmitting || reloading;
  const disabled = busy || Boolean(uncertain);
  const bilingual = languages.length === 2;
  const help: ProfileHelp = { active: activeHelp, setActive: setActiveHelp };
  const removalLabel = languageRemoval ? t(`document_language.${languageRemoval.language}`) : "";
  const closeLanguageRemoval = () => setLanguageRemoval(current => current && { ...current, open: false });

  useEffect(() => {
    const ownerDocument = editor.current?.ownerDocument;
    if (!ownerDocument || !activeHelp || disabled) return;

    const dismissOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      setActiveHelp(null);
    };
    const dismissOnOutsidePointer = (event: PointerEvent) => {
      if (!(event.target instanceof Node)) return;
      const trigger = ownerDocument.getElementById(activeHelp.id);
      const tooltip = ownerDocument.getElementById(`${activeHelp.id}-description`);
      if (trigger?.contains(event.target) || tooltip?.contains(event.target)) return;
      setActiveHelp(null);
    };
    // Capture Escape before the surrounding modal interprets it as a close.
    ownerDocument.addEventListener("keydown", dismissOnEscape, true);
    ownerDocument.addEventListener("pointerdown", dismissOnOutsidePointer, true);
    return () => {
      ownerDocument.removeEventListener("keydown", dismissOnEscape, true);
      ownerDocument.removeEventListener("pointerdown", dismissOnOutsidePointer, true);
    };
  }, [activeHelp, disabled]);

  const close = () => {
    if (inFlight.current) return;
    if (isDirty || uncertain) {
      setDiscard(true);
      requestAnimationFrame(() => editor.current?.querySelector<HTMLElement>("[data-cv-keep]")?.focus());
    } else onClose();
  };

  const save = async (input: ProfileInput) => {
    if (inFlight.current || discard || conflict) return;
    const intent = baseline ?? { requestKey: uncertain?.key ?? crypto.randomUUID() };
    inFlight.current = true;
    setActiveHelp(null);
    setServerError("");
    try {
      await onSave(uncertain?.input ?? input, intent);
    } catch (error) {
      const failure = describeFailure(error);
      if ("requestKey" in intent && failure.mayHaveCommitted) setUncertain({ input: uncertain?.input ?? input, key: intent.requestKey });
      else setUncertain(undefined);
      if (baseline && failure.conflict) setConflict(true);
      if (failure.invalidDateField) {
        const language = failure.invalidDateField.startsWith("translations.")
          ? languages[1] : primaryLanguage;
        if (language) setActiveLanguage(language);
        setError(failure.invalidDateField, { type: "server", message: "nodiaCv:invalid_profile_dates" });
      }
      setServerError(failure.message);
      requestAnimationFrame(() => errorRef.current?.focus());
    } finally {
      inFlight.current = false;
    }
  };

  const reload = async () => {
    if (!onReload || inFlight.current) return;
    inFlight.current = true;
    setReloading(true);
    try {
      const current = await onReload();
      reset(profileEditorValues(current));
      setActiveLanguage(cvProfileLanguages(current)[0]);
      setBaseline({ id: current.id, revision: current.revision });
      setServerError("");
      setConflict(false);
      requestAnimationFrame(() => editor.current?.querySelector<HTMLElement>("input")?.focus());
    } catch (error) {
      setServerError(describeFailure(error).message);
    } finally {
      inFlight.current = false;
      setReloading(false);
    }
  };

  const selectLanguage = (language: CvContentLanguage) => {
    setActiveHelp(null);
    setActiveLanguage(language);
  };

  const changeLanguages = (next: ProfileForm, language: CvContentLanguage) => {
    reset(next, { keepDefaultValues: true });
    selectLanguage(language);
    requestAnimationFrame(() => editor.current?.ownerDocument.getElementById(localeTabId(language))?.focus());
  };

  const focusInvalid = (invalidFields: FieldErrors<ProfileForm>) => {
    requestAnimationFrame(() => {
      const invalid = editor.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
      if (invalid) {
        invalid.focus();
        return;
      }
      const otherHasError = otherLanguage === primaryLanguage
        ? Object.keys(invalidFields).some(field => field !== "root" && field !== "translations")
        : invalidFields.translations?.[otherLanguage];
      if (languages.includes(otherLanguage) && otherHasError) {
        selectLanguage(otherLanguage);
        requestAnimationFrame(() => editor.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      } else {
        errorRef.current?.focus();
      }
    });
  };

  return (
    <ProfileEditorModal open title={title} size="lg" onClose={close} disableEscapeKeyDown={busy} showCloseButton={!busy}
      actions={<>
        <Button type="button" variant="outlined" disabled={busy} onClick={close} sx={target}>{t("core:cancel")}</Button>
        <Button type="submit" form={id} variant="contained" startIcon={<SaveOutlined />} loading={isSubmitting}
          disabled={discard || conflict || reloading} sx={target}>{t(uncertain ? "retry_save" : "save_profile")}</Button>
      </>}>
      <Stack ref={editor} component="form" id={id} noValidate spacing={3}
        onSubmit={event => { void handleSubmit(save, focusInvalid)(event); }}>
        {discard && (
          <Alert severity="warning">
            <Stack spacing={1}>
              <Typography variant="body2">{t(uncertain ? "discard_uncertain" : "discard_confirm")}</Typography>
              <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                <Button type="button" data-cv-keep variant="outlined" color="inherit" sx={target}
                  onClick={() => {
                    setDiscard(false);
                    requestAnimationFrame(() => editor.current?.querySelector<HTMLElement>("input")?.focus());
                  }}>{t("keep_editing")}</Button>
                <Button type="button" variant="outlined" color="inherit" sx={target} onClick={onClose}>{t("discard")}</Button>
              </Stack>
            </Stack>
          </Alert>
        )}
        {(serverError || errors.root?.message) && (
          <Alert ref={errorRef} tabIndex={-1} severity="error">{serverError || t(errors.root?.message ?? "core:server_error_toast")}</Alert>
        )}
        {conflict && <Stack direction={{ xs: "column", sm: "row" }} sx={{ alignItems: { xs: "stretch", sm: "center" }, gap: 1 }}>
          <Typography variant="body2" color="text.secondary" sx={{ flex: 1 }}>{t("reload_profile_description")}</Typography>
          <Button type="button" variant="outlined" loading={reloading} sx={target} onClick={() => { void reload(); }}>
            {t("reload_profile")}
          </Button>
        </Stack>}
        {uncertain && <Alert severity="warning">{t("uncertain_create")}</Alert>}
        <Stack direction={{ xs: "column", sm: "row" }} sx={{
          borderBottom: 1, borderColor: "divider", alignItems: { xs: "stretch", sm: "center" },
          justifyContent: "space-between", gap: 2, pb: { xs: bilingual ? 2 : 0, sm: 0 },
        }}>
          <Box sx={{ position: "relative", width: bilingual ? "min(100%, 15rem)" : "fit-content", minWidth: 0 }}>
            <Tabs value={activeLanguage} selectionFollowsFocus aria-label={t("profile_language_tabs")}
              onChange={(_, language: CvContentLanguage) => selectLanguage(language)}
              sx={{ "& .MuiTab-root": {
                minHeight: 44,
                ...(bilingual && { flex: "1 1 0", minWidth: 0, pl: 1, pr: 5.5 }),
              } }}>
              {languages.map(language => <Tab key={language} value={language} id={localeTabId(language)} type="button"
                aria-controls={`${id}-panel-${language}`}
                disabled={disabled} label={t(`document_language.${language}`)} />)}
            </Tabs>
            {bilingual && (
              <Box sx={{ position: "absolute", inset: 0, display: "grid", gridAutoFlow: "column", gridAutoColumns: "1fr", pointerEvents: "none" }}>
                {languages.map(language => {
                  const label = t("profile_remove_language", { language: t(`document_language.${language}`) });
                  return <Tooltip key={language} title={label}>
                    <IconButton type="button" aria-label={label} disabled={disabled} size="small"
                      onClick={() => { setActiveHelp(null); setLanguageRemoval({ language, open: true }); }}
                      sx={{ justifySelf: "end", alignSelf: "start", pointerEvents: "auto", color: "text.secondary",
                        width: 44, height: 44, "&:hover": { color: "error.main" } }}>
                      <CloseOutlined fontSize="small" />
                    </IconButton>
                  </Tooltip>;
                })}
              </Box>
            )}
          </Box>
          {!bilingual && (
            <Button type="button" variant="outlined" disabled={disabled} startIcon={<AddOutlined />} sx={{ ...target, mb: 1.5 }}
              onClick={() => changeLanguages(cvAddProfileLanguage(getValues(), otherLanguage), otherLanguage)}>
              {t("profile_add_language", { language: t(`document_language.${otherLanguage}`) })}
            </Button>
          )}
        </Stack>
        <Box sx={fieldGrid}>
          {sharedFields.map(item => <ProfileInputField key={item.name} item={item} name={item.name as FieldPath<ProfileForm>}
            group="personal" help={help} control={control} disabled={disabled} autoFocus={!editing && item.name === "profile_name"} />)}
        </Box>
        {languages.map(language => {
          const prefix: LocaleFieldPrefix = language === primaryLanguage ? "" : `translations.${language}.`;
          return (
            <Box key={language} id={`${id}-panel-${language}`} role="tabpanel" lang={language} aria-labelledby={localeTabId(language)} hidden={activeLanguage !== language}>
              {activeLanguage === language && (
                <Stack key={prefix} spacing={3}>
                  <Box sx={fieldGrid}>
                    {localizedFields.map(item => <ProfileInputField key={item.name} item={item}
                      name={`${prefix}${item.name}` as FieldPath<ProfileForm>}
                      group="personal" help={help} control={control} disabled={disabled} language={language} />)}
                  </Box>
                  <Stack component="section" aria-labelledby={`${id}-contact-${language}`} spacing={2} sx={sectionRule}>
                    <Typography id={`${id}-contact-${language}`} component="h3" sx={sectionHeading}>{tContent("sections.contact")}</Typography>
                    <Box sx={fieldGrid}>
                      {contactFields.map(item => <ProfileInputField key={item.name} item={item}
                        name={`${prefix}contact.${item.name}` as FieldPath<ProfileForm>}
                        group="contact" help={help} control={control} disabled={disabled} language={language}
                        contactPhone={item.name === "phone" ? prefix : undefined} />)}
                    </Box>
                  </Stack>
                  {collections.map(definition => <ProfileCollectionEditor key={definition.name} definition={definition}
                    prefix={prefix} help={help} control={control} disabled={disabled} language={language} setValue={setValue} />)}
                </Stack>
              )}
            </Box>
          );
        })}
      </Stack>
      <ConfirmDialog open={languageRemoval?.open ?? false} onClose={closeLanguageRemoval} autoFocusCancel closeOnEscape
        title={t("profile_remove_language", { language: removalLabel })}
        message={t("profile_remove_language_confirm", { language: removalLabel })}
        onConfirm={() => {
          if (!languageRemoval?.open) return;
          const next = cvRemoveProfileLanguage(getValues(), languageRemoval.language);
          closeLanguageRemoval();
          changeLanguages(next, cvProfileLanguages(next)[0]);
        }} />
    </ProfileEditorModal>
  );
}
