import Alert from "@mui/material/Alert";
import { alpha, styled } from "@mui/material/styles";

export const StickyNotice = styled("div")(({ theme }) => ({
  position: "sticky",
  insetBlockStart: 0,
  zIndex: theme.zIndex.appBar,
  marginInline: "calc(-1 * var(--nodia-page-gutter, 0px))",
  "&[data-visible='false']": { position: "absolute" },
}));

export const BarcodeAlert = styled(Alert)(({ theme }) => ({
  borderRadius: 0,
  borderInlineStart: `3px solid ${theme.palette.error.main}`,
  borderBlockEnd: `1px solid ${alpha(theme.palette.error.main, 0.45)}`,
  paddingInline: `var(--nodia-page-gutter, ${theme.spacing(2)})`,
  alignItems: "flex-start",
  "& .MuiAlert-message": { flex: 1, minWidth: 0, overflowWrap: "anywhere" },
}));

export const ConflictLayout = styled("div")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) auto",
  alignItems: "start",
  columnGap: theme.spacing(2),
  "& > details": { gridColumn: 1 },
  "& > button": { minHeight: 44 },
  [theme.breakpoints.down("sm")]: {
    gridTemplateColumns: "minmax(0, 1fr)",
    "& > button": { justifySelf: "start", marginTop: theme.spacing(1) },
  },
}));

export const ConflictDetails = styled("details")(({ theme }) => ({
  marginBlockStart: theme.spacing(0.75),
  "& > summary": {
    cursor: "pointer",
    width: "fit-content",
    paddingBlock: theme.spacing(0.5),
    borderRadius: theme.editorial ? 0 : theme.shape.borderRadius,
    "&:focus-visible": { outline: `2px solid ${theme.palette.error.main}`, outlineOffset: -2 },
    [theme.breakpoints.down("sm")]: { minHeight: 44, alignContent: "center" },
  },
}));

export const ConflictList = styled("ul")(({ theme }) => ({
  margin: 0,
  paddingInlineStart: theme.spacing(2),
  maxBlockSize: "min(10rem, 30dvh)",
  overflowY: "auto",
  "& > li": { marginBlock: theme.spacing(0.75) },
  "& button": { minHeight: 44 },
}));
