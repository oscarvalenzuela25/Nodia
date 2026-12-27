export type RouteLoaderVariant = "page" | "section" | "fullscreen";

export interface RouteLoaderProps {
  variant?: RouteLoaderVariant;
  appearance?: "default" | "access";
  messageKey?: string;
  defaultMessage?: string;
}
