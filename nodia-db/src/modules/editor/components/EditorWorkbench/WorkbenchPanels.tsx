import DnsOutlined from "@mui/icons-material/DnsOutlined";
import HistoryOutlined from "@mui/icons-material/HistoryOutlined";
import SearchOutlined from "@mui/icons-material/SearchOutlined";
import SettingsOutlined from "@mui/icons-material/SettingsOutlined";
import WarningAmberOutlined from "@mui/icons-material/WarningAmberOutlined";
import { Alert, Autocomplete, MenuItem, Typography, type AutocompleteProps } from "@mui/material";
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
import { PanelLedger } from "./styles";

const visibleDetails = [
  ["showComments", "show_comments"], ["showDataTypes", "show_data_types"], ["showCardinality", "show_cardinality"],
  ["showRelationshipLabels", "show_relationship_labels"], ["showDebugCoordinates", "show_debug_coordinates"],
  ["showFieldSummary", "show_field_summary"], ["strictMode", "strict_mode"],
] as const;

export function OptionsPanel({ value, onChange, error, close }: {
  value: ViewOptions; onChange: (value: ViewOptions) => boolean; error?: string; close: () => void;
}) {
  const { t } = useTranslation("editor");
  const [next, setNext] = useState(value);
  const [width, setWidth] = useState(String(value.tableWidth));
  const [invalidWidth, setInvalidWidth] = useState(false);
  const widthInput = useRef<HTMLInputElement>(null);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const tableWidth = Number(width);
    if (!width.trim() || !Number.isFinite(tableWidth) || tableWidth < 160 || tableWidth > 640) {
      setInvalidWidth(true);
      widthInput.current?.focus();
      return;
    }
    if (onChange({ ...next, tableWidth })) close();
  };
  return (
    <EditorDialog title={t("options")} icon={<SettingsOutlined />} onClose={close} onSubmit={submit} error={error}>
      <DialogSection title={t("canvas_interaction")}>
        <FormColumns>
          <EditorialSwitch label={t("snap")} checked={next.snap} onChange={(snap) => setNext({ ...next, snap })} />
          <EditorialSwitch label={t("show_grid")} checked={next.showGrid} onChange={(showGrid) => setNext({ ...next, showGrid })} />
          <EditorialSwitch label={t("multi_select")} checked={next.multiSelect} onChange={(multiSelect) => setNext({ ...next, multiSelect })} />
        </FormColumns>
      </DialogSection>
      <DialogSection title={t("visible_details")}>
        <FormColumns>
          {visibleDetails.map(([key, label]) => (
            <EditorialSwitch key={key} label={t(label)} checked={next[key]} onChange={(checked) => setNext({ ...next, [key]: checked })} />
          ))}
        </FormColumns>
      </DialogSection>
      <DialogSection>
        <FormColumns>
          <EditorialSelectField label={t("connector_style")} value={next.connector}
            onChange={(event) => setNext({ ...next, connector: event.target.value === "orthogonal" ? "orthogonal" : "curved" })}>
            <MenuItem value="curved">{t("curved")}</MenuItem>
            <MenuItem value="orthogonal">{t("orthogonal")}</MenuItem>
          </EditorialSelectField>
          <EditorialTextField label={t("table_width")} type="number" value={width} error={invalidWidth} required inputRef={widthInput}
            onChange={(event) => { setWidth(event.target.value); setInvalidWidth(false); }}
            slotProps={{
              htmlInput: { min: 160, max: 640, step: "any", inputMode: "decimal" },
              formHelperText: { role: invalidWidth ? "alert" : undefined },
            }}
            helperText={t(invalidWidth ? "table_width_error" : "table_width_hint")} />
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
  const profile = useMemo(() => engine !== document.database
    ? planDialectChange(document, engine, { customTypes: typesFor(catalog, engine).map(({ type }) => type) })
    : null, [catalog, document, engine]);
  const names = useMemo(() => new Map(document.content.tables.map((table) => [
    table.id, { name: table.name, fields: new Map(table.fields.map(({ id, name }) => [id, name])) },
  ])), [document.content.tables]);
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
          {profile.changes.length > 0 && (
            <PanelLedger>
              {profile.changes.map(({ tableId, fieldId, from, to }) => {
                const table = names.get(tableId);
                const name = [table?.name, table?.fields.get(fieldId)].filter(Boolean).join(".");
                return <li key={JSON.stringify([tableId, fieldId])}>{t("engine_conversion", { name, from, to })}</li>;
              })}
            </PanelLedger>
          )}
          {profile.limitations.length > 0 && (
            <PanelLedger>
              {profile.limitations.map((issue, index) => <li key={index}>
                {t(`diagnostics.${issue.code}`, { name: issue.name ?? "", defaultValue: t("diagnostic_general") })}
              </li>)}
            </PanelLedger>
          )}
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
    const visibleIds = new Set(visibleTables.map(({ id }) => id));
    const named = [
      ...visibleTables.map(({ id, name }) => searchOption(name, { kind: "table", id })),
      ...notes.map(({ id, title }) => searchOption(title, { kind: "note", id })),
      ...areas.map(({ id, name }) => searchOption(name, { kind: "area", id })),
      ...views.filter(({ hidden }) => hidden !== true).map(({ id, name }) => searchOption(name, { kind: "view", id })),
      ...relationships.filter(({ hidden, startTableId, endTableId }) =>
        hidden !== true && visibleIds.has(startTableId) && visibleIds.has(endTableId),
      ).map(({ id, name }) => searchOption(name, { kind: "relationship", id })),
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
        <PanelLedger as="ol">
          {history.entries.map(({ label, time }, index) => (
            <li key={index} data-state={index >= history.position ? "undone" : undefined}>
              <span data-entry-title>{t(`history.${label}`, { defaultValue: t("history.change") })}</span>
              {index >= history.position && <span>{t("undone")}</span>}
              <time dateTime={time}>{formatter.format(new Date(time))}</time>
            </li>
          ))}
        </PanelLedger>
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
        <PanelLedger>
          {issues.map((issue, index) => <li key={index}>
            {t(`diagnostics.${issue.code}`, { name: issue.name ?? "", defaultValue: t("diagnostic_general") })}
          </li>)}
        </PanelLedger>
      ) : <Alert severity="success">{t("issues_empty")}</Alert>}
    </EditorDialog>
  );
}
