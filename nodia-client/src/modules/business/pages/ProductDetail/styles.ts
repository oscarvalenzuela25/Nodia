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
