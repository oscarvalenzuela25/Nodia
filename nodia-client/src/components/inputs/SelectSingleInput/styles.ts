import {
  Box,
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

export const SelectTrigger = styled(Box, {
  shouldForwardProp: (prop) =>
    prop !== "isOpen" && prop !== "isError" && prop !== "isDisabled" && prop !== "compactAdornment",
})<{ isOpen?: boolean; isError?: boolean; isDisabled?: boolean; compactAdornment?: boolean }>(
  ({ theme, isOpen, isError, isDisabled, compactAdornment }) => {
    const defaultBorder = theme.editorial ? theme.palette.text.secondary :
      (theme.palette.border?.default ?? theme.palette.divider);
    let borderColor = defaultBorder;
    if (isError) {
      borderColor = theme.palette.error.main;
    } else if (isOpen) {
      borderColor = theme.palette.primary.main;
    }

    return {
      minHeight: "44px",
      minWidth: compactAdornment ? "44px" : undefined,
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      gap: compactAdornment ? theme.spacing(0.5) : undefined,
      padding: compactAdornment ? theme.spacing(0, 1) : "6px 12px",
      borderRadius: theme.editorial && !compactAdornment ? editorialBorderRadius :
        typeof theme.shape.borderRadius === "number"
          ? theme.shape.borderRadius * 1.5
          : 8,
      border: compactAdornment ? 0 : `1.5px solid ${borderColor}`,
      backgroundColor: compactAdornment ? "transparent" : theme.palette.background.paper,
      cursor: isDisabled ? "not-allowed" : "pointer",
      opacity: isDisabled ? 0.6 : 1,
      transition: theme.transitions.create(
        ["border-color", "box-shadow", "background-color"],
        { duration: theme.transitions.duration.shorter }
      ),
      boxShadow: isOpen && !compactAdornment
        ? `0 0 0 3px ${alpha(
            isError ? theme.palette.error.main : theme.palette.primary.main,
            0.15
          )}`
        : "none",
      "&:focus-visible": { outline: "2px solid CanvasText", outlineOffset: compactAdornment ? -3 : 2 },
      "&:hover": {
        backgroundColor: compactAdornment && !isDisabled
          ? alpha(theme.palette.action.active, theme.palette.action.hoverOpacity)
          : undefined,
        borderColor: isError
          ? theme.palette.error.main
          : isOpen
          ? theme.palette.primary.main
          : theme.editorial ? theme.palette.text.primary : theme.palette.text.secondary,
      },
    };
  }
);

export const ValueContainer = styled(Box)({
  display: "flex",
  alignItems: "center",
  flex: 1,
  minWidth: 0,
  overflow: "hidden",
});

export const ClearSelectionSlot = styled("span", {
  shouldForwardProp: (prop) => prop !== "fullSize",
})<{ fullSize: boolean }>(({ fullSize }) => {
  const size = fullSize ? 44 : 24;
  return {
    position: "relative",
    // Reserve only inline space for the clear button.
    inlineSize: size,
    blockSize: 0,
    "& > .MuiIconButton-root": {
      position: "absolute",
      insetBlockStart: 0,
      insetInlineStart: 0,
      transform: "translateY(-50%)",
      inlineSize: "100%",
      blockSize: size,
      padding: 0,
    },
  };
});

export const SelectedText = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.primary,
  fontSize: "0.875rem",
  fontWeight: 500,
  lineHeight: 1.5,
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
}));

export const PlaceholderText = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.disabled,
  fontSize: "0.875rem",
  lineHeight: 1.5,
}));

export const StyledPopover = styled(Popover)(({ theme, open }) => {
  const borderColor = theme.editorial ? theme.palette.divider : (theme.palette.border?.default ?? theme.palette.divider);

  return {
    // The backdrop stays mounted during the exit animation.
    pointerEvents: open ? undefined : "none",
    "& .MuiPaper-root": {
      ...(theme.editorial && editorialTypographyScope),
      borderRadius: theme.editorial ? undefined :
        typeof theme.shape.borderRadius === "number"
          ? theme.shape.borderRadius * 1.5
          : 8,
      boxShadow: theme.shadows[4],
      marginTop: "4px",
      border: `1px solid ${borderColor}`,
      maxHeight: "320px",
      display: "flex",
      flexDirection: "column",
      backgroundColor: theme.palette.background.paper,
    },
  };
});

export const SearchContainer = styled(Box)(({ theme }) => {
  const borderColor = theme.palette.border?.default ?? theme.palette.divider;

  return {
    padding: "8px 12px",
    borderBottom: `1px solid ${borderColor}`,
    position: "sticky",
    top: 0,
    backgroundColor: theme.palette.background.paper,
    zIndex: 1,
  };
});

export const SearchField = styled(TextField)(({ theme }) => ({
  "& .MuiOutlinedInput-root": {
    borderRadius: theme.editorial ? undefined :
      typeof theme.shape.borderRadius === "number"
        ? theme.shape.borderRadius
        : 6,
    fontSize: "0.875rem",
    backgroundColor:
      theme.palette.mode === "dark"
        ? "rgba(255, 255, 255, 0.05)"
        : "rgba(0, 0, 0, 0.03)",
    "& fieldset": {
      borderColor: theme.editorial ? theme.palette.text.secondary : "transparent",
    },
    "&:hover fieldset": {
      borderColor: theme.editorial ? theme.palette.primary.main : theme.palette.primary.light,
    },
    "&.Mui-focused fieldset": {
      borderColor: theme.palette.primary.main,
    },
  },
  "& .MuiOutlinedInput-input": {
    padding: "6px 8px",
    "&::placeholder": theme.editorial ? { color: theme.palette.text.secondary, opacity: 1 } : undefined,
  },
}));

export const OptionsList = styled(MenuList)({
  padding: "4px 0",
  overflowY: "auto",
  flex: 1,
});

export const StyledMenuItem = styled(MenuItem)(({ theme }) => ({
  padding: "8px 12px",
  fontSize: "0.875rem",
  gap: "8px",
  transition: theme.transitions.create(["background-color"], {
    duration: theme.transitions.duration.shorter,
  }),
  "&:hover": {
    backgroundColor: alpha(theme.palette.primary.main, 0.08),
  },
  "&.Mui-selected": {
    backgroundColor: alpha(theme.palette.primary.main, 0.12),
    fontWeight: 600,
    color: theme.palette.primary.main,
    "&:hover": {
      backgroundColor: alpha(theme.palette.primary.main, 0.18),
    },
  },
}));

export const HelperTypography = styled(Typography, {
  shouldForwardProp: (prop) => prop !== "isError",
})<{ isError?: boolean }>(({ theme, isError }) => ({
  ...theme.typography.caption,
  color: isError ? theme.palette.error.main : theme.palette.text.secondary,
  marginLeft: "4px",
  marginTop: "2px",
}));
