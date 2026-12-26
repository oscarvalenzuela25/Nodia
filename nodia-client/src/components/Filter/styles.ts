import { Box, ButtonBase } from "@mui/material";
import { styled, alpha } from "@mui/material/styles";
import { editorialBorderRadius } from "@nodia/ui-preferences/theme";

export const FilterTrigger = styled(ButtonBase, {
  shouldForwardProp: (prop) => prop !== "hasActiveFilters",
})<{ hasActiveFilters?: boolean }>(({ theme, hasActiveFilters }) => {
  const defaultBorder = theme.editorial ? theme.palette.text.secondary
    : theme.palette.border?.default ?? theme.palette.divider;

  return {
    display: "inline-flex",
    alignItems: "center",
    gap: theme.spacing(1),
    padding: theme.spacing(0.75, 2),
    borderRadius: theme.editorial ? editorialBorderRadius : 24,
    fontFamily: theme.editorial ? theme.typography.button.fontFamily : undefined,
    fontSize: "0.875rem",
    fontWeight: 600,
    lineHeight: 1.5,
    minHeight: theme.editorial ? 44 : undefined,
    [theme.breakpoints.down("sm")]: { minHeight: 44 },
    cursor: "pointer",
    backgroundColor: hasActiveFilters
      ? alpha(theme.palette.primary.main, 0.12)
      : theme.palette.background.paper,
    color: hasActiveFilters
      ? theme.palette.primary.main
      : theme.palette.text.primary,
    border: `${theme.editorial ? 1 : 1.5}px solid ${
      hasActiveFilters ? theme.palette.primary.main : defaultBorder
    }`,
    boxShadow: theme.editorial ? "none" :
      theme.palette.mode === "dark"
        ? `0 2px 8px ${alpha(theme.palette.common.black, 0.4)}`
        : `0 2px 6px ${alpha(theme.palette.primary.main, 0.06)}`,
    transition: theme.transitions.create(
      ["background-color", "border-color", "box-shadow", "transform", "color"],
      { duration: theme.transitions.duration.shorter }
    ),
    "&:hover": {
      transform: theme.editorial ? undefined : "translateY(-1px)",
      borderColor: theme.palette.primary.main,
      backgroundColor: alpha(
        theme.palette.primary.main,
        theme.palette.mode === "dark" ? 0.2 : 0.08
      ),
      boxShadow: theme.editorial ? "none" :
        theme.palette.mode === "dark"
          ? `0 4px 12px ${alpha(theme.palette.primary.main, 0.3)}`
          : `0 4px 12px ${alpha(theme.palette.primary.main, 0.15)}`,
    },
    "&:active": { transform: theme.editorial ? undefined : "translateY(0px)" },
  };
});

export const FilterBadge = styled("span")(({ theme }) => ({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  minWidth: "20px",
  height: "20px",
  padding: "0 6px",
  borderRadius: theme.editorial ? editorialBorderRadius : "10px",
  fontSize: "0.75rem",
  fontWeight: 700,
  backgroundColor: theme.palette.primary.main,
  color: theme.palette.primary.contrastText,
  marginLeft: "2px",
}));

export const FilterActionsContainer = styled(Box)(({ theme }) => ({
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  width: "100%",
  gap: theme.spacing(2),
  [theme.breakpoints.down("sm")]: {
    flexDirection: theme.editorial ? "column" : "column-reverse",
    gap: theme.spacing(1.5),
    "& button": {
      width: "100%",
    },
  },
}));

export const FilterRightActions = styled(Box)(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  gap: theme.spacing(2),
  [theme.breakpoints.down("sm")]: {
    width: "100%",
    gap: theme.spacing(1.5),
    flexDirection: theme.editorial ? "column" : "column-reverse",
    "& button": {
      flex: 1,
    },
  },
}));
