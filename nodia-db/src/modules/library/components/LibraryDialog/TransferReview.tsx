import FactCheckOutlined from "@mui/icons-material/FactCheckOutlined";
import RestoreOutlined from "@mui/icons-material/RestoreOutlined";
import { Button, Chip, MenuItem, Stack, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import EditorialSelectField from "../../../../components/EditorialSelectField";
import EditorialAlert from "../../../../components/EditorialAlert";
import { WorkspaceDialog } from "../../../../components/WorkspaceDialog";
import type { ConflictChoice, TransferPreview } from "../../application/transfer";
import type { RestoreReceipt, StorageErrorCode } from "../../domain/storage";
import { RecordBody, RecordItem, RecordList, RecordTitle, TransferVersions } from "./styles";

interface TransferReviewProps {
  preview: TransferPreview;
  choices: ReadonlyMap<string, ConflictChoice>;
  receipt: RestoreReceipt | null;
  replayed: boolean;
  busy: boolean;
  error: StorageErrorCode | null;
  onChoice: (path: string, choice: ConflictChoice) => void;
  onApply: () => void;
  onRefresh: () => void;
  onBack: () => void;
}

const outcomes = ["imported", "replaced", "copied", "unchanged", "skipped", "invalid"] as const;

export default function TransferReview({
  preview, choices, receipt, replayed, busy, error, onChoice, onApply, onRefresh, onBack,
}: TransferReviewProps) {
  const { t, i18n } = useTranslation("library");
  const listFormat = new Intl.ListFormat(i18n.resolvedLanguage, { style: "short" });
  const actionable = preview.entries.some(({ status }) => status !== "invalid" && status !== "duplicate");
  const totals = new Map<(typeof outcomes)[number], number>();
  for (const { outcome } of receipt?.entries ?? []) {
    totals.set(outcome, (totals.get(outcome) ?? 0) + 1);
  }

  return (
    <WorkspaceDialog open title={t(receipt ? "restore_report" : "review_title")}
      icon={receipt ? <FactCheckOutlined /> : <RestoreOutlined />} onClose={onBack} busy={busy} width="large"
      description={t(receipt ? "restore_completed" : "review_description")}
      actions={
        <>
          <Button onClick={onBack} disabled={busy}>{t("back_to_library")}</Button>
          {error === "conflict" && !receipt && <Button onClick={onRefresh} disabled={busy}>{t("refresh_preview")}</Button>}
          {!receipt && <Button onClick={onApply} variant="contained" disabled={!actionable} loading={busy}>{t("apply_restore")}</Button>}
        </>
      }>
      <Stack spacing={2}>
        {error && <EditorialAlert severity="error">{t(`errors.${error}`)}</EditorialAlert>}
        {replayed && <EditorialAlert severity="info" role="status">{t("restore_replayed")}</EditorialAlert>}
        {receipt ? (
          <>
            <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: "wrap" }} role="status">
              {outcomes.map((outcome) => {
                const count = totals.get(outcome) ?? 0;
                return count > 0 && <Chip key={outcome} label={t(`outcome.${outcome}_count`, { count })} />;
              })}
            </Stack>
            <RecordList aria-label={t("restore_report")}>
              {receipt.entries.map(({ path, outcome }) => (
                <RecordItem key={path}>
                  <RecordBody>
                    <RecordTitle><bdi>{path}</bdi></RecordTitle>
                    <Typography variant="body2" color="text.secondary">{t(`outcome.${outcome}`)}</Typography>
                  </RecordBody>
                </RecordItem>
              ))}
            </RecordList>
          </>
        ) : (
          <RecordList aria-label={t("review_title")}>
            {preview.entries.map((entry) => (
              <RecordItem key={entry.path}>
                <RecordBody>
                  <Stack spacing={0.5} sx={{ minWidth: 0 }}>
                    <RecordTitle><bdi>{entry.path}</bdi></RecordTitle>
                    <Chip size="small" variant="outlined" label={t(`preview.${entry.status}`)}
                      color={entry.status === "invalid" ? "error" : entry.status === "conflict" ? "warning" : "default"}
                      sx={{ alignSelf: "flex-start", maxWidth: "100%" }} />
                    {entry.status === "invalid" && entry.detail && (
                      <Typography variant="caption"><bdi>{["duplicate_identity", "invalid_document", "unsupported_entry"].includes(entry.detail) ? t(entry.detail) : entry.detail}</bdi></Typography>
                    )}
                    {entry.status === "conflict" && (
                      <TransferVersions>
                        <div>
                          <dt>{t("version_saved")}</dt>
                          <dd><bdi>{entry.current.document.name}</bdi> · {t("tables", { count: entry.current.document.content.tables.length })}</dd>
                        </div>
                        <div>
                          <dt>{t("version_incoming")}</dt>
                          <dd><bdi>{entry.document.name}</bdi> · {t("tables", { count: entry.document.content.tables.length })}</dd>
                        </div>
                        <div>
                          <dt>{t("version_changes")}</dt>
                          <dd>{listFormat.format(entry.differences.map((item) => t(`difference.${item}`)))}</dd>
                        </div>
                      </TransferVersions>
                    )}
                  </Stack>
                  {entry.status === "conflict" && (
                    <EditorialSelectField
                      size="small" label={t("decision")} disabled={busy}
                      value={choices.get(entry.path) ?? "skip"}
                      onChange={(event) => onChoice(entry.path, event.target.value as ConflictChoice)}
                      sx={{ inlineSize: "100%", "@container (min-width: 24rem)": { minInlineSize: "11rem" } }}
                    >
                      <MenuItem value="skip">{t("decision_skip")}</MenuItem>
                      <MenuItem value="copy">{t("decision_copy")}</MenuItem>
                      <MenuItem value="replace">{t("decision_replace")}</MenuItem>
                    </EditorialSelectField>
                  )}
                </RecordBody>
              </RecordItem>
            ))}
          </RecordList>
        )}
      </Stack>
    </WorkspaceDialog>
  );
}
