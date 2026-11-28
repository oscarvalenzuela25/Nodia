export type RouteLoaderVariant = "page" | "fullscreen";

export interface RouteLoaderProps {
  variant?: RouteLoaderVariant;
  appearance?: "default" | "access";
  messageKey?: string;
  defaultMessage?: string;
}
