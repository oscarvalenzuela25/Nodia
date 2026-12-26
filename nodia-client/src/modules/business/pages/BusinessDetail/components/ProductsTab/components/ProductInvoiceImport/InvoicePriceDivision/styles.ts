import { Box } from "@mui/material";
import { styled } from "@mui/material/styles";

export const Actions = styled(Box)(({ theme }) => ({
  display: "flex",
  justifyContent: "flex-end",
  gap: theme.spacing(2),
  width: "100%",
  [theme.breakpoints.down("sm")]: {
    flexDirection: "column-reverse",
    "& button": { width: "100%", minHeight: 44 },
  },
}));

export const Fieldset = styled("fieldset")({
  display: "flex",
  flexDirection: "column",
  minWidth: 0,
  margin: 0,
  padding: 0,
  border: 0,
});

export const Preview = styled(Box)(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(1),
  minWidth: 0,
  ...(theme.editorial ? {
    paddingBlock: theme.spacing(1.5),
    borderBlock: `1px solid ${theme.palette.divider}`,
    fontVariantNumeric: "tabular-nums",
  } : {
    padding: theme.spacing(1.5),
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: theme.shape.borderRadius,
  }),
  overflowWrap: "anywhere",
}));
