type WorkspaceModule = typeof import("../../modules/workspace/pages/WorkspacePage");

let pending: Promise<WorkspaceModule> | undefined;
let ready: WorkspaceModule | undefined;

export function getWorkspacePage() {
  return ready?.default;
}

export function loadWorkspacePage(): Promise<WorkspaceModule> {
  pending ??= import("../../modules/workspace/pages/WorkspacePage")
    .then((module) => {
      ready = module;
      return module;
    })
    .catch((error: unknown) => {
      pending = undefined;
      throw error;
    });
  return pending;
}
