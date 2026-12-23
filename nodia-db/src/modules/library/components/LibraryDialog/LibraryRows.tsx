import { EditorialMenu } from "../../../../components/EditorialOverlay";
import StorageOutlined from "@mui/icons-material/StorageOutlined";
import DeleteOutlined from "@mui/icons-material/DeleteOutlined";
import DownloadOutlined from "@mui/icons-material/DownloadOutlined";
import EditOutlined from "@mui/icons-material/EditOutlined";
import FileCopyOutlined from "@mui/icons-material/FileCopyOutlined";
import MoreHoriz from "@mui/icons-material/MoreHoriz";
import CheckCircleOutlined from "@mui/icons-material/CheckCircleOutlined";
import { Chip, ListItemIcon, MenuItem, Stack, Typography } from "@mui/material";
import { useId, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import ActionTooltip from "../../../../components/ActionTooltip";
import { pathForDocument, type DocumentLocation } from "../../application/documents";
import type { DocumentSummary } from "../../domain/storage";
import { RecordActions, RecordItem, RecordList, RecordOpen, RecordTitle } from "./styles";

export type LibraryRow = {
  location: DocumentLocation;
  summary: DocumentSummary;
};

export type RowAction = "rename" | "duplicate" | "download" | "remove";

interface LibraryRowsProps {
  rows: LibraryRow[];
  currentPath: string;
  busy: boolean;
  onOpen: (location: DocumentLocation) => void;
  onAction: (action: RowAction, row: LibraryRow, anchor: HTMLElement) => void;
}

const actions = [
  { key: "rename", Icon: EditOutlined },
  { key: "duplicate", Icon: FileCopyOutlined },
  { key: "download", Icon: DownloadOutlined },
  { key: "remove", Icon: DeleteOutlined },
] as const;

export default function LibraryRows({ rows, currentPath, busy, onOpen, onAction }: LibraryRowsProps) {
  const { t, i18n } = useTranslation("library");
  const [menu, setMenu] = useState<{ anchor: HTMLElement; row: LibraryRow } | null>(null);
  const menuId = useId();
  const locale = i18n.resolvedLanguage;
  const formatter = useMemo(() => new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }), [locale]);

  return (
    <>
      <RecordList aria-label={t("library_title")}>
        {rows.map((row) => {
          const { location, summary } = row;
          const pathname = pathForDocument(location);
          const selected = pathname === currentPath;
          const date = summary.lastModified ? new Date(summary.lastModified) : null;
          const actionsLabel = t("actions_named", { name: summary.name });
          return (
            <RecordItem key={pathname} data-library-record="" data-current={selected ? "" : undefined}>
              <RecordOpen disabled={busy} onClick={() => onOpen(location)}
                aria-label={t("open_named", { name: summary.name })} aria-current={selected ? "page" : undefined}>
                <span className="record-icon"><StorageOutlined fontSize="small" aria-hidden /></span>
                <Stack component="span" spacing={0.25} sx={{ minWidth: 0, overflowWrap: "anywhere" }}>
                  <Stack component="span" direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap", alignItems: "center" }}>
                    <RecordTitle><bdi>{summary.name}</bdi></RecordTitle>
                    {selected && <Chip component="span" size="small" variant="outlined" icon={<CheckCircleOutlined aria-hidden />} label={t("active")} />}
                  </Stack>
                  {location.source === "folder" && (
                    <Typography variant="caption" color="text.secondary"><bdi>{location.filename}</bdi></Typography>
                  )}
                  <Stack component="span" direction="row" useFlexGap sx={{ flexWrap: "wrap", columnGap: 1 }}>
                    <Typography variant="caption" color="text.secondary">
                      {summary.kind === "template" ? t("template") : t(`dialects.${summary.database}`, { defaultValue: summary.database })}
                      {typeof summary.tableCount === "number" && <> · {t("tables", { count: summary.tableCount })}</>}
                    </Typography>
                    {date && Number.isFinite(date.getTime()) && (
                      <Typography component="time" variant="caption" color="text.secondary" dateTime={date.toISOString()}>
                        {formatter.format(date)}
                      </Typography>
                    )}
                  </Stack>
                </Stack>
              </RecordOpen>
              <ActionTooltip title={t("actions")}>
                <RecordActions
                  type="button" disabled={busy} aria-label={actionsLabel}
                  aria-haspopup="menu" aria-expanded={menu?.row === row} aria-controls={menu?.row === row ? menuId : undefined}
                  onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    setMenu({ anchor: event.currentTarget, row });
                  }}
                >
                  <MoreHoriz aria-hidden />
                </RecordActions>
              </ActionTooltip>
            </RecordItem>
          );
        })}
      </RecordList>
      <EditorialMenu
        open={Boolean(menu)} anchorEl={menu?.anchor} onClose={() => setMenu(null)}
        slotProps={{ list: { id: menuId, "aria-label": t("actions") } }}
      >
        {actions.map(({ key, Icon }) => (
          <MenuItem key={key} divider={key === "download"} data-destructive={key === "remove" ? "" : undefined} onClick={() => {
            if (!menu) return;
            const { row, anchor } = menu;
            setMenu(null);
            onAction(key, row, anchor);
          }}>
            <ListItemIcon><Icon fontSize="small" aria-hidden /></ListItemIcon>
            {t(key)}
          </MenuItem>
        ))}
      </EditorialMenu>
    </>
  );
}
