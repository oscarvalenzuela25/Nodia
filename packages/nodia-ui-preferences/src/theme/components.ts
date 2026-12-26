import type { Theme, ThemeOptions } from "@mui/material/styles";
import { alpha } from "@mui/material/styles";
import { compactTableColors } from "./compactTables";

type Components = ThemeOptions["components"];

const buttonRoot = {
  boxShadow: "none",
  letterSpacing: 0,
  "&:hover": { boxShadow: "none" },
};

const menuPaperStyle = ({ theme }: { theme: Theme }) => ({
  boxShadow: `0 0 0 1px ${theme.palette.divider}, 0 10px 28px ${alpha(theme.palette.common.black, theme.palette.mode === "dark" ? 0.35 : 0.14)}`,
});
const menuListStyle = ({ theme }: { theme: Theme }) => ({ paddingInline: theme.spacing(0.5) });
const menuItemFocus = { "&.Mui-focusVisible": { outlineOffset: -2 } };
const tablePaginationRoot = ({ theme }: { theme: Theme }) => ({
  color: theme.palette.text.secondary,
  [theme.breakpoints.down("sm")]: { overflow: "visible" as const },
});

const components: Components = {
  MuiCssBaseline: {
    styleOverrides: (theme) => {
      const isDark = theme.palette.mode === "dark";
      const thumbColor = isDark ? alpha("#ffffff", 0.2) : alpha("#000000", 0.2);
      const thumbHoverColor = isDark
        ? alpha("#ffffff", 0.35)
        : alpha("#000000", 0.35);

      return {
        html: { colorScheme: theme.palette.mode },
        "[data-sileo-viewport]": { zIndex: theme.zIndex.snackbar },
        // Sileo calculates the animated SVG and title geometry on a 350px canvas.
        "@media (max-width: 365px)": {
          "[data-sileo-toast]": { zoom: 0.85 },
        },
        "*": {
          scrollbarWidth: "thin",
          scrollbarColor: `${thumbColor} transparent`,
          "&::-webkit-scrollbar": {
            width: "6px",
            height: "6px",
          },
          "&::-webkit-scrollbar-track": {
            background: "transparent !important",
          },
          "&::-webkit-scrollbar-thumb": {
            backgroundColor: thumbColor,
            borderRadius: "9999px",
            border: "none",
            "&:hover": {
              backgroundColor: thumbHoverColor,
            },
          },
          "&::-webkit-scrollbar-button": {
            display: "none !important",
            width: 0,
            height: 0,
          },
          "&::-webkit-scrollbar-corner": {
            background: "transparent !important",
          },
        },
      };
    },
  },
  MuiButtonBase: {
    styleOverrides: {
      root: {
        "&.Mui-focusVisible": {
          outline: "2px solid CanvasText",
          outlineOffset: 2,
        },
      },
    },
  },
  MuiButton: {
    styleOverrides: { root: buttonRoot },
  },
  MuiMenu: {
    styleOverrides: {
      paper: ({ theme }) => ({
        borderRadius: 12,
        ...menuPaperStyle({ theme }),
      }),
      list: menuListStyle,
    },
  },
  MuiMenuItem: {
    styleOverrides: {
      root: ({ theme }) => ({
        borderRadius: theme.shape.borderRadius,
        ...menuItemFocus,
      }),
    },
  },
  MuiTableHead: {
    styleOverrides: {
      root: ({ theme }) => ({
        backgroundColor: theme.palette.primary.main,
        "& .MuiTableCell-head": {
          backgroundColor: theme.palette.primary.main,
          color: theme.palette.primary.contrastText,
          fontWeight: 700,
        },
      }),
    },
  },
  MuiTableCell: {
    styleOverrides: {
      alignRight: { fontVariantNumeric: "tabular-nums" },
      head: ({ theme }) => ({
        backgroundColor: theme.palette.primary.main,
        color: theme.palette.primary.contrastText,
        fontWeight: 700,
      }),
    },
  },
  MuiTable: {
    styleOverrides: {
      root: {
        minWidth: 650,
      },
    },
  },
  MuiTablePagination: {
    styleOverrides: {
      root: tablePaginationRoot,
      toolbar: ({ theme, ownerState }) => ({
        [theme.breakpoints.down("sm")]: {
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          alignItems: "center",
          columnGap: theme.spacing(1),
          rowGap: 0,
          padding: theme.spacing(1.5, 2),
          // Force the row break while centering each pair independently.
          // The control order remains label, select, range, actions.
          "&::after": {
            content: '""',
            display:
              (ownerState.rowsPerPageOptions?.length ?? 2) > 1
                ? "block"
                : "none",
            order: 1,
            flex: "0 0 100%",
            height: theme.spacing(0.5),
          },
        },
      }),
      spacer: ({ theme }) => ({
        [theme.breakpoints.down("sm")]: { display: "none" },
      }),
      selectLabel: ({ theme }) => ({
        [theme.breakpoints.down("sm")]: {
          order: 0,
          margin: 0,
        },
      }),
      selectRoot: ({ theme }) => ({
        [theme.breakpoints.down("sm")]: {
          order: 0,
          margin: 0,
          minHeight: 44,
        },
      }),
      displayedRows: ({ theme }) => ({
        color: theme.palette.text.primary,
        fontVariantNumeric: "tabular-nums",
        [theme.breakpoints.down("sm")]: {
          order: 2,
          margin: 0,
          minWidth: 0,
          overflowWrap: "anywhere",
        },
      }),
      actions: ({ theme }) => ({
        [theme.breakpoints.down("sm")]: {
          order: 2,
          marginLeft: 0,
          "& button": { width: 44, height: 44 },
        },
      }),
    },
  },
  MuiTableContainer: {
    styleOverrides: {
      root: {
        maxWidth: "100%",
        overflowX: "auto",
      },
    },
  },
  MuiTableSortLabel: {
    styleOverrides: {
      root: {
        color: "inherit",
        "&:hover": {
          color: "inherit",
        },
        "&.Mui-active": {
          color: "inherit",
          "& .MuiTableSortLabel-icon": {
            color: "inherit !important",
          },
        },
      },
      icon: {
        color: "inherit !important",
      },
    },
  },
};

export const compactTableComponents: Components = {
  MuiTable: {
    styleOverrides: {
      root: ({ theme }) => {
        const { surface, divider, group } = compactTableColors(theme);
        return {
          minWidth: 650,
          backgroundColor: surface,
          border: `var(--nodia-table-frame-border, 1px solid ${divider})`,
          "& > tbody > tr > [scope='rowgroup']": {
            backgroundColor: group,
            color: theme.palette.text.primary,
            fontWeight: 600,
          },
        };
      },
    },
  },
  MuiTableHead: {
    styleOverrides: {
      root: ({ theme }) => ({
        backgroundColor: compactTableColors(theme).header,
      }),
    },
  },
  MuiTableCell: {
    styleOverrides: {
      root: ({ theme, ownerState }) => ({
        borderBottomColor: compactTableColors(theme).divider,
        verticalAlign: "middle",
        ...(ownerState.padding === "normal" && {
          paddingBlock: theme.spacing(ownerState.size === "small" ? 0.75 : 1.25),
        }),
      }),
      alignRight: { fontVariantNumeric: "tabular-nums" },
      head: ({ theme }) => ({
        backgroundColor: compactTableColors(theme).header,
        color: theme.palette.text.primary,
        fontSize: "0.8125rem",
        fontWeight: 600,
        lineHeight: 1.35,
      }),
      stickyHeader: ({ theme }) => ({
        backgroundColor: compactTableColors(theme).header,
      }),
    },
  },
  MuiTableContainer: {
    styleOverrides: {
      root: ({ theme }) => {
        const { surface, divider } = compactTableColors(theme);
        return {
          maxWidth: "100%",
          overflowX: "auto",
          boxSizing: "border-box",
          backgroundColor: surface,
          backgroundImage: "none",
          border: `var(--nodia-table-frame-border, 1px solid ${divider})`,
          borderRadius: 0,
          "& > .MuiTable-root": { border: 0 },
          "&:has(+ .MuiTablePagination-root)": {
            borderBlockEnd: 0,
            "& :where(.MuiTable-root > tbody:last-of-type > tr:last-of-type > .MuiTableCell-root)": {
              borderBottomWidth: 0,
            },
          },
        };
      },
    },
  },
  MuiTablePagination: {
    styleOverrides: {
      ...components?.MuiTablePagination?.styleOverrides,
      root: ({ theme }) => {
        const { surface, divider } = compactTableColors(theme);
        const frameBorder = `var(--nodia-table-frame-border, 1px solid ${divider})`;
        return {
          ...tablePaginationRoot({ theme }),
          ".MuiTableContainer-root + &": {
            backgroundColor: surface,
            borderInline: frameBorder,
            borderBlockStart: `1px solid ${divider}`,
            borderBlockEnd: frameBorder,
          },
        };
      },
    },
  },
};

export const editorialBorderRadius = 0;
const squareCorners = { borderRadius: editorialBorderRadius };

export const editorialComponents: Components = {
  ...components,
  MuiButton: {
    styleOverrides: { root: { ...buttonRoot, ...squareCorners } },
  },
  MuiDialog: {
    styleOverrides: {
      paper: ({ theme }) => ({
        ...squareCorners,
        border: `1px solid ${theme.palette.divider}`,
      }),
    },
  },
  MuiDrawer: { styleOverrides: { paper: squareCorners } },
  MuiPopover: { styleOverrides: { paper: squareCorners } },
  MuiMenu: {
    styleOverrides: {
      paper: (props) => ({ ...menuPaperStyle(props), ...squareCorners }),
      list: menuListStyle,
    },
  },
  MuiMenuItem: {
    styleOverrides: { root: { ...menuItemFocus, ...squareCorners } },
  },
  MuiAutocomplete: { styleOverrides: { paper: squareCorners, option: squareCorners } },
  MuiOutlinedInput: { styleOverrides: { root: squareCorners } },
  MuiAlert: { styleOverrides: { root: squareCorners } },
};

export default components;
