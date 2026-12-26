import { Alert, styled } from "@mui/material";
import { alpha } from "@mui/material/styles";

export const ListEditorFields = styled("form")(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(2),
  minWidth: 0,
  "& .MuiOutlinedInput-root": { minHeight: 44 },
}));

export const ListEditorItems = styled("ol")(({ theme }) => {
  const dark = theme.palette.mode === "dark";
  const thumb = dark ? "#fff" : "#000";
  return {
    listStyle: "none",
    margin: 0,
    paddingInline: theme.spacing(0.25),
    paddingBlock: 0,
    maxHeight: "clamp(9rem, 40dvh, 19rem)",
    overflowY: "auto",
    overscrollBehaviorY: "contain",
    scrollPaddingBlock: theme.spacing(1),
    scrollbarWidth: "thin",
    scrollbarColor: `${alpha(thumb, 0.2)} transparent`,
    "&::-webkit-scrollbar": { width: 6, height: 6 },
    "&::-webkit-scrollbar-track": { background: "transparent !important" },
    "&::-webkit-scrollbar-button": { display: "none !important", width: 0, height: 0 },
    "&::-webkit-scrollbar-thumb": {
      background: alpha(thumb, 0.2),
      borderRadius: 9999,
      "&:hover": { background: alpha(thumb, 0.35) },
    },
    "&:focus-visible": {
      outline: `2px solid ${theme.palette.primary.main}`,
      outlineOffset: 1,
    },
  };
});

export const ListEditorItem = styled("li")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) 44px",
  alignItems: "start",
  gap: theme.spacing(1, 1.5),
  paddingBlock: theme.spacing(1.25),
  minWidth: 0,
  borderBlockStart: `1px solid ${theme.palette.divider}`,
  "& [data-list-item-identity]": {
    gridColumn: "1 / -1",
    minWidth: 0,
    overflowWrap: "anywhere",
  },
  "& input": { textAlign: "end", fontVariantNumeric: "tabular-nums" },
  "& [data-list-item-remove]": { marginBlockStart: "calc(1.5em + 6px)" },
  [theme.breakpoints.up("sm")]: {
    gridTemplateColumns: "minmax(0, 1fr) minmax(8rem, 10rem) 44px",
    "& [data-list-item-identity]": { gridColumn: "auto" },
  },
}));

export const ListEditorNotice = styled(Alert)(({ theme }) => ({
  [theme.breakpoints.down("sm")]: {
    flexWrap: "wrap",
    "& .MuiAlert-action": {
      width: "100%",
      margin: 0,
      padding: 0,
      "& .MuiButton-root": { width: "100%" },
    },
  },
}));
