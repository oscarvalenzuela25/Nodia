import { IconButton, Tabs } from "@mui/material";
import { alpha, styled } from "@mui/material/styles";

export const LanguageTabsFrame = styled("div")({
  position: "relative",
  width: "fit-content",
  minWidth: 0,
  "&[data-removable=true]": {
    width: "min(100%, 16rem)",
    "& .MuiTab-root": { flex: "1 1 0", paddingInlineEnd: 34 },
  },
});

export const LanguageTabList = styled(Tabs)(({ theme }) => ({
  minHeight: 44,
  minWidth: 0,
  "& .MuiTab-root": {
    minHeight: 44,
    minWidth: 0,
    paddingInline: theme.spacing(1.5),
    textTransform: "none",
    "&.Mui-focusVisible": {
      outline: `2px solid ${theme.palette.primary.main}`,
      outlineOffset: -2,
    },
  },
}));

export const RemoveLanguageRow = styled("div")({
  position: "absolute",
  inset: 0,
  display: "grid",
  gridAutoFlow: "column",
  gridAutoColumns: "1fr",
  pointerEvents: "none",
});

export const RemoveLanguage = styled(IconButton)(({ theme }) => ({
  justifySelf: "end",
  alignSelf: "start",
  pointerEvents: "auto",
  padding: 0,
  width: 26,
  height: 26,
  color: theme.palette.text.secondary,
  "& .MuiSvgIcon-root": { fontSize: 15 },
  "&:hover": { color: theme.palette.error.main, backgroundColor: alpha(theme.palette.error.main, 0.1) },
  "&.Mui-focusVisible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: -2 },
  "@media (pointer: coarse)": { width: 32, height: 32 },
}));
