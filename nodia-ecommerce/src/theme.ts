import { createTheme, getContrastRatio } from "@mui/material/styles";
import type { StorefrontSnapshot } from "./storefront/contract";

const defaultColors = { background: "#fbfaf7", accent: "#424037" };
const darkInk = "#25221e";

function textOn(background: string): string {
  if (getContrastRatio(background, darkInk) >= 4.5) return darkInk;
  return getContrastRatio(background, "#ffffff") >= 4.5 ? "#ffffff" : "#000000";
}

export function createStorefrontTheme(colors: StorefrontSnapshot["theme"] = defaultColors) {
  return createTheme({
    palette: {
      primary: { main: colors.accent, contrastText: textOn(colors.accent) },
      background: { default: colors.background, paper: colors.background },
      text: { primary: textOn(colors.background) },
    },
    typography: {
      fontFamily: '"DM Sans", "Segoe UI", sans-serif',
    },
    shape: { borderRadius: 6 },
  });
}
