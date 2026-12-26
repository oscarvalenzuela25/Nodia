import type { SxProps, Theme } from "@mui/material/styles";

export const documentAction: SxProps<Theme> = { minHeight: 44, width: { xs: "100%", sm: "auto" } };
export const documentPanel: SxProps<Theme> = (theme) => ({
  "&.MuiAccordion-root": {
    borderRadius: theme.editorial ? 0 : 2, border: 1, borderColor: "divider", m: 0,
    ...(theme.editorial && { borderWidth: "0 0 1px", bgcolor: "transparent", boxShadow: "none" }),
  },
  "&::before": { display: "none" },
  "& .MuiAccordionSummary-root": { minHeight: 48, ...(theme.editorial && { px: 0 }) },
  "& .MuiAccordionDetails-root": { minWidth: 0, ...(theme.editorial && { px: 0 }) },
});
export const attachmentSummary: SxProps<Theme> = { overflowWrap: "anywhere" };
