import { createTheme, type Theme } from "@mui/material/styles";
import { resolveThemePreset } from "../themes";
import type { ThemeType } from "../themes/mode";
import breakpoints from "./breakpoints";
import components from "./components";
import spacing from "./spacing";
import transitions from "./transitions";
import typography from "./typography";
import zIndex from "./zIndex";

export type { ThemeType } from "../themes/mode";

export function createNodiaTheme(
  themeId: unknown,
  mode: ThemeType,
  direction: "ltr" | "rtl" = "ltr",
): Theme {
  return createTheme({
    cssVariables: true,
    direction,
    palette: resolveThemePreset(themeId)[mode],
    typography,
    spacing,
    breakpoints,
    zIndex,
    transitions,
    components,
    shape: {
      borderRadius: 8,
    },
  });
}
