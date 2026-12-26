import { Box } from "@mui/material";
import { styled } from "@mui/material/styles";

export const SessionActions = styled(Box)(({ theme }) => ({
  display: "flex",
  gap: theme.spacing(2),
  width: "100%",
  flexDirection: "row",
  [theme.breakpoints.down("sm")]: {
    flexDirection: "column",
    "& .MuiButton-root": { width: "100%", minHeight: 44 },
  },
}));
export const SessionContent = styled(Box)(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(3),
  minWidth: 0,
  overflowWrap: "anywhere",
  [theme.breakpoints.down("sm")]: { gap: theme.spacing(2) },
}));

export const SessionObservation = styled(Box)(({ theme }) =>
  theme.editorial ? {
    display: "grid",
    gap: theme.spacing(2),
    fontVariantNumeric: "tabular-nums",
  } : {},
);

export const SessionQuota = styled(Box)(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(theme.editorial ? 0.5 : 1),
  ...(theme.editorial && {
    paddingTop: theme.spacing(1.5),
    borderTop: `1px solid ${theme.palette.divider}`,
  }),
}));

export const SessionCode = styled("code")(({ theme }) => ({
  display: "block",
  fontFamily: "monospace",
  fontSize: "1.5rem",
  textAlign: "center",
  ...(theme.editorial && {
    color: theme.palette.text.primary,
    border: `1px solid ${theme.palette.divider}`,
    padding: theme.spacing(1.5),
  }),
}));
