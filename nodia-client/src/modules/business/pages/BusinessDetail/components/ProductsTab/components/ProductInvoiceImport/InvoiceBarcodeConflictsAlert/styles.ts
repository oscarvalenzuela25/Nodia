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
  "& .MuiAlert-action": { paddingBlockStart: theme.spacing(0.5), marginInlineEnd: 0 },
  [theme.breakpoints.down("sm")]: {
    display: "grid",
    gridTemplateColumns: "auto minmax(0, 1fr)",
    "& .MuiAlert-action": { gridColumn: 2, marginInlineStart: 0, padding: 0 },
    "& .MuiAlert-action button": { minHeight: 44 },
  },
}));

export const ConflictDetails = styled("details")(({ theme }) => ({
  marginBlockStart: theme.spacing(0.75),
  "& > summary": {
    cursor: "pointer",
    width: "fit-content",
    paddingBlock: theme.spacing(0.5),
    borderRadius: theme.shape.borderRadius,
    "&:focus-visible": { outline: `2px solid ${theme.palette.error.main}` },
  },
}));

export const ConflictList = styled("ul")(({ theme }) => {
  const scrollbarInk = theme.palette.mode === "dark" ? "#ffffff" : "#000000";
  return {
    margin: 0,
    paddingInlineStart: theme.spacing(2),
    maxBlockSize: "min(10rem, 30dvh)",
    overflowY: "auto",
    scrollbarColor: `${alpha(scrollbarInk, 0.2)} transparent`,
    "&::-webkit-scrollbar-thumb": {
      backgroundColor: alpha(scrollbarInk, 0.2),
      "&:hover": { backgroundColor: alpha(scrollbarInk, 0.35) },
    },
    "& > li": { marginBlock: theme.spacing(0.75) },
    "& button": { minHeight: 44 },
  };
});
