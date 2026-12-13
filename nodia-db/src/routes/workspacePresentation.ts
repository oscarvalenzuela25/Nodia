const flags = {
  header: "hideHeader",
  sidebar: "hideSidebar",
  toolbar: "hideToolbar",
} as const;

export type WorkspaceSurface = keyof typeof flags;
type Visibility = "visible" | "hidden" | "forced";

export function isPresenting(params: URLSearchParams): boolean {
  return params.get("presentation") === "true";
}

export function setPresentation(params: URLSearchParams, active: boolean): URLSearchParams {
  const next = new URLSearchParams(params);
  if (active) next.set("presentation", "true");
  else next.delete("presentation");
  return next;
}

export function getSurfaceVisibility(
  params: URLSearchParams,
  surface: WorkspaceSurface,
): Visibility {
  const value = params.get(flags[surface]);
  if (value === "force") return "forced";
  return value === "true" || isPresenting(params) ? "hidden" : "visible";
}

export function toggleSurfaceVisibility(
  params: URLSearchParams,
  surface: WorkspaceSurface,
): URLSearchParams {
  const visibility = getSurfaceVisibility(params, surface);
  const next = new URLSearchParams(params);
  if (visibility === "forced" || isPresenting(params)) return next;

  if (visibility === "hidden") {
    next.delete(flags[surface]);
  } else {
    next.set(flags[surface], "true");
  }
  return next;
}
