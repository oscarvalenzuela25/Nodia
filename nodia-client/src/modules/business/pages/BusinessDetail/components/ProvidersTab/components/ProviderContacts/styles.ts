import { Box, IconButton, TableContainer } from "@mui/material";
import { alpha, styled } from "@mui/material/styles";
import { compactTableFrame } from "@nodia/ui-preferences/theme";
import { clientEditorialTypography } from "../../../../../../../../theme/editorialTypography";

export const ContactWorkspace = styled("section")(({ theme }) => ({
  ...clientEditorialTypography,
  display: "grid",
  minWidth: 0,
  gap: theme.spacing(3),
  [theme.breakpoints.up("sm")]: { gap: theme.spacing(2) },
  fontFamily: "var(--nodia-editorial-body)",
}));

export const ContactToolbar = styled("header")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  alignItems: "end",
  gap: theme.spacing(1.5, 2),
  paddingBottom: theme.spacing(2),
  borderBlockEnd: `1px solid ${theme.palette.divider}`,
  "& > button": { minHeight: 44 },
  [theme.breakpoints.up("sm")]: { gridTemplateColumns: "minmax(0, 1fr) auto" },
}));

export const ContactHeading = styled("h2")(({ theme }) => ({
  margin: 0,
  fontFamily: "var(--nodia-editorial-display)",
  fontSize: "clamp(1.75rem, 1.375rem + 1.4vw, 2.5rem)",
  lineHeight: 1.08,
  fontWeight: 600,
  overflowWrap: "anywhere",
  "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 4 },
}));

export const ContactPanel = styled(Box)(({ theme }) => ({
  minWidth: 0,
  [theme.breakpoints.up("sm")]: compactTableFrame(theme),
}));

export const ContactChannel = styled("div")(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.spacing(0.5),
  minWidth: 0,
  "& > .MuiTypography-root": {
    overflowWrap: "anywhere",
    minWidth: 0,
    flex: "1 0 min(100%, 8rem)",
  },
}));

export const ContactActionButton = styled(IconButton)({
  width: 44,
  height: 44,
  flexShrink: 0,
});

export const ContactSchedule = styled("dl")(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(0.5),
  margin: 0,
  "& > div": {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1.2fr)",
    columnGap: theme.spacing(1),
    borderBlockEnd: `1px solid ${theme.palette.divider}`,
    paddingBlock: theme.spacing(0.5),
  },
  "& > div:last-child": { borderBlockEnd: 0 },
  "& dt, & dd": { minWidth: 0, margin: 0, overflowWrap: "anywhere" },
  "& dd": { textAlign: "end", fontVariantNumeric: "tabular-nums" },
  "& dd + dd": { gridColumn: "1 / -1", textAlign: "start" },
}));

export const ContactTableContainer = styled(TableContainer)(({ theme }) => {
  const thumb = alpha(
    theme.palette.mode === "dark" ? "#ffffff" : "#000000",
    0.2,
  );
  return {
    overflowX: "auto",
    "& .MuiTableCell-root": { verticalAlign: "top" },
    "& .MuiTableCell-root:last-child": { textAlign: "right" },
    scrollbarWidth: "thin",
    scrollbarColor: `${thumb} transparent`,
    "&::-webkit-scrollbar": { width: 6, height: 6 },
    "&::-webkit-scrollbar-track": { background: "transparent !important" },
    "&::-webkit-scrollbar-thumb": {
      backgroundColor: thumb,
      borderRadius: 9999,
      border: "none",
      "&:hover": {
        backgroundColor: alpha(
          theme.palette.mode === "dark" ? "#ffffff" : "#000000",
          0.35,
        ),
      },
    },
    "&::-webkit-scrollbar-button": {
      display: "none !important",
      width: 0,
      height: 0,
    },
  };
});
