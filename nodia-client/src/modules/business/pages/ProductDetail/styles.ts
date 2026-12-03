import { alpha, styled } from "@mui/material/styles";

export const DetailLayout = styled("div")(({ theme }) => ({
  display: "grid",
  rowGap: theme.spacing(3),
  minWidth: 0,
  paddingBottom: theme.spacing(2),
}));

export const Header = styled("header")(({ theme }) => ({
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-end",
  gap: theme.spacing(2),
  [theme.breakpoints.down("sm")]: {
    flexDirection: "column",
    alignItems: "stretch",
  },
}));

export const HeaderActions = styled("div")(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  gap: theme.spacing(1),
  flexShrink: 0,
  "& > button": { minHeight: 44 },
  [theme.breakpoints.down("sm")]: {
    "& > .MuiButton-root": { flex: 1 },
  },
}));

export const SummaryGrid = styled("div")(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(3, 2),
  gridTemplateColumns: "minmax(0, 1fr)",
  alignItems: "start",
  [theme.breakpoints.up("md")]: {
    gridTemplateColumns: "minmax(0, 5fr) minmax(0, 7fr)",
  },
}));

export const Panel = styled("section")(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(2),
  minWidth: 0,
  padding: theme.spacing(2),
  background: theme.palette.background.paper,
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: theme.spacing(2),
  [theme.breakpoints.up("sm")]: { padding: theme.spacing(2.5) },
}));

export const FactList = styled("dl")(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(1.75, 2),
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  margin: 0,
}));

export const Fact = styled("div")({
  minWidth: 0,
  overflowWrap: "anywhere",
  "& dd": { margin: 0 },
});

export const CoverFrame = styled("div")(({ theme }) => ({
  display: "grid",
  placeItems: "center",
  aspectRatio: "4 / 3",
  overflow: "hidden",
  minWidth: 0,
  background: alpha(theme.palette.text.primary, 0.035),
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: theme.spacing(1.5),
  "& img": {
    display: "block",
    width: "100%",
    height: "100%",
    objectFit: "contain",
    gridArea: "1 / 1",
    minWidth: 0,
    minHeight: 0,
  },
}));

export const GalleryThumbnails = styled("ul")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "repeat(auto-fill, minmax(52px, 1fr))",
  gap: theme.spacing(1),
  padding: 0,
  margin: 0,
  listStyle: "none",
}));

export const GalleryThumbnail = styled("li")(({ theme }) => ({
  minWidth: 0,
  "& button": {
    background: theme.palette.action.hover,
    border: `2px solid ${theme.palette.divider}`,
    aspectRatio: "1",
    minHeight: 44,
  },
  "& button[aria-pressed='true']": { borderColor: theme.palette.primary.main },
  "& button:focus-visible": { outline: `2px solid ${theme.palette.text.primary}`, outlineOffset: 2 },
  "& img": { display: "block", width: "100%", height: "100%", objectFit: "cover" },
  "& span": {
    position: "absolute", insetBlockEnd: 2, insetInlineStart: 2,
    borderRadius: theme.spacing(0.75), paddingInline: theme.spacing(0.5),
    background: theme.palette.background.paper, color: theme.palette.text.primary,
    fontSize: theme.typography.pxToRem(11), fontWeight: 700,
  },
}));

export const DraftActions = styled("div")(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  gap: theme.spacing(1),
  "& button": { minHeight: 44 },
  [theme.breakpoints.down("sm")]: { "& button": { flexGrow: 1 } },
}));
