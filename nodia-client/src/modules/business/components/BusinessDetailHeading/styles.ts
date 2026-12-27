import { styled } from "@mui/material/styles";
import { contentPanel } from "../../../../theme/contentPanel";
import { CatalogSurface } from "../../../generalSettings/catalogStyles";

export const BusinessDetailHeaderSurface = styled(CatalogSurface)(({ theme }) => ({
  ...contentPanel(theme),
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  padding: theme.spacing(1.5, 2),
}));

export const HeadingFrame = styled("header")(({ theme }) => ({
  minWidth: 0,
  '&[data-expanded="true"]': {
    display: "grid",
    gap: theme.spacing(1),
    paddingBlock: theme.spacing(0.5, 2),
  },
}));

export const HeadingIdentity = styled("div")(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "baseline",
  gap: theme.spacing(0.5, 1.5),
  [theme.breakpoints.up("sm")]: {
    flexWrap: "nowrap",
    "& > span": { flexShrink: 0 },
  },
}));

export const HeadingStatus = styled("span")(({ theme }) => ({
  display: "inline-flex",
  alignItems: "center",
  gap: theme.spacing(0.75),
  fontSize: theme.typography.body2.fontSize,
  fontWeight: 600,
  "&::before": {
    content: '""',
    width: "0.5em",
    height: "0.5em",
    borderRadius: "50%",
    backgroundColor: theme.palette.text.secondary,
  },
  '&[data-active="true"]::before': { backgroundColor: theme.palette.success.main },
}));

export const HeadingBody = styled("div")(({ theme }) => ({
  display: "flex",
  gap: theme.spacing(1.5, 2),
  justifyContent: "space-between",
  alignItems: "start",
  flexWrap: "wrap",
  minWidth: 0,
  "& > :first-of-type": { flex: "1 1 18rem" },
  [theme.breakpoints.down("sm")]: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr)",
  },
}));

export const HeadingActions = styled("div")(({ theme }) => ({
  display: "flex",
  gap: theme.spacing(1),
  flexWrap: "wrap",
  "& .MuiButton-root": { minHeight: 44 },
  [theme.breakpoints.down("sm")]: { "& .MuiButton-root": { width: "100%" } },
}));
