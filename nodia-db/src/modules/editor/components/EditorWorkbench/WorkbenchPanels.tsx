import { Alert, Autocomplete, Box, Button, FormControlLabel, MenuItem, Stack, Switch, TextField, Typography } from "@mui/material";
import { useMemo, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import type { DiagramDocument } from "../../../library/domain/document";
import type { CanvasEntity, CanvasField } from "../DiagramCanvas";
import EditorDialog from "../EditorDialog";
import { dialectIds, planDialectChange, type EditorDiagnostic } from "../../domain/dialects";
import type { EditorHistory } from "../../application/history";
import { typesFor, type TypeCatalog } from "../../application/customTypes";
import { entityKey } from "../../application/entityKeys";

import type { ViewOptions } from "../../application/viewOptions";

const visibleDetails = [
  ["showComments", "show_comments"], ["showDataTypes", "show_data_types"], ["showCardinality", "show_cardinality"],
  ["showRelationshipLabels", "show_relationship_labels"], ["showDebugCoordinates", "show_debug_coordinates"],
  ["showFieldSummary", "show_field_summary"], ["strictMode", "strict_mode"],
] as const;

export function OptionsPanel({ value, onChange, close }: {
  value: ViewOptions; onChange: (value: ViewOptions) => void; close: () => void;
}) {
  const { t } = useTranslation("editor");
  const [next, setNext] = useState(value);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onChange(next);
    close();
  };
  return (
    <EditorDialog title={t("options")} onClose={close} onSubmit={submit}>
      <FormControlLabel label={t("snap")} control={<Switch checked={next.snap} onChange={(_, snap) => setNext({ ...next, snap })} />} />
      <FormControlLabel label={t("show_grid")} control={<Switch checked={next.showGrid} onChange={(_, showGrid) => setNext({ ...next, showGrid })} />} />
      <FormControlLabel label={t("multi_select")} control={<Switch checked={next.multiSelect} onChange={(_, multiSelect) => setNext({ ...next, multiSelect })} />} />
      <Stack component="fieldset" spacing={0.5} sx={{ border: 0, m: 0, px: 0, minWidth: 0 }}>
        <Typography component="legend" variant="subtitle2" sx={{ mb: 0.5 }}>{t("visible_details")}</Typography>
        {visibleDetails.map(([key, label]) => (
          <FormControlLabel key={key} label={t(label)} sx={{ minHeight: 44, mx: 0 }}
            control={<Switch checked={next[key]} onChange={(_, checked) => setNext({ ...next, [key]: checked })} />} />
        ))}
      </Stack>
      <TextField select label={t("connector_style")} value={next.connector}
        onChange={(event) => setNext({ ...next, connector: event.target.value === "orthogonal" ? "orthogonal" : "curved" })}>
        <MenuItem value="curved">{t("curved")}</MenuItem>
        <MenuItem value="orthogonal">{t("orthogonal")}</MenuItem>
      </TextField>
      <TextField label={t("table_width")} type="number" value={next.tableWidth}
        onChange={(event) => setNext({ ...next, tableWidth: Number(event.target.value) })}
        slotProps={{ htmlInput: { min: 160, max: 640 } }} helperText={t("table_width_hint")} />
    </EditorDialog>
  );
}

export function EnginePanel({ document, catalog, close, onChange, error }: {
  document: DiagramDocument; catalog: TypeCatalog; close: () => void; error?: string; onChange: (value: string) => boolean;
}) {
  const { t } = useTranslation(["editor", "library"]);
  const [engine, setEngine] = useState(document.database);
  const profile = engine !== document.database ? planDialectChange(document, engine, { customTypes: typesFor(catalog, engine).map(({ type }) => type) }) : null;
  return (
    <EditorDialog title={t("engine_change")} onClose={close} error={error} onSubmit={(event) => {
      event.preventDefault();
      if (engine === document.database || onChange(engine)) close();
    }}>
      <TextField select label={t("library:engine")} value={engine} onChange={(event) => setEngine(event.target.value)}>
        {[...new Set([document.database, ...dialectIds.filter((id) => id !== "oraclesql")])].map((value) => <MenuItem key={value} value={value}>
          {t(`library:dialects.${value}`, { defaultValue: value })}
        </MenuItem>)}
      </TextField>
      {profile && (
        <>
          <Alert severity={profile.changes.length || profile.limitations.length ? "warning" : "info"}>{t("engine_review")}</Alert>
          {profile.changes.map(({ tableId, fieldId, from, to }) => {
            const table = document.content.tables.find(({ id }) => id === tableId);
            const field = table?.fields.find(({ id }) => id === fieldId);
            return <Typography key={JSON.stringify([tableId, fieldId])} variant="body2" sx={{ overflowWrap: "anywhere" }}>
              {t("engine_conversion", { name: [table?.name, field?.name].filter(Boolean).join("."), from, to })}
            </Typography>;
          })}
          {profile.limitations.map((issue, index) => <Typography key={index} variant="body2" color="warning.main">
            {t(`diagnostics.${issue.code}`, { name: issue.name ?? "", defaultValue: t("diagnostic_general") })}
          </Typography>)}
        </>
      )}
    </EditorDialog>
  );
}

type SearchTarget = CanvasEntity | CanvasField;

export function SearchPanel({ document, close, focus }: {
  document: DiagramDocument; close: () => void; focus: (target: SearchTarget) => void;
}) {
  const { t } = useTranslation("editor");
  const { tables, notes, areas, views, relationships } = document.content;
  const targets = useMemo(() => {
    const visibleTables = tables.filter(({ hidden }) => hidden !== true);
    const named = [
      ...visibleTables.map(({ id, name }) => ({ label: name, target: { kind: "table" as const, id } })),
      ...notes.map(({ id, title }) => ({ label: title, target: { kind: "note" as const, id } })),
      ...areas.map(({ id, name }) => ({ label: name, target: { kind: "area" as const, id } })),
      ...views.map(({ id, name }) => ({ label: name, target: { kind: "view" as const, id } })),
      ...relationships.map(({ id, name }) => ({ label: name, target: { kind: "relationship" as const, id } })),
    ];
    return [...named, ...visibleTables.flatMap((table) => table.fields.map((field) => ({
      label: table.name + "." + field.name, target: { tableId: table.id, fieldId: field.id },
    })))];
  }, [tables, notes, areas, views, relationships]);
  return (
    <EditorDialog title={t("search")} onClose={close}>
      <Autocomplete options={targets} getOptionLabel={({ label }) => label}
        getOptionKey={({ target }) => "kind" in target ? target.kind + ":" + entityKey(target.id)
          : JSON.stringify([target.tableId, target.fieldId])}
        filterOptions={(options, state) => {
          const query = state.inputValue.trim().toLowerCase();
          return options.filter(({ label }) => label.toLowerCase().includes(query)).slice(0, 30);
        }}
        noOptionsText={t("no_results")} openOnFocus autoHighlight disablePortal
        onChange={(_, result) => { if (result) { close(); focus(result.target); } }}
        renderInput={(params) => <TextField {...params} label={t("search_entities")} autoFocus />} />
    </EditorDialog>
  );
}

export function TimelinePanel({ history, close }: { history: EditorHistory; close: () => void }) {
  const { t, i18n } = useTranslation("editor");
  const formatter = new Intl.DateTimeFormat(i18n.resolvedLanguage, { timeStyle: "medium" });
  return (
    <EditorDialog title={t("timeline")} onClose={close}>
      {history.entries.length ? (
        <Stack component="ol" spacing={1} sx={{ m: 0, pl: 3 }}>
          {history.entries.map(({ label, time }, index) => (
            <Box component="li" key={index} sx={{ color: index < history.position ? "text.primary" : "text.secondary" }}>
              <Typography>{t(`history.${label}`, { defaultValue: t("history.change") })}</Typography>
              <Typography variant="caption" component="time" dateTime={time}>{formatter.format(new Date(time))}</Typography>
              {index >= history.position && <Typography variant="caption"> · {t("undone")}</Typography>}
            </Box>
          ))}
        </Stack>
      ) : <Typography color="text.secondary">{t("timeline_empty")}</Typography>}
    </EditorDialog>
  );
}

export function IssuesPanel({ issues, strictMode, close }: {
  issues: readonly EditorDiagnostic[]; strictMode: boolean; close: () => void;
}) {
  const { t } = useTranslation("editor");
  return (
    <EditorDialog title={t("issues")} onClose={close}>
      {strictMode ? <Alert severity="info">{t("strict_mode_description")}</Alert> : issues.length ? (
        <Stack component="ul" spacing={1} sx={{ m: 0, pl: 3 }}>
          {issues.map((issue, index) => <Box component="li" key={index}>
            {t(`diagnostics.${issue.code}`, { name: issue.name ?? "", defaultValue: t("diagnostic_general") })}
          </Box>)}
        </Stack>
      ) : <Alert severity="success">{t("issues_empty")}</Alert>}
    </EditorDialog>
  );
}

export function TourPanel({ initialStep, close }: { initialStep: number; close: () => void }) {
  const { t } = useTranslation("editor");
  const total = 3;
  const [step, setStep] = useState(Math.min(total, Math.max(1, initialStep)));
  return (
    <EditorDialog title={t("tour")} onClose={close} submitLabel={t(step < total ? "next" : "done")} onSubmit={(event) => {
      event.preventDefault();
      if (step < total) setStep(step + 1);
      else close();
    }}>
      <Typography variant="overline">{t("tour_step", { step, total })}</Typography>
      <Typography component="h3" variant="h6">{t(`tour_steps.${step}.title`)}</Typography>
      <Typography>{t(`tour_steps.${step}.content`)}</Typography>
      {step > 1 && <Button onClick={() => setStep(step - 1)} sx={{ minHeight: 44, alignSelf: "flex-start" }}>{t("previous")}</Button>}
    </EditorDialog>
  );
}
