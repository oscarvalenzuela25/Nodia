import { alpha, type Theme } from "@mui/material/styles";

export const jsonInputLayout = {
  gap: 1,
  "& textarea.MuiInputBase-input": {
    fontFamily: "ui-monospace, Consolas, monospace",
  },
} as const;

export const jsonLabelRow = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  flexWrap: "wrap",
  gap: 0.5,
} as const;

export const fileDropZone = ({ palette, spacing }: Theme) => ({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  justifyContent: "space-between",
  columnGap: spacing(1.5),
  rowGap: spacing(1),
  padding: spacing(1.5),
  minWidth: 0,
  backgroundColor: palette.background.paper,
  border: `1px dashed ${palette.text.secondary}`,
  "&[data-attached]": { borderStyle: "solid" },
  "&[data-invalid]": { borderColor: palette.error.main },
  "&[data-dragging]": {
    borderColor: palette.primary.main,
    borderStyle: "solid",
    backgroundColor: alpha(palette.primary.main, palette.action.hoverOpacity),
  },
} as const);

export const fileDescription = {
  display: "flex",
  alignItems: "center",
  gap: 1,
  flex: "1 1 180px",
  minWidth: 0,
  overflowWrap: "anywhere",
} as const;

export const fileIcon = ({ palette, spacing }: Theme) => ({
  display: "grid",
  placeItems: "center",
  flexShrink: 0,
  width: spacing(4),
  height: spacing(4),
  backgroundColor: alpha(palette.primary.main, palette.action.selectedOpacity),
  color: palette.primary.main,
} as const);

export const fileActions = { display: "flex", flexWrap: "wrap", gap: 0.5 } as const;
export const fileButton = { minHeight: 44, textAlign: "center", overflowWrap: "anywhere" } as const;

export const offerMetadata = {
  display: "flex",
  flexWrap: "wrap",
  columnGap: 2,
  rowGap: 1,
  minWidth: 0,
  margin: 0,
  overflowWrap: "anywhere",
  "& dd": { margin: 0 },
} as const;
