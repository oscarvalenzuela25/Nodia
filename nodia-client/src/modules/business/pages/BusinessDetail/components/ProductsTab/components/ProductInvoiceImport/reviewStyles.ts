import { styled } from "@mui/material/styles";
import { clientEditorialTypography } from "../../../../../../../../theme/editorialTypography";
import { ProductCatalogTableScroll } from "../../catalogStyles";

export const ReviewSection = styled("section")(({ theme }) => ({
  ...clientEditorialTypography,
  fontFamily: "var(--nodia-editorial-body)",
  minWidth: 0,
  paddingBlockStart: theme.spacing(2),
  borderBlockStart: `1px solid ${theme.palette.divider}`,
  scrollMarginBlockStart: 90,
  "&:focus-visible": {
    outline: `2px solid ${theme.palette.primary.main}`,
    outlineOffset: 3,
  },
}));

export const ReviewTableRegion = styled(ProductCatalogTableScroll)(({ theme }) => ({
  minWidth: 0,
  scrollPaddingInlineEnd: theme.spacing(16),
  "&:focus-visible": {
    outlineOffset: 2,
  },
  "& .MuiTableCell-head": {
    lineHeight: 1.35,
    overflowWrap: "normal",
  },
  "& .MuiTableCell-root[data-catalogue-actions]": {
    paddingInline: theme.spacing(0.75),
    whiteSpace: "nowrap",
  },
}));
