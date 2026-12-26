import { styled } from "@mui/material/styles";

export const BusinessDetailNavigation = styled("nav")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  minWidth: 0,
  borderBlock: "1px solid var(--catalog-rule)",
  "& .MuiTab-root": {
    paddingInline: theme.spacing(1.5),
    fontFamily: "var(--nodia-editorial-body)",
  },
  "& .MuiTabs-indicator": {
    height: 2,
    borderRadius: 0,
    borderBlockEndWidth: 2,
  },
  [theme.breakpoints.down("sm")]: {
    paddingBlock: theme.spacing(1),
    rowGap: theme.spacing(1.5),
  },
}));

export const DetailHeaderMeta = styled("div")(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  flexWrap: "wrap",
  gap: theme.spacing(0.5, 1),
  fontVariantNumeric: "tabular-nums",
  overflowWrap: "anywhere",
}));
