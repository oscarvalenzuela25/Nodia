import {
  Box,
  ButtonBase,
  Typography,
  Popover,
  MenuItem,
  TextField,
  MenuList,
} from "@mui/material";
import { styled, alpha } from "@mui/material/styles";
import { editorialBorderRadius, editorialTypographyScope } from "@nodia/ui-preferences/theme";

export const SelectContainer = styled(Box, {
  shouldForwardProp: (prop) => prop !== "fullWidth",
})<{ fullWidth?: boolean }>(({ fullWidth }) => ({
  display: "flex",
  flexDirection: "column",
  minWidth: 0,
  width: fullWidth ? "100%" : "auto",
  gap: "6px",
}));

export const LabelTypography = styled("label")<{ required?: boolean }>(
  ({ theme }) => ({
    ...theme.typography.body2,
    fontWeight: 600,
    color: theme.palette.text.primary,
    fontSize: "0.875rem",
    userSelect: "none",
    display: "block",
  })
);

export const RequiredStar = styled("span")(({ theme }) => ({
  color: theme.palette.error.main,
  marginLeft: "2px",
}));

export const SelectFrame = styled(Box, {
  shouldForwardProp: (prop) =>
    prop !== "isOpen" && prop !== "isError" && prop !== "isDisabled",
})<{ isOpen?: boolean; isError?: boolean; isDisabled?: boolean }>(
  ({ theme, isOpen, isError, isDisabled }) => {
    const defaultBorder = theme.editorial ? theme.palette.text.secondary
      : theme.palette.border?.default ?? theme.palette.divider;
    let borderColor = defaultBorder;
    if (isError) {
      borderColor = theme.palette.error.main;
    } else if (isOpen) {
      borderColor = theme.palette.primary.main;
    }

    return {
      position: "relative",
      minHeight: "44px",
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      padding: "6px 12px",
      borderRadius: theme.editorial ? editorialBorderRadius :
        typeof theme.shape.borderRadius === "number"
          ? theme.shape.borderRadius * 1.5
          : 8,
      border: `1.5px solid ${borderColor}`,
      backgroundColor: theme.palette.background.paper,
      cursor: isDisabled ? "not-allowed" : "pointer",
      opacity: isDisabled ? 0.6 : 1,
      transition: theme.transitions.create(
        ["border-color", "box-shadow", "background-color"],
        { duration: theme.transitions.duration.shorter }
      ),
      boxShadow: isOpen
        ? `0 0 0 3px ${alpha(
            isError ? theme.palette.error.main : theme.palette.primary.main,
            0.15
          )}`
        : "none",
      "&:hover": {
        borderColor: isError
          ? theme.palette.error.main
          : isOpen
          ? theme.palette.primary.main
          : theme.palette.text.secondary,
      },
    };
  }
);

export const SelectTrigger = styled(ButtonBase)({
  position: "absolute",
  inset: 0,
  borderRadius: "inherit",
});

export const SelectedChipsContainer = styled(Box)({
  display: "flex",
  flexWrap: "wrap",
  gap: "4px",
  flex: 1,
  minWidth: 0,
  alignItems: "center",
  pointerEvents: "none",
  "& .MuiChip-deleteIcon": { pointerEvents: "auto" },
});

export const PlaceholderText = styled(Typography)(({ theme }) => ({
  color: theme.editorial ? theme.palette.text.secondary : theme.palette.text.disabled,
  fontSize: "0.875rem",
  lineHeight: 1.5,
}));

export const StyledPopover = styled(Popover)(({ theme, open }) => {
  const borderColor = theme.palette.border?.default ?? theme.palette.divider;

  return {
    // The backdrop stays mounted during the exit animation.
    pointerEvents: open ? undefined : "none",
    "& .MuiPopover-paper": {
      ...(theme.editorial && editorialTypographyScope),
      borderRadius: theme.editorial ? undefined :
        typeof theme.shape.borderRadius === "number"
          ? theme.shape.borderRadius * 1.5
          : 8,
      boxShadow: theme.editorial ? theme.shadows[4] :
        theme.palette.mode === "dark"
          ? `0 12px 28px -6px ${alpha(
              theme.palette.common.black,
              0.7
            )}, 0 0 0 1px ${borderColor}`
          : `0 12px 28px -6px ${alpha(
              theme.palette.primary.main,
              0.15
            )}, 0 0 0 1px ${borderColor}`,
      backgroundColor: theme.palette.background.paper,
      border: theme.editorial ? `1px solid ${theme.palette.divider}` : undefined,
      marginTop: theme.spacing(0.75),
      maxHeight: theme.editorial
        ? "min(300px, calc(100dvh - var(--nodia-keyboard-inset, 0px) - 32px))"
        : "300px",
      display: "flex",
      flexDirection: "column",
      overflow: "hidden",
    },
  };
});

export const SearchContainer = styled(Box)(({ theme }) => ({
  padding: theme.spacing(1, 1.5),
  borderBottom: `1px solid ${theme.palette.divider}`,
  position: "sticky",
  top: 0,
  backgroundColor: theme.palette.background.paper,
  zIndex: 1,
  display: "flex",
  alignItems: "center",
  gap: theme.spacing(1),
  ...(theme.editorial && {
    [theme.breakpoints.down("sm")]: {
      "& .MuiCheckbox-root, & .MuiIconButton-root": { minWidth: 44, minHeight: 44 },
    },
  }),
}));

export const SearchField = styled(TextField)(({ theme }) => {
  const borderColor = theme.editorial ? theme.palette.text.secondary
    : theme.palette.border?.default ?? theme.palette.divider;

  return {
    flex: 1,
    minWidth: 0,
    "& .MuiOutlinedInput-root": {
      borderRadius: theme.editorial ? undefined :
        typeof theme.shape.borderRadius === "number"
          ? theme.shape.borderRadius
          : 6,
      fontSize: "0.875rem",
      backgroundColor:
        theme.palette.mode === "dark"
          ? alpha(theme.palette.common.white, 0.04)
          : alpha(theme.palette.common.black, 0.02),
      "& fieldset": {
        borderColor,
      },
      "&:hover fieldset": {
        borderColor: theme.palette.primary.light,
      },
      "&.Mui-focused fieldset": {
        borderColor: theme.palette.primary.main,
      },
    },
    "& .MuiOutlinedInput-input": {
      padding: "6px 8px",
      "&::placeholder": theme.editorial ? { color: theme.palette.text.secondary, opacity: 1 } : undefined,
    },
  };
});

export const OptionsList = styled(MenuList)({
  overflowY: "auto",
  flex: 1,
  padding: "4px 0",
  maxHeight: "220px",
});

export const StyledMenuItem = styled(MenuItem)(({ theme }) => ({
  padding: theme.spacing(0.75, 1.5),
  gap: theme.spacing(1),
  fontSize: "0.875rem",
  ...(theme.editorial && {
    minHeight: 44,
    "& .MuiListItemText-root": { minWidth: 0 },
    "& .MuiListItemText-primary": { whiteSpace: "normal", overflowWrap: "anywhere" },
  }),
  transition: theme.transitions.create(["background-color"], {
    duration: theme.transitions.duration.shorter,
  }),
  "&:hover": {
    backgroundColor:
      theme.palette.mode === "dark"
        ? alpha(theme.palette.common.white, 0.06)
        : alpha(theme.palette.primary.main, 0.08),
  },
  "&.Mui-selected": {
    backgroundColor:
      theme.palette.mode === "dark"
        ? alpha(theme.palette.primary.main, 0.15)
        : alpha(theme.palette.primary.main, 0.12),
    "&:hover": {
      backgroundColor:
        theme.palette.mode === "dark"
          ? alpha(theme.palette.primary.main, 0.22)
          : alpha(theme.palette.primary.main, 0.18),
    },
  },
}));

export const HelperTypography = styled(Typography, {
  shouldForwardProp: (prop) => prop !== "isError",
})<{ isError?: boolean }>(({ theme, isError }) => ({
  ...theme.typography.caption,
  color: isError ? theme.palette.error.main : theme.palette.text.secondary,
  fontSize: "0.75rem",
  marginTop: "2px",
}));
