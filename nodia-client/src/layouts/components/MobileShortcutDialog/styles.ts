import { ListItemButton } from "@mui/material";
import { styled } from "@mui/material/styles";
import { editorialBorderRadius } from "@nodia/ui-preferences/theme";
import BaseModal from "../../../components/BaseModal";
import InputSearch from "../../../components/inputs/InputSearch";
import { clientEditorialTypography } from "../../../theme/editorialTypography";

export const ShortcutSheet = styled(BaseModal)(({ theme }) => ({
  ...(theme.editorial && {
    "& .MuiDialog-paper": {
      ...clientEditorialTypography,
      borderRadius: editorialBorderRadius,
      boxShadow: theme.shadows[12],
      "& > :first-child": {
        backgroundImage: "none",
        boxShadow: "none",
        borderBlockEnd: `1px solid ${theme.palette.divider}`,
      },
      "& h2": {
        fontFamily: "var(--nodia-editorial-display)",
        fontSize: "1.5rem",
        fontWeight: 600,
        letterSpacing: 0,
      },
    },
    "& .MuiDialogContent-root": { minHeight: 0, overscrollBehaviorY: "contain" },
    "& .MuiDialogActions-root": {
      backgroundColor: "transparent",
      boxShadow: "none",
      borderBlockStart: `1px solid ${theme.palette.divider}`,
    },
  }),
  [theme.breakpoints.down("sm")]: {
    "& .MuiDialog-container": { alignItems: "flex-end" },
    "& .MuiDialog-paper": {
      margin: 0, maxWidth: "100%", width: "100%", maxHeight: "min(85dvh, calc(100dvh - var(--nodia-keyboard-inset, 0px)))",
      borderRadius: theme.editorial ? editorialBorderRadius : `${theme.spacing(3)} ${theme.spacing(3)} 0 0`,
    },
    "& .MuiDialogActions-root": { paddingBottom: `calc(${theme.spacing(2)} + env(safe-area-inset-bottom, 0px))` },
  },
}));

export const ShortcutSearch = styled(InputSearch)(({ theme }) => theme.editorial ? {
  "& .MuiOutlinedInput-root": {
    borderRadius: editorialBorderRadius,
    minHeight: 44,
    "& fieldset": { borderColor: theme.palette.text.secondary },
    "& .MuiIconButton-root": { width: 44, height: 44 },
  },
  "& .MuiOutlinedInput-input::placeholder": { color: theme.palette.text.secondary, opacity: 1 },
} : {});

export const ShortcutOptionButton = styled(ListItemButton<"button">)(({ theme }) => ({
  width: "100%",
  minHeight: 52,
  ...(theme.editorial ? {
    borderBlockEnd: `1px solid ${theme.palette.divider}`,
    borderRadius: editorialBorderRadius,
    paddingInline: theme.spacing(1),
    "& .MuiListItemIcon-root": { minWidth: theme.spacing(4.5) },
    "&.Mui-focusVisible": {
      outline: `2px solid ${theme.palette.primary.main}`,
      outlineOffset: -2,
    },
    "@media (forced-colors: active)": { "&.Mui-focusVisible": { outlineColor: "Highlight" } },
  } : {
    borderRadius: theme.spacing(2),
    marginBottom: theme.spacing(1),
    border: `1px solid ${theme.palette.divider}`,
  }),
}));
