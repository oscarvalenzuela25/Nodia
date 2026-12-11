import { getContrastRatio } from "@mui/material/styles";
import { expect, it } from "vitest";
import { createStorefrontTheme } from "../theme";

it.each([
  ["#fffaf3", "#933e27"],
  ["#faf8f2", "#404830"],
  ["#000000", "#828282"],
  ["#828282", "#ffffff"],
])("preserves the brand colors and keeps body and action text readable on %s", (background, accent) => {
  const { palette } = createStorefrontTheme({ background, accent });

  expect(palette.background.default).toBe(background);
  expect(palette.primary.main).toBe(accent);
  expect(getContrastRatio(background, palette.text.primary)).toBeGreaterThanOrEqual(4.5);
  expect(getContrastRatio(accent, palette.primary.contrastText)).toBeGreaterThanOrEqual(4.5);
});
