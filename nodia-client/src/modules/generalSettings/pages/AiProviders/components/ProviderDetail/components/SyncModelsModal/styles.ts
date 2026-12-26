import { Box, Paper, styled, alpha } from "@mui/material";

export const ModalContentContainer = styled(Box)(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: theme.spacing(2),
  minWidth: 0,
}));

export const ProviderMetaHeader = styled(Box)(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  flexWrap: "wrap",
  minWidth: 0,
  overflowWrap: "anywhere",
  gap: theme.spacing(1),
  paddingBlockEnd: theme.spacing(1.5),
  borderBlockEnd: "1px solid " + theme.palette.divider,
  "& > div": { minWidth: 0, flexWrap: "wrap" },
}));

export const ModelsScrollContainer = styled(Box)(({ theme }) => ({
  [theme.breakpoints.up("sm")]: {
    maxHeight: "min(26rem, 50dvh)",
    overflowY: "auto",
  },
  minWidth: 0,
  display: "flex",
  flexDirection: "column",
  gap: 10,
  paddingTop: 4,
  paddingBottom: 4,
  paddingInlineEnd: theme.spacing(0.5),
  scrollbarWidth: "thin",
  scrollbarColor: `${
    theme.palette.mode === "dark"
      ? alpha("#ffffff", 0.2)
      : alpha("#000000", 0.2)
  } transparent`,
  "&::-webkit-scrollbar": {
    width: 6,
    height: 6,
  },
  "&::-webkit-scrollbar-track": {
    background: "transparent !important",
  },
  "&::-webkit-scrollbar-thumb": {
    borderRadius: 9999,
    backgroundColor:
      theme.palette.mode === "dark"
        ? alpha("#ffffff", 0.2)
        : alpha("#000000", 0.2),
    "&:hover": {
      backgroundColor:
        theme.palette.mode === "dark"
          ? alpha("#ffffff", 0.35)
          : alpha("#000000", 0.35),
    },
  },
  "&::-webkit-scrollbar-button": {
    display: "none !important",
    width: 0,
    height: 0,
  },
}));

export const DiscoveredModelCard = styled(Paper, {
  shouldForwardProp: (prop) => prop !== "selected",
})<{ selected?: boolean }>(({ theme, selected }) => ({
  padding: theme.spacing(0.5, 1, 1, 0),
  borderRadius: 0,
  borderBlockEnd: "1px solid " + theme.palette.divider,
  backgroundColor: selected ? alpha(theme.palette.primary.main, 0.045) : "transparent",
  backgroundImage: "none",
  display: "flex",
  alignItems: "flex-start",
  justifyContent: "space-between",
  minWidth: 0,
  boxShadow: "none",
  "&:focus-within": { outline: "2px solid " + theme.palette.text.primary, outlineOffset: -2 },
}));

export const ModelInfoBox = styled(Box)(() => ({
  display: "flex",
  flexDirection: "column",
  gap: 4,
  flex: 1,
  minWidth: 0,
  overflowWrap: "anywhere",
}));

export const BadgesRow = styled(Box)(() => ({
  display: "flex",
  alignItems: "center",
  flexWrap: "wrap",
  gap: 6,
  marginTop: 4,
}));

export const RoleAssignmentBox = styled(Box)(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(1.5),
  borderBlockStart: "1px solid " + theme.palette.divider,
  paddingBlockStart: theme.spacing(1.5),
  minWidth: 0,
}));

export const RolesVerticalStack = styled(Box)(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 18rem), 1fr))",
  gap: theme.spacing(1.5),
  minWidth: 0,
}));

export const RoleCard = styled(Box)(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  alignItems: "stretch",
  gap: theme.spacing(1),
  padding: theme.spacing(1.5),
  border: "1px solid " + theme.palette.divider,
  minWidth: 0,
  overflowWrap: "anywhere",
}));

export const RoleCardHeader = styled(Box)(() => ({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 8,
  flexWrap: "wrap",
}));

export const ModalActionsContainer = styled(Box)(({ theme }) => ({
  [theme.breakpoints.down("sm")]: {
    flexDirection: "column",
    alignItems: "stretch",
    "& .MuiButton-root": { width: "100%", minHeight: 44 },
  },
  display: "flex",
  alignItems: "center",
  justifyContent: "flex-end",
  gap: 12,
  width: "100%",
}));
