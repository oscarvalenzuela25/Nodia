import UploadFileOutlined from "@mui/icons-material/UploadFileOutlined";
import { Box, Button, Stack, Typography } from "@mui/material";
import { Skeleton } from "boneyard-js/react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import EditorialAlert from "../../components/EditorialAlert";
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
  const { t } = useTranslation(["workspace", "library"]);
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
      });
    return () => controller.abort();
  }, [attempt, search]);

  return (
    <>
      <Box role="status" aria-atomic="true" aria-busy={!result || undefined}
        sx={{ minInlineSize: 0, inlineSize: "100%", minBlockSize: 64 }}>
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
          <EditorialAlert role="presentation" severity={result.problem === "disabled" ? "info" : "warning"}
            sx={{ textAlign: "start" }}>{t(`share.${result.problem}`)}</EditorialAlert>
        )}
      </Box>
      <Stack direction={{ xs: "column", sm: "row" }} useFlexGap
        sx={{ inlineSize: "100%", gap: 1, flexWrap: "wrap", justifyContent: "start",
          borderBlockStart: "1px solid", borderColor: "divider", pt: 1.5,
          "& .MuiButton-root": { minBlockSize: 44 } }}>
        {result?.ok && <Button variant="contained" onClick={() => onCopy(result.document)} aria-haspopup="dialog">
          {t("share.copy")}
        </Button>}
        {result && !result.ok && (
          <>
            <Button variant="contained" startIcon={<UploadFileOutlined aria-hidden />} onClick={onImport}
              aria-haspopup="dialog">
              {t("import_start")}
            </Button>
            {(result.problem === "timeout" || result.problem === "unavailable") && (
              <Button variant="outlined" onClick={() => { setResult(undefined); setAttempt((count) => count + 1); }}>
                {t("retry")}
              </Button>
            )}
          </>
        )}
        <Button component={Link} replace to={{ pathname: "/", search: back.toString() }}>
          {t("back_to_workspace")}
        </Button>
      </Stack>
    </>
  );
}
