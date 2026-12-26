import type { SxProps, Theme } from "@mui/material/styles";

export const aiEditAction: SxProps<Theme> = { minHeight: 44, width: { xs: "100%", sm: "auto" } };
export const aiEditList: SxProps<Theme> = { mt: 0.5, mb: 0, pl: 2.5, minWidth: 0, overflowWrap: "anywhere" };
export const aiEditComparison: SxProps<Theme> = {
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  alignItems: "start",
  columnGap: 2,
  rowGap: 3,
  "@container (min-width: 40rem)": { gridTemplateColumns: "repeat(2, minmax(0, 1fr))" },
};
