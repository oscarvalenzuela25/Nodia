import { createTheme, type Theme } from "@mui/material/styles";
import { resolveThemePreset } from "../themes";
import type { ThemeType } from "../themes/mode";
import breakpoints from "./breakpoints";
import components, { compactTableComponents, editorialComponents } from "./components";
import spacing from "./spacing";
import transitions from "./transitions";
import typography, { editorialTypography } from "./typography";
import zIndex from "./zIndex";

export type { ThemeType } from "../themes/mode";
export { editorialBorderRadius } from "./components";
export { compactTableColors, compactTableFrame } from "./compactTables";
export { editorialTypographyScope } from "./typography";

export function createNodiaTheme(
  themeId: unknown,
  mode: ThemeType,
  direction: "ltr" | "rtl" = "ltr",
  options?: { editorial?: boolean; compactTables?: boolean },
): Theme {
  const baseComponents = options?.editorial ? editorialComponents : components;
  return createTheme({
    cssVariables: true,
    direction,
    palette: resolveThemePreset(themeId)[mode],
    typography: options?.editorial ? editorialTypography : typography,
    spacing,
    breakpoints,
    zIndex,
    transitions,
    components: options?.compactTables ? { ...baseComponents, ...compactTableComponents } : baseComponents,
    shape: {
      borderRadius: 8,
    },
  });
}
