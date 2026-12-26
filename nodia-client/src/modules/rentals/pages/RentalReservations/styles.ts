import { Box, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";
import { clientEditorialTypography } from "../../../../theme/editorialTypography";
export const PageStack = styled(Box)(({ theme }) => ({
  ...clientEditorialTypography,
  containerName: "rental-page",
  containerType: "inline-size",
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: theme.spacing(3),
  minWidth: 0,
}));
export const PageHeader = styled(Box)(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: theme.spacing(2),
  paddingBlockEnd: theme.spacing(2),
  borderBlockEnd: `1px solid ${theme.palette.divider}`,
  "@container rental-page (min-width: 62rem)": {
    gridTemplateColumns: "minmax(0, 1fr) minmax(25rem, auto)",
    alignItems: "end",
  },
}));
export const PagePropertyTools = styled("div")({ minWidth: 0 });
export const PageTitle = styled(Typography)({
  "&&": {
    fontFamily: "var(--nodia-editorial-display)",
    fontSize: "clamp(2rem, 1.35rem + 2vw, 3.5rem)",
    fontWeight: 600,
    lineHeight: 1.08,
  },
  minWidth: 0,
  overflowWrap: "anywhere",
});
