import { Stack } from "@mui/material";
import { styled } from "@mui/material/styles";

export const aftercareNotificationStyles = {
  "[data-sileo-viewport] [data-sileo-toast]:not(:has([data-sileo-button]))": {
    // Passive feedback can overlap the receipt fields and refund confirmation.
    pointerEvents: "none",
    "& [data-sileo-header], & [data-sileo-content]": { pointerEvents: "none" },
  },
};

export const AftercareRows = styled("ul")(({ theme }) => ({
  display: "grid",
  listStyle: "none",
  margin: 0,
  padding: 0,
  gap: theme.spacing(1),
  minWidth: 0,
  overflowWrap: "anywhere",
}));

export const AftercareCard = styled("li")(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(1.5),
  border: "1px solid " + theme.palette.divider,
  borderRadius: theme.shape.borderRadius,
  padding: theme.spacing(1.5),
  minWidth: 0,
  overflowWrap: "anywhere",
}));

export const ActionRow = styled(Stack)(({ theme }) => ({
  flexDirection: "column",
  gap: theme.spacing(1),
  alignItems: "stretch",
  flexWrap: "wrap",
  "& .MuiButton-root": { minHeight: 44 },
  [theme.breakpoints.up("sm")]: { flexDirection: "row", alignItems: "center" },
}));
