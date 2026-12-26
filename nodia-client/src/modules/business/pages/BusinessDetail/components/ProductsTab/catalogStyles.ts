import { Box, Paper, TableContainer } from "@mui/material";
import { styled } from "@mui/material/styles";
import { clientEditorialTypography } from "../../../../../../theme/editorialTypography";
import { compactTableColors, compactTableFrame } from "@nodia/ui-preferences/theme";

export const ProductCatalog = styled(Box)(({ theme }) => ({
  minWidth: 0,
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  ...(theme.editorial && {
    ...clientEditorialTypography,
    fontFamily: "var(--nodia-editorial-body)",
  }),
}));

export const ProductCatalogHeading = styled("h2")(({ theme }) => ({
  margin: 0,
  marginBlockEnd: theme.spacing(1.5),
  fontFamily: "var(--nodia-editorial-display)",
  fontSize: "clamp(1.625rem, 1.35rem + .9vw, 2.25rem)",
  fontWeight: 600,
  lineHeight: 1.12,
  width: "fit-content",
  maxWidth: "100%",
  overflowWrap: "anywhere",
  "&:focus-visible": {
    outline: `2px solid ${theme.palette.primary.main}`,
    outlineOffset: 3,
  },
}));

export const ProductCatalogResults = styled(Paper)(({ theme }) => ({
  position: "relative",
  minWidth: 0,
  boxShadow: "none",
  [theme.breakpoints.up("sm")]: compactTableFrame(theme),
  [theme.breakpoints.down("sm")]: {
    border: 0,
    borderRadius: 0,
    background: "transparent",
    ...(theme.editorial && {
      borderBlockStart: `1px solid ${theme.palette.divider}`,
      "& .MuiTablePagination-root": { borderBlockStart: `1px solid ${theme.palette.divider}` },
    }),
  },
}));

export const ProductCatalogTableScroll = styled(TableContainer)(({ theme }) => ({
  maxWidth: "100%",
  overflowX: "auto",
  ...(theme.editorial && {
    "&:focus-visible": {
      outline: `2px solid ${theme.palette.primary.main}`,
      outlineOffset: -2,
    },
    "& .MuiTableCell-root[data-catalogue-actions]": {
      position: "sticky",
      insetInlineEnd: 0,
      zIndex: 1,
      backgroundColor: compactTableColors(theme).surface,
      borderInlineStart: `1px solid ${theme.palette.divider}`,
      "&.MuiTableCell-head": { backgroundColor: compactTableColors(theme).header },
    },
  }),
}));
