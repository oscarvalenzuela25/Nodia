import DeleteOutlined from "@mui/icons-material/DeleteOutlined";
import DownloadOutlined from "@mui/icons-material/DownloadOutlined";
import EditOutlined from "@mui/icons-material/EditOutlined";
import FileCopyOutlined from "@mui/icons-material/FileCopyOutlined";
import MoreHoriz from "@mui/icons-material/MoreHoriz";
import { Button, Chip, IconButton, ListItemIcon, Menu, MenuItem, Stack, Typography } from "@mui/material";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { pathForDocument, type DocumentLocation } from "../../application/documents";
import type { DocumentSummary } from "../../domain/storage";
import { RecordActions, RecordBody, RecordItem, RecordList } from "./styles";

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
  onAction: (action: RowAction, row: LibraryRow) => void;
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
  const formatter = new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: "medium", timeStyle: "short" });

  return (
    <>
      <RecordList aria-label={t("library_title")}>
        {rows.map((row) => {
          const { location, summary } = row;
          const pathname = pathForDocument(location);
          const selected = pathname === currentPath;
          const date = summary.lastModified ? new Date(summary.lastModified) : null;
          return (
            <RecordItem key={pathname}>
              <RecordBody>
                <Stack spacing={0.5} sx={{ minWidth: 0 }}>
                  <Typography sx={{ fontWeight: 700 }}><bdi>{summary.name}</bdi></Typography>
                  <Typography variant="body2" color="text.secondary">
                    {summary.kind === "template" ? t("template") : t(`dialects.${summary.database}`, { defaultValue: summary.database })}
                    {date && Number.isFinite(date.getTime()) && (
                      <> · <time dateTime={date.toISOString()}>{formatter.format(date)}</time></>
                    )}
                  </Typography>
                  {location.source === "folder" && (
                    <Typography variant="caption" color="text.secondary"><bdi>{location.filename}</bdi></Typography>
                  )}
                </Stack>
                <RecordActions>
                  {selected && <Chip size="small" label={t("active")} />}
                  <Button variant="text" disabled={busy} onClick={() => onOpen(location)} aria-label={t("open_named", { name: summary.name })}>
                    {t("open")}
                  </Button>
                  <IconButton
                    disabled={busy} aria-label={t("actions_named", { name: summary.name })}
                    aria-haspopup="menu" aria-expanded={menu?.row === row} aria-controls={menu?.row === row ? menuId : undefined}
                    onClick={(event) => setMenu({ anchor: event.currentTarget, row })}
                  >
                    <MoreHoriz aria-hidden />
                  </IconButton>
                </RecordActions>
              </RecordBody>
            </RecordItem>
          );
        })}
      </RecordList>
      <Menu
        open={Boolean(menu)} anchorEl={menu?.anchor} onClose={() => setMenu(null)}
        slotProps={{ list: { id: menuId, "aria-label": t("actions") } }}
      >
        {actions.map(({ key, Icon }) => (
          <MenuItem key={key} sx={{ minHeight: 44 }} onClick={() => {
            if (!menu) return;
            const row = menu.row;
            setMenu(null);
            onAction(key, row);
          }}>
            <ListItemIcon><Icon fontSize="small" aria-hidden /></ListItemIcon>
            {t(key)}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}
