import { alpha, styled } from "@mui/material/styles";

export const WorkspacePanel = styled("section")(({ theme }) => ({
  minWidth: 0,
  display: "grid",
  gap: theme.spacing(2),
  padding: theme.spacing(2),
  marginBottom: theme.spacing(3),
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: theme.spacing(2),
  backgroundColor: theme.palette.background.paper,
  backgroundImage: `linear-gradient(120deg, ${alpha(theme.palette.primary.main, 0.045)}, transparent 65%)`,
  overflowWrap: "anywhere",
  [theme.breakpoints.up("sm")]: { padding: theme.spacing(3) },
}));

export const WorkspaceHeader = styled("header")(({ theme }) => ({
  display: "flex",
  alignItems: "start",
  justifyContent: "space-between",
  flexWrap: "wrap",
  gap: theme.spacing(1.5, 2),
  "& h2": { fontWeight: 650 },
}));

export const WorkspaceActions = styled("div")(({ theme }) => ({
  minWidth: 0,
  display: "flex",
  flexWrap: "wrap",
  gap: theme.spacing(0.75, 1),
  "& .MuiButton-root": { minHeight: 44 },
  [theme.breakpoints.down("sm")]: {
    width: "100%",
    "& .MuiButton-root": { width: "100%" },
  },
}));

export const ShortcutForm = styled("form")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  alignItems: "end",
  gap: theme.spacing(1.5, 2),
  "& .MuiButton-root": { minHeight: 44 },
  [theme.breakpoints.up("sm")]: {
    gridTemplateColumns: "minmax(0, 420px) minmax(0, max-content)",
  },
}));
