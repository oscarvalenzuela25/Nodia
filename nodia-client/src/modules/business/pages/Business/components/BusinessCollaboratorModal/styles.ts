import { Box, Card } from "@mui/material";
import { styled } from "@mui/material/styles";

export const ModalContainer = styled(Box)(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(2.5),
  ...(theme.editorial && {
    minWidth: 0,
    "& .MuiAlert-message": { minWidth: 0, overflowWrap: "anywhere" },
    "& .MuiIconButton-root": { width: 44, height: 44, flexShrink: 0 },
  }),
  [theme.breakpoints.down("sm")]: {
    minWidth: 0,
    "& .MuiButton-root": { minHeight: 44 },
    "& .MuiIconButton-root": { width: 44, height: 44, flexShrink: 0 },
  },
}));

export const CollaboratorItemCard = styled(Card)(({ theme }) => {
  const borderColor = theme.palette.divider;

  return {
    display: "flex",
    flexDirection: "column",
    gap: theme.spacing(2),
    padding: theme.spacing(2),
    borderRadius: theme.editorial ? 0 : 8,
    border: `1px solid ${borderColor}`,
    boxShadow: "none",
    backgroundColor:
      theme.palette.mode === "dark"
        ? "rgba(255, 255, 255, 0.02)"
        : "rgba(0, 0, 0, 0.01)",
  };
});

export const CollaboratorCardHeader = styled(Box)(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: theme.spacing(1),
}));

export const ModalActionsContainer = styled(Box)(({ theme }) => ({
  [theme.breakpoints.down("sm")]: { flexDirection: "column-reverse", alignItems: "stretch", "& button": { width: "100%", minHeight: 44 } },
  display: "flex",
  alignItems: "center",
  justifyContent: "flex-end",
  gap: theme.spacing(2),
  width: "100%",
}));
