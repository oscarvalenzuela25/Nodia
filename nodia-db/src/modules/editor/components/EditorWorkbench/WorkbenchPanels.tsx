import DnsOutlined from "@mui/icons-material/DnsOutlined";
import HistoryOutlined from "@mui/icons-material/HistoryOutlined";
import SearchOutlined from "@mui/icons-material/SearchOutlined";
import SettingsOutlined from "@mui/icons-material/SettingsOutlined";
import WarningAmberOutlined from "@mui/icons-material/WarningAmberOutlined";
import { Alert, Autocomplete, Box, Chip, MenuItem, Stack, TextField, Typography, type AutocompleteProps } from "@mui/material";
import { useMemo, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { EditorialSwitch } from "../../../../components/EditorialBooleanControls";
import EditorialSelectField from "../../../../components/EditorialSelectField";
import EditorialTextField from "../../../../components/EditorialTextField";
import { overlayOption, overlayPaper, overlayScrollbar } from "../../../../components/editorialOverlayStyles";
import { DialogSection } from "../../../../components/WorkspaceDialog";
import type { DiagramDocument } from "../../../library/domain/document";
import type { CanvasEntity, CanvasField } from "../DiagramCanvas";
import EditorDialog from "../EditorDialog";
import { FormColumns } from "../EditorDialog/styles";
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
    <EditorDialog title={t("options")} icon={<SettingsOutlined />} onClose={close} onSubmit={submit}>
      <DialogSection title={t("canvas_interaction")}>
        <FormColumns>
          <EditorialSwitch label={t("snap")} checked={next.snap} onChange={(snap) => setNext({ ...next, snap })} />
          <EditorialSwitch label={t("show_grid")} checked={next.showGrid} onChange={(showGrid) => setNext({ ...next, showGrid })} />
          <EditorialSwitch label={t("multi_select")} checked={next.multiSelect} onChange={(multiSelect) => setNext({ ...next, multiSelect })} />
        </FormColumns>
      </DialogSection>
      <DialogSection>
        <Stack component="fieldset" spacing={0.75} sx={{ border: 0, m: 0, p: 0, minWidth: 0 }}>
          <Typography component="legend" variant="subtitle2" sx={{ p: 0, mb: 0.5, fontWeight: 700 }}>
            {t("visible_details")}
          </Typography>
          <FormColumns>
            {visibleDetails.map(([key, label]) => (
              <EditorialSwitch key={key} label={t(label)} checked={next[key]} onChange={(checked) => setNext({ ...next, [key]: checked })} />
            ))}
          </FormColumns>
        </Stack>
        <FormColumns>
          <EditorialSelectField label={t("connector_style")} value={next.connector}
            onChange={(event) => setNext({ ...next, connector: event.target.value === "orthogonal" ? "orthogonal" : "curved" })}>
            <MenuItem value="curved">{t("curved")}</MenuItem>
            <MenuItem value="orthogonal">{t("orthogonal")}</MenuItem>
          </EditorialSelectField>
          <TextField label={t("table_width")} type="number" value={next.tableWidth}
            onChange={(event) => setNext({ ...next, tableWidth: Number(event.target.value) })}
            slotProps={{ htmlInput: { min: 160, max: 640 } }} helperText={t("table_width_hint")} />
        </FormColumns>
      </DialogSection>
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
    <EditorDialog title={t("engine_change")} icon={<DnsOutlined />} onClose={close} error={error} onSubmit={(event) => {
      event.preventDefault();
      if (engine === document.database || onChange(engine)) close();
    }}>
      <DialogSection>
        <EditorialSelectField label={t("library:engine")} value={engine} onChange={(event) => setEngine(event.target.value)}>
          {[...new Set([document.database, ...dialectIds.filter((id) => id !== "oraclesql")])].map((value) => <MenuItem key={value} value={value}>
            {t(`library:dialects.${value}`, { defaultValue: value })}
          </MenuItem>)}
        </EditorialSelectField>
      </DialogSection>
      {profile && (
        <DialogSection>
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
        </DialogSection>
      )}
    </EditorDialog>
  );
}

type SearchTarget = CanvasEntity | CanvasField;
type SearchOption = { label: string; term: string; target: SearchTarget };

function searchOption(label: string, target: SearchTarget): SearchOption {
  return { label, term: label.toLowerCase(), target };
}

const searchSlots: AutocompleteProps<SearchOption, false, false, false>["slotProps"] = {
  popper: {
    placement: "bottom-start",
    modifiers: [
      { name: "offset", options: { offset: [0, 4] } },
      { name: "flip", options: { padding: 16 } },
      { name: "preventOverflow", options: { padding: 16 } },
    ],
    sx: (theme) => ({
      "& .MuiAutocomplete-paper": overlayPaper(theme),
      "& .MuiAutocomplete-listbox": {
        ...overlayScrollbar(theme),
        maxBlockSize: "min(17rem, 36dvh)",
        padding: theme.spacing(0.5),
        "& .MuiAutocomplete-option": {
          ...overlayOption(theme),
          minInlineSize: 0,
          display: "block",
          "&.Mui-focused": { backgroundColor: theme.palette.action.hover },
        },
      },
      "& .MuiAutocomplete-noOptions": { padding: theme.spacing(1, 1.5) },
    }),
  },
};

export function SearchPanel({ document, close, focus }: {
  document: DiagramDocument; close: () => void; focus: (target: SearchTarget) => void;
}) {
  const { t } = useTranslation("editor");
  const input = useRef<HTMLInputElement>(null);
  const { tables, notes, areas, views, relationships } = document.content;
  const targets = useMemo(() => {
    const visibleTables = tables.filter(({ hidden }) => hidden !== true);
    const named = [
      ...visibleTables.map(({ id, name }) => searchOption(name, { kind: "table", id })),
      ...notes.map(({ id, title }) => searchOption(title, { kind: "note", id })),
      ...areas.map(({ id, name }) => searchOption(name, { kind: "area", id })),
      ...views.map(({ id, name }) => searchOption(name, { kind: "view", id })),
      ...relationships.map(({ id, name }) => searchOption(name, { kind: "relationship", id })),
    ];
    return [...named, ...visibleTables.flatMap((table) => table.fields.map((field) =>
      searchOption(table.name + "." + field.name, { tableId: table.id, fieldId: field.id }),
    ))];
  }, [tables, notes, areas, views, relationships]);
  return (
    <EditorDialog title={t("search")} icon={<SearchOutlined />} onClose={close} initialFocusRef={input}>
      <Autocomplete options={targets} getOptionLabel={({ label }) => label}
        getOptionKey={({ target }) => "kind" in target ? target.kind + ":" + entityKey(target.id)
          : JSON.stringify([target.tableId, target.fieldId])}
        slotProps={searchSlots}
        filterOptions={(options, state) => {
          const query = state.inputValue.trim().toLowerCase();
          if (!query) return options.slice(0, 30);
          const matches: SearchOption[] = [];
          for (const option of options) {
            if (option.term.includes(query)) matches.push(option);
            if (matches.length === 30) break;
          }
          return matches;
        }}
        noOptionsText={t("no_results")} openOnFocus autoHighlight
        onChange={(_, result) => { if (result) { close(); focus(result.target); } }}
        renderInput={(params) => <EditorialTextField {...params} label={t("search_entities")} inputRef={input} autoFocus />} />
    </EditorDialog>
  );
}

export function TimelinePanel({ history, close }: { history: EditorHistory; close: () => void }) {
  const { t, i18n } = useTranslation("editor");
  const formatter = new Intl.DateTimeFormat(i18n.resolvedLanguage, { timeStyle: "medium" });
  return (
    <EditorDialog title={t("timeline")} icon={<HistoryOutlined />} onClose={close}>
      {history.entries.length ? (
        <Stack component="ol" spacing={1} sx={{ m: 0, pl: 3 }}>
          {history.entries.map(({ label, time }, index) => (
            <Box component="li" key={index} sx={{ color: index < history.position ? "text.primary" : "text.secondary", pl: 0.5 }}>
              <DialogSection sx={{ gridTemplateColumns: "1fr auto", alignItems: "center" }}>
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="body2" sx={{ fontWeight: 650 }}>{t(`history.${label}`, { defaultValue: t("history.change") })}</Typography>
                  <Typography variant="caption" component="time" dateTime={time}>{formatter.format(new Date(time))}</Typography>
                </Box>
                {index >= history.position && <Chip size="small" label={t("undone")} />}
              </DialogSection>
            </Box>
          ))}
        </Stack>
      ) : (
        <DialogSection>
          <Typography variant="body2" color="text.secondary">{t("timeline_empty")}</Typography>
        </DialogSection>
      )}
    </EditorDialog>
  );
}

export function IssuesPanel({ issues, strictMode, close }: {
  issues: readonly EditorDiagnostic[]; strictMode: boolean; close: () => void;
}) {
  const { t } = useTranslation("editor");
  return (
    <EditorDialog title={t("issues")} icon={<WarningAmberOutlined />} onClose={close}>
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
