import { Box, Button, TableCell, TableContainer, TablePagination } from "@mui/material";
import { alpha, styled } from "@mui/material/styles";
import { TABLE_PANEL_RADIUS } from "../../../../theme/tablePanel";

export const TableTopBar = styled(Box)(({ theme }) => ({
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: theme.spacing(2),
  marginBottom: theme.spacing(2.5),
  flexWrap: "wrap",
  [theme.breakpoints.down("sm")]: {
    flexDirection: "column",
    alignItems: "stretch",
    "& > *, & button": { width: "100%" },
  },
}));

export const CreateButton = styled(Button)(({ theme }) => ({
  minHeight: 44,
  borderRadius: theme.editorial ? 0 :
    typeof theme.shape.borderRadius === "number"
      ? theme.shape.borderRadius * 2
      : theme.shape.borderRadius,
  color: theme.palette.primary.contrastText,
}));

export const TablePanel = styled(Box)(({ theme }) => ({
  position: "relative",
  minWidth: 0,
  ...(theme.editorial ? {
    borderBlock: `1px solid ${theme.palette.divider}`,
    backgroundColor: "transparent",
  } : {
    border: `1px solid ${theme.palette.border?.default ?? theme.palette.divider}`,
    borderRadius: TABLE_PANEL_RADIUS,
    backgroundColor: theme.palette.background.paper,
    boxShadow: theme.shadows[2],
  }),
  overflow: "hidden",
}));

export const TableHeading = styled("h2")(({ theme }) => ({
  ...theme.typography.h6,
  fontFamily: theme.editorial ? "var(--nodia-editorial-display)" : undefined,
  fontSize: theme.editorial ? "1.5rem" : theme.typography.h6.fontSize,
  fontWeight: theme.editorial ? 600 : theme.typography.h6.fontWeight,
  margin: theme.spacing(0, 0, 2),
  overflowWrap: "anywhere",
}));

export const RowActionsCell = styled(TableCell)(({ theme }) => ({
  ...(theme.editorial && {
    position: "sticky",
    insetInlineEnd: 0,
    zIndex: 1,
    backgroundColor: theme.palette.background.paper,
    borderInlineStart: `1px solid ${theme.palette.divider}`,
  }),
}));

export const ResponsivePagination = styled(TablePagination)<{
  component: "div";
}>({});

export const ScrollContainer = styled(TableContainer)(({ theme }) => {
  const thumb = alpha(
    theme.palette.mode === "dark" ? "#ffffff" : "#000000",
    0.2,
  );
  return {
    overflowX: "auto",
    "&:focus-visible": {
      outline: `2px solid ${theme.palette.primary.main}`,
      outlineOffset: -2,
    },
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
