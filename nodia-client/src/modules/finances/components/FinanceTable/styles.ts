import { Box, Button, TableContainer, TablePagination } from "@mui/material";
import { alpha, styled } from "@mui/material/styles";
import { compactTableColors, compactTableFrame } from "@nodia/ui-preferences/theme";
import { TABLE_PANEL_RADIUS } from "../../../../theme/tablePanel";

export const TableHeading = styled(Box)(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  flexWrap: "wrap",
  gap: theme.spacing(1, 2),
  [theme.breakpoints.down("sm")]: {
    alignItems: "stretch",
    flexDirection: "column",
    "& > button": { minHeight: 44 },
  },
}));

export const TableTopBar = styled(Box)(({ theme }) => ({
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: theme.spacing(2),
  flexWrap: "wrap",
  [theme.breakpoints.down("sm")]: {
    flexDirection: "column",
    alignItems: "stretch",
    "& > *, & button": { width: "100%" },
  },
}));

export const CreateButton = styled(Button)(({ theme }) => ({
  flexShrink: 0,
  minHeight: 44,
  color: theme.palette.primary.contrastText,
}));

export const TablePanel = styled(Box)(({ theme }) => ({
  position: "relative",
  minWidth: 0,
  "&:focus-visible": { outline: "2px solid CanvasText", outlineOffset: 2 },
  "&:not([data-card-layout])": compactTableFrame(theme),
  "&[data-card-layout]": theme.editorial ? {
    borderBlockStart: `1px solid ${theme.palette.divider}`,
  } : {
    border: `1px solid ${theme.palette.border?.default ?? theme.palette.divider}`,
    borderRadius: TABLE_PANEL_RADIUS,
    overflow: "hidden",
    backgroundColor: theme.palette.background.paper,
    boxShadow: theme.shadows[2],
  },
}));

export const ResponsivePagination = styled(TablePagination)<{
  component: "div";
}>({});

export const ScrollContainer = styled(TableContainer)(({ theme }) => {
  const { surface, header, divider } = compactTableColors(theme);
  const thumb = alpha(
    theme.palette.mode === "dark" ? "#ffffff" : "#000000",
    0.2,
  );
  return {
    overflowX: "auto",
    "&:focus-visible": {
      outline: "2px solid CanvasText",
      outlineOffset: -2,
    },
    ...(theme.editorial && {
      "& .MuiTableCell-root": {
        verticalAlign: "middle",
        fontVariantNumeric: "tabular-nums",
      },
      "& .MuiTableCell-root[data-finance-actions]": {
        position: "sticky",
        insetInlineEnd: 0,
        borderInlineStart: `1px solid ${divider}`,
        backgroundColor: surface,
        zIndex: 1,
        whiteSpace: "nowrap",
        "&.MuiTableCell-head": { backgroundColor: header },
      },
    }),
    scrollbarWidth: "thin",
    scrollbarColor: `${thumb} transparent`,
    "&::-webkit-scrollbar": { width: 6, height: 6 },
    "&::-webkit-scrollbar-track": { background: "transparent !important" },
    "&::-webkit-scrollbar-button": {
      display: "none !important",
      width: 0,
      height: 0,
    },
    "&::-webkit-scrollbar-thumb": {
      background: thumb,
      borderRadius: 9999,
      border: "none",
      "&:hover": {
        background: alpha(
          theme.palette.mode === "dark" ? "#ffffff" : "#000000",
          0.35,
        ),
      },
    },
  };
});
