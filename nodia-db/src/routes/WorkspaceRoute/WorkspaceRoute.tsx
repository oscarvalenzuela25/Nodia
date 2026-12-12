import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Typography from "@mui/material/Typography";
import { useEffect, useRef, useState, type ComponentType } from "react";
import { useTranslation } from "react-i18next";
import type { WorkspacePageProps } from "../../modules/workspace/pages/WorkspacePage";
import { getWorkspacePage, loadWorkspacePage } from "./loadWorkspacePage";
import { LoadFrame } from "./styles";

type LoadedWorkspace = ComponentType<WorkspacePageProps>;
type LoadState =
  | { kind: "pending" }
  | { kind: "error" }
  | { kind: "ready"; Page: LoadedWorkspace };

type WorkspaceRouteProps = WorkspacePageProps & {
  loadPage?: () => Promise<{ default: LoadedWorkspace }>;
};

export default function WorkspaceRoute({ kind, loadPage = loadWorkspacePage }: WorkspaceRouteProps) {
  const { t } = useTranslation("workspace");
  const isRetry = useRef(false);
  const retryButton = useRef<HTMLButtonElement>(null);
  const [state, setState] = useState<LoadState>(() => {
    const Page = loadPage === loadWorkspacePage ? getWorkspacePage() : undefined;
    return Page ? { kind: "ready", Page } : { kind: "pending" };
  });

  useEffect(() => {
    if (state.kind !== "pending") return;
    let active = true;
    void loadPage().then(
      ({ default: Page }) => {
        if (active) setState({ kind: "ready", Page });
      },
      () => {
        if (active) setState({ kind: "error" });
      },
    );
    return () => { active = false; };
  }, [loadPage, state.kind]);

  useEffect(() => {
    if (!isRetry.current) return;
    if (state.kind === "error") retryButton.current?.focus();
    if (state.kind === "ready") {
      document.getElementById("workspace-content")?.focus({ preventScroll: true });
      isRetry.current = false;
    }
  }, [state.kind]);

  if (state.kind === "ready") {
    const { Page } = state;
    return <Page kind={kind} />;
  }

  function retry() {
    isRetry.current = true;
    setState({ kind: "pending" });
  }

  return (
    <LoadFrame>
      {state.kind === "error" ? (
        <>
          <div role="alert">
            <Typography component="h1" variant="h5">{t("chunk_error")}</Typography>
          </div>
          <Button variant="contained" onClick={retry} ref={retryButton} sx={{ minHeight: 44 }}>
            {t("retry")}
          </Button>
        </>
      ) : (
        <Typography component="div" role="status" sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
          <CircularProgress
            size={20}
            aria-hidden
            sx={{
              "@media (prefers-reduced-motion: reduce)": {
                "&, & .MuiCircularProgress-circle": { animation: "none" },
              },
            }}
          />
          {t("loading_workspace")}
        </Typography>
      )}
    </LoadFrame>
  );
}
