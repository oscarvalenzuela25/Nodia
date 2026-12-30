import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Alert, Button, Checkbox, FormControlLabel, Stack, Typography } from "@mui/material";
import AddRounded from "@mui/icons-material/AddRounded";
import { useTranslation } from "react-i18next";
import BaseModal from "../../../../components/BaseModal";
import SelectSingleInput from "../../../../components/inputs/SelectSingleInput";
import TextInput from "../../../../components/inputs/TextInput";
import { getHttpErrorMessage } from "../../../../config/httpFeedback";
import {
  cvTechnologyName,
  type CvGeneration,
  type CvReviewSave,
  type CvTechnologyAddition,
  type CvTechnologyReview,
} from "../../infrastructure/generationSchema";
import { cvHttpStatus, type CvReviewTarget } from "../../infrastructure/useCvGenerationWorkflow";
import { chooseCvTechnology, technologyGroup, initialCvTechnologies, rebaseCvTechnologies, technologyRows } from "./technologySelection";
import { technologyAction, technologyRow } from "./styles";

type Props = {
  view: CvReviewTarget;
  disabled: boolean;
  onSave: (input: CvReviewSave) => Promise<void>;
  onReload: () => Promise<CvGeneration["review"]>;
};
type Editor =
  | { kind: "destination"; name: string; destinationId: string | null }
  | { kind: "evidence"; fixedName?: string; name: string; source: string; detail: string; destinationId: string | null };
const groups = ["matched", "other", "missing"] as const;
const maximum = 64;

export default function CvTechnologies({ view, disabled, onSave, onReload }: Props) {
  const { t } = useTranslation("nodiaCv");
  const formId = useId();
  const destinationInputId = useId();
  const saving = useRef(false);
  const [isSaving, setIsSaving] = useState(false);
  const [changes, setChanges] = useState<{ revision: number; baseline: CvTechnologyReview; values: CvTechnologyReview } | null>(null);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [editorError, setEditorError] = useState<"invalid" | "duplicate" | "maximum" | null>(null);
  const [saveError, setSaveError] = useState<unknown>(null);
  const [atLimit, setAtLimit] = useState(false);
  const editorKind = editor?.kind;
  useEffect(() => {
    if (editorKind !== "destination") return;
    const frame = requestAnimationFrame(() => document.getElementById(destinationInputId)?.focus());
    return () => cancelAnimationFrame(frame);
  }, [editorKind, destinationInputId]);

  const review = view.receipt.review;
  if (!review) return null;
  const current = initialCvTechnologies(view.receipt);
  const values = changes?.values ?? current;
  const options = view.receipt.technology_options ?? [];
  const rows = technologyRows(options, values.additions);
  const destinations = (view.receipt.technology_destinations ?? []).flatMap(({ id, name }) => {
    const label = id === "main_stack" ? t("fields.main_stack") : name;
    return label ? [{ value: id, label }] : [];
  });
  const hasDestinations = destinations.length > 0;
  const validDestination = destinations.some(({ value }) => value === editor?.destinationId);
  const requiresDestination = editor?.kind === "destination" || (editor?.kind === "evidence" && !editor.fixedName);
  const locked = disabled || isSaving;
  const stale = Boolean(changes && changes.revision !== review.revision) || cvHttpStatus(saveError) === 409;
  const selectionLocked = locked || stale;
  const update = (next: CvTechnologyReview) => {
    setSaveError(null);
    setAtLimit(false);
    setChanges({ revision: changes?.revision ?? review.revision, baseline: changes?.baseline ?? current, values: next });
  };
  const toggle = (name: string, checked: boolean) => {
    if (selectionLocked) return;
    if (!checked) {
      update(chooseCvTechnology(values, name, null));
      return;
    }
    if (!hasDestinations) return;
    if (values.included.length >= maximum) {
      setAtLimit(true);
      return;
    }
    setEditorError(null);
    setEditor({ kind: "destination", name, destinationId: null });
  };
  const startEditing = (name?: string, existing?: CvTechnologyAddition) => {
    setEditorError(null);
    setEditor({
      kind: "evidence",
      fixedName: name,
      name: name ?? "",
      source: existing?.status === "confirmed" ? existing.source : "",
      detail: existing?.status === "confirmed" ? existing.detail : "",
      destinationId: null,
    });
  };
  const confirmEditor = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editor || selectionLocked || (requiresDestination && !validDestination)) return;
    if (editor.kind === "destination") {
      update(chooseCvTechnology(values, editor.name, editor.destinationId));
      setEditor(null);
      return;
    }
    const name = cvTechnologyName.safeParse(editor.name);
    const source = editor.source.trim();
    const detail = editor.detail.trim();
    if (!name.success || !source || !detail || source.length > 160 || detail.length > 600) {
      setEditorError("invalid");
      return;
    }
    if (!editor.fixedName && rows.some((row) => technologyKey(row.name) === technologyKey(name.data))) {
      setEditorError("duplicate");
      return;
    }
    const others = values.additions.filter((item) => item.name !== name.data);
    if ((!editor.fixedName && values.included.length >= maximum) || others.length >= maximum) {
      setEditorError("maximum");
      return;
    }
    update({
      ...(editor.fixedName ? values : chooseCvTechnology(values, name.data, editor.destinationId)),
      additions: [...others, { name: name.data, status: "confirmed", source, detail }],
    });
    setEditor(null);
  };
  const save = async () => {
    if (selectionLocked || saving.current || !changes) return;
    saving.current = true;
    setIsSaving(true);
    setSaveError(null);
    try {
      await onSave({
        revision: changes.revision,
        included_fact_ids: review.included_fact_ids,
        evidence: review.evidence,
        technologies: { ...changes.values, placements: changes.values.placements ?? [] },
      });
      setChanges(null);
    } catch (error) {
      setSaveError(error);
    } finally {
      saving.current = false;
      setIsSaving(false);
    }
  };
  const reload = async () => {
    if (saving.current || !changes) return;
    saving.current = true;
    setIsSaving(true);
    try {
      const latest = await onReload();
      if (!latest) throw new Error("Missing CV review");
      const baseline = initialCvTechnologies({ ...view.receipt, review: latest });
      setChanges({
        revision: latest.revision,
        baseline,
        values: rebaseCvTechnologies(changes.baseline, changes.values, baseline),
      });
      setSaveError(null);
    } catch (error) {
      setSaveError(error);
    } finally {
      saving.current = false;
      setIsSaving(false);
    }
  };

  return (
    <Stack spacing={1.5}>
      {stale && (
        <Alert severity="warning" action={
          <Button color="inherit" disabled={locked} onClick={() => void reload()}>
            {t("technologies.reload")}
          </Button>
        }>{t("technologies.stale")}</Alert>
      )}
      {saveError !== null && !stale && <Alert severity="error">{getHttpErrorMessage(saveError)}</Alert>}
      {atLimit && <Alert severity="info">{t("technologies.maximum")}</Alert>}
      {!hasDestinations && <Typography variant="body2" color="text.secondary">{t("technologies.no_destinations")}</Typography>}
      {rows.length === 0 && <Typography variant="body2" color="text.secondary">{t("technologies.empty")}</Typography>}
      {groups.map((group) => {
        const items = rows.filter((row) => technologyGroup(row) === group);
        if (!items.length) return null;
        return (
          <Stack key={group} component="section" spacing={0.5}>
            <Typography component="h4" variant="subtitle2">{t(`technologies.${group}`)}</Typography>
            {group === "missing" && hasDestinations && (
              <Typography variant="body2" color="text.secondary">{t("technologies.missing_help")}</Typography>
            )}
            {items.map((row) => {
              const addition = values.additions.find(({ name }) => name === row.name);
              const selected = values.included.includes(row.name);
              const placement = values.placements?.find(({ name }) => name === row.name);
              const target = destinations.find(({ value }) => value === placement?.destination_id);
              const label = addition?.status === "confirmed" ? "confirmed"
                : !row.in_profile && (row.kind === "required" || row.kind === "preferred")
                  ? `${row.kind}_missing` : row.kind;
              return (
                <Stack key={row.name} sx={technologyRow}>
                  <FormControlLabel
                    sx={{ minWidth: 0, minHeight: 44, m: 0, flex: "1 1 160px" }}
                    control={<Checkbox size="small" checked={selected}
                      disabled={selectionLocked || (!selected && !hasDestinations)}
                      onChange={(_, checked) => toggle(row.name, checked)} />}
                    label={<Stack sx={{ minWidth: 0, overflowWrap: "anywhere" }}>
                      <Typography variant="body2" sx={{ fontWeight: 650 }}>{row.name}</Typography>
                      <Typography variant="caption" color="text.secondary">{t(`technologies.${label}`)}</Typography>
                      {target && <Typography variant="caption" color="text.secondary">
                        {t("technologies.destination_assigned", { destination: target.label })}
                      </Typography>}
                    </Stack>}
                  />
                  {addition?.status === "confirmed" && (
                    <Button size="small" sx={technologyAction} disabled={selectionLocked}
                      aria-label={`${t("technologies.edit")} · ${row.name}`} onClick={() => startEditing(row.name, addition)}>
                      {t("technologies.edit")}
                    </Button>
                  )}
                </Stack>
              );
            })}
          </Stack>
        );
      })}
      <Stack direction="row" useFlexGap sx={{ gap: 1, flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" }}>
        <Button startIcon={<AddRounded />} disabled={selectionLocked || !hasDestinations} onClick={() => startEditing()} sx={technologyAction}>
          {t("technologies.add")}
        </Button>
        <Typography role="status" variant="caption" color="text.secondary">
          {t("technologies.selected", { count: values.included.length })}
          {changes && <> · {t("technologies.pending")}</>}
        </Typography>
        <Button variant="contained" loading={isSaving} disabled={selectionLocked || !changes}
          onClick={() => void save()} sx={[technologyAction, { width: { xs: "100%", sm: "auto" } }]}>
          {t("technologies.save")}
        </Button>
      </Stack>
      {editor && (
        <BaseModal open size={editor.kind === "destination" ? "xs" : "sm"}
          title={t(editor.kind === "destination" ? "technologies.choose_destination"
            : editor.fixedName ? "technologies.edit" : "technologies.add")}
          subtitle={editor.kind === "destination" ? editor.name : undefined}
          onClose={() => setEditor(null)} actions={<>
            <Button onClick={() => setEditor(null)} variant="outlined" sx={technologyAction}>{t("core:cancel")}</Button>
            <Button form={formId} type="submit" variant="contained"
              disabled={selectionLocked || (requiresDestination && !validDestination)} sx={technologyAction}>
              {t(editor.kind === "destination" ? "technologies.destination_confirm" : "review_confirm")}
            </Button>
          </>}>
          <Stack component="form" id={formId} spacing={2} onSubmit={confirmEditor}>
            {editorError && <Alert severity="error">{t(`technologies.${editorError}`)}</Alert>}
            {editor.kind === "evidence" && <>
              <TextInput label={t("technologies.name")} value={editor.name} required autoFocus={!editor.fixedName}
                disabled={Boolean(editor.fixedName) || selectionLocked}
                onChange={(event) => setEditor({ ...editor, name: event.target.value })} />
              <TextInput label={t("review_source")} value={editor.source} required autoFocus={Boolean(editor.fixedName)} disabled={selectionLocked}
                onChange={(event) => setEditor({ ...editor, source: event.target.value })} />
              <TextInput label={t("technologies.detail")} value={editor.detail} required disabled={selectionLocked} multiline minRows={3}
                onChange={(event) => setEditor({ ...editor, detail: event.target.value })} />
            </>}
            {requiresDestination && <SelectSingleInput id={destinationInputId} label={t("technologies.destination")}
              options={destinations} value={editor.destinationId} clearable={false} required
              disabled={selectionLocked || !hasDestinations}
              onChange={(destinationId) => setEditor({ ...editor, destinationId })} />}
          </Stack>
        </BaseModal>
      )}
    </Stack>
  );
}

function technologyKey(name: string) {
  return name.trim().normalize("NFKC").toLowerCase().replace(/\s+/gu, " ");
}
