import { Box, Paper, TableContainer } from "@mui/material";
import { styled } from "@mui/material/styles";
import { clientEditorialTypography } from "../../../../../../theme/editorialTypography";
import { TABLE_PANEL_RADIUS } from "../../../../../../theme/tablePanel";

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
  ...(theme.editorial ? {
    borderRadius: 0,
    borderBlockStart: `1px solid ${theme.palette.divider}`,
    background: "transparent",
    "& .MuiTablePagination-root": { borderBlockStart: `1px solid ${theme.palette.divider}` },
  } : {
    borderRadius: TABLE_PANEL_RADIUS,
    border: `1px solid ${theme.palette.divider}`,
    overflow: "hidden",
    [theme.breakpoints.down("sm")]: { border: 0, background: "transparent" },
  }),
}));

export const ProductCatalogTableScroll = styled(TableContainer)(({ theme }) => ({
  maxWidth: "100%",
  overflowX: "auto",
  ...(theme.editorial && {
    "&:focus-visible": {
      outline: `2px solid ${theme.palette.primary.main}`,
      outlineOffset: -2,
    },
    "& .MuiTableCell-root": { borderColor: theme.palette.divider },
    "& .MuiTableCell-head": {
      background: theme.palette.background.default,
      color: theme.palette.text.primary,
      fontWeight: 600,
    },
    "& .MuiTableCell-alignRight": { fontVariantNumeric: "tabular-nums" },
    "& .MuiTableCell-root[data-catalogue-actions]": {
      position: "sticky",
      insetInlineEnd: 0,
      zIndex: 1,
      background: theme.palette.background.default,
      borderInlineStart: `1px solid ${theme.palette.divider}`,
    },
  }),
}));
