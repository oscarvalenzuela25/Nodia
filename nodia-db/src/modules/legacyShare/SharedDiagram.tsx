import UploadFileOutlined from "@mui/icons-material/UploadFileOutlined";
import { Alert, Button, Stack, Typography } from "@mui/material";
import { Skeleton } from "boneyard-js/react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { sileo } from "sileo";
import { diagramNotice } from "../library/application/feedback";
import type { DiagramDocument } from "../library/domain/document";
import { readLegacyShare, type ShareResult } from "./reader";

// DB-05 found no HTTPS broker qualified for the new origin. Never take it from the URL.
const brokerOrigin: string | null = null;

interface Props {
  search: string;
  onCopy(document: DiagramDocument): void;
  onImport(): void;
}

export default function SharedDiagram({ search, onCopy, onImport }: Props) {
  const { t, i18n } = useTranslation(["workspace", "library"]);
  const [result, setResult] = useState<ShareResult>();
  const [attempt, setAttempt] = useState(0);
  const back = new URLSearchParams(search);
  back.delete("shareId");

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => readLegacyShare(search, brokerOrigin, controller.signal))
      .catch((): ShareResult => ({ ok: false, problem: "unavailable" }))
      .then((value) => {
        if (controller.signal.aborted) return;
        setResult(value);
        if (!value.ok && brokerOrigin) sileo.error(diagramNotice(i18n.t("workspace:share.error")));
      });
    return () => controller.abort();
  }, [attempt, search, i18n]);

  return (
    <>
      <div aria-live="polite" aria-atomic="true" style={{ minWidth: 0 }}>
        {!result ? (
          <Skeleton loading><Typography>{t("share.loading")}</Typography></Skeleton>
        ) : result.ok ? (
          <Stack spacing={0.5}>
            <Typography component="p" variant="h6" sx={{ overflowWrap: "anywhere" }}>
              <bdi>{result.document.name}</bdi>
            </Typography>
            <Typography color="text.secondary">
              {t("library:tables", { count: result.document.content.tables.length })} · {t("library:relationships", { count: result.document.content.relationships.length })}
            </Typography>
            <Typography>{t("share.review")}</Typography>
          </Stack>
        ) : (
          <Alert role="presentation" severity={result.problem === "disabled" ? "info" : "warning"}
            sx={{ textAlign: "start" }}>{t(`share.${result.problem}`)}</Alert>
        )}
      </div>
      {result?.ok && <Button variant="contained" onClick={() => onCopy(result.document)} aria-haspopup="dialog"
        sx={{ minHeight: 44, width: { xs: "100%", sm: "auto" } }}>{t("share.copy")}</Button>}
      {result && !result.ok && (
        <>
          <Button variant="contained" startIcon={<UploadFileOutlined aria-hidden />} onClick={onImport}
            aria-haspopup="dialog" sx={{ minHeight: 44, width: { xs: "100%", sm: "auto" } }}>
            {t("import_start")}
          </Button>
          {(result.problem === "timeout" || result.problem === "unavailable") && (
            <Button sx={{ minHeight: 44 }} onClick={() => { setResult(undefined); setAttempt(attempt + 1); }}>
              {t("retry")}
            </Button>
          )}
        </>
      )}
      <Button component={Link} replace to={{ pathname: "/", search: back.toString() }} sx={{ minHeight: 44 }}>
        {t("back_to_workspace")}
      </Button>
    </>
  );
}
