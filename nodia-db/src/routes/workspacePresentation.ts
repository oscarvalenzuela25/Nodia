const flags = {
  header: "hideHeader",
  sidebar: "hideSidebar",
  toolbar: "hideToolbar",
} as const;

export type WorkspaceSurface = keyof typeof flags;
type Visibility = "visible" | "hidden" | "forced";

export function getSurfaceVisibility(
  params: URLSearchParams,
  surface: WorkspaceSurface,
): Visibility {
  const value = params.get(flags[surface]);
  if (value === "force") return "forced";
  return value === "true" ? "hidden" : "visible";
}

export function toggleSurfaceVisibility(
  params: URLSearchParams,
  surface: WorkspaceSurface,
): URLSearchParams {
  const visibility = getSurfaceVisibility(params, surface);
  const next = new URLSearchParams(params);
  if (visibility === "forced") return next;

  if (visibility === "hidden") {
    next.delete(flags[surface]);
  } else {
    next.set(flags[surface], "true");
  }
  return next;
}
