import { styled, alpha } from "@mui/material/styles";
import { editorialBorderRadius } from "@nodia/ui-preferences/theme";

export const ChipWrapper = styled("div")(({ theme }) => ({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: theme.spacing(1),
  backgroundColor: theme.palette.secondary.main,
  color: theme.palette.secondary.contrastText,
  padding: theme.spacing(1, 2),
  borderRadius: 4,
  ...theme.typography.body2,
  lineHeight: 1.5,
  whiteSpace: "nowrap",
  [theme.breakpoints.down("sm")]: {
    maxWidth: "100%",
    minWidth: 0,
    whiteSpace: "normal",
    overflowWrap: "anywhere",
    padding: theme.spacing(0.5, 1, 0.5, 2),
    "& .MuiIconButton-root": {
      width: 44,
      height: 44,
      flexShrink: 0,
    },
  },
  ...(theme.editorial && {
    justifyContent: "space-between",
    maxWidth: "100%",
    minWidth: 0,
    padding: theme.spacing(0.25, 0.5, 0.25, 1),
    backgroundColor: alpha(theme.palette.primary.main, 0.08),
    color: theme.palette.text.primary,
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: editorialBorderRadius,
    whiteSpace: "normal",
    "& > span": { minWidth: 0, overflowWrap: "anywhere" },
    "& .MuiIconButton-root": { width: 32, height: 32, flexShrink: 0 },
    [theme.breakpoints.down("sm")]: {
      "& .MuiIconButton-root": { width: 44, height: 44, flexShrink: 0 },
    },
  }),
}));
