import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import { useEffect, useRef, useState, type ComponentType } from "react";
import { useTranslation } from "react-i18next";
import { StatusActions, StatusCard, StatusFrame, StatusHeading } from "../../modules/core/pages/SystemPage/styles";
import type { WorkspacePageProps } from "../../modules/workspace/pages/WorkspacePage";
import { getWorkspacePage, loadWorkspacePage } from "./loadWorkspacePage";
import { LoadMessage } from "./styles";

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
  const frame = useRef<HTMLElement>(null);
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
    if (!isRetry.current || state.kind === "pending") return;
    isRetry.current = false;
    const activeElement = document.activeElement;
    if (activeElement !== document.body && !frame.current?.contains(activeElement)) return;
    const target = state.kind === "error" ? retryButton.current : document.getElementById("workspace-content");
    target?.focus({ preventScroll: true });
  }, [state.kind]);

  if (state.kind === "ready") {
    const { Page } = state;
    return <Page kind={kind} />;
  }

  function retry() {
    isRetry.current = true;
    frame.current?.focus({ preventScroll: true });
    setState({ kind: "pending" });
  }

  return (
    <StatusFrame>
      <StatusCard ref={frame} tabIndex={-1}>
        <LoadMessage role={state.kind === "error" ? "alert" : "status"}>
          {state.kind === "pending" && <CircularProgress size={20} aria-hidden />}
          <StatusHeading as="h1">{t(state.kind === "error" ? "chunk_error" : "loading_workspace")}</StatusHeading>
        </LoadMessage>
        <StatusActions>
          {state.kind === "error" && (
            <Button variant="contained" onClick={retry} ref={retryButton}>{t("retry")}</Button>
          )}
        </StatusActions>
      </StatusCard>
    </StatusFrame>
  );
}
