import { type Theme } from "@mui/material/styles";

export function tourStyles(theme: Theme) {
  return {
    ".driver-popover.nodia-editor-tour": {
      color: theme.palette.text.primary,
      fontFamily: theme.typography.fontFamily,
      minInlineSize: 0,
      inlineSize: "min(22rem, calc(100vw - 24px))",
      maxInlineSize: "none",
      padding: theme.spacing(2),
      borderRadius: theme.spacing(2),
      border: `1px solid ${theme.palette.divider}`,
      backgroundColor: theme.palette.background.paper,
      boxShadow: theme.shadows[12],
      "& .driver-popover-title": {
        fontSize: "1.125rem",
        fontWeight: 750,
        lineHeight: 1.3,
        paddingInlineEnd: 36,
        textWrap: "balance",
      },
      "& .driver-popover-description": {
        color: theme.palette.text.secondary,
        lineHeight: 1.55,
        marginBlockStart: theme.spacing(1),
      },
      "& .driver-popover-close-btn": {
        insetInlineEnd: 3,
        insetBlockStart: 3,
        inlineSize: 44,
        blockSize: 44,
        borderRadius: theme.spacing(1),
        color: theme.palette.text.secondary,
        fontSize: "1.5rem",
        "&:hover": { color: theme.palette.text.primary, backgroundColor: theme.palette.action.hover },
      },
      "& .driver-popover-footer": {
        flexWrap: "wrap",
        gap: theme.spacing(1),
        marginBlockStart: theme.spacing(1.5),
      },
      "& .driver-popover-progress-text": {
        color: theme.palette.text.secondary,
        fontSize: "0.8125rem",
      },
      "& .driver-popover-footer-btn": {
        minBlockSize: 44,
        paddingInline: theme.spacing(1.25),
        borderRadius: theme.spacing(1),
        fontSize: "0.875rem",
        fontWeight: 650,
        color: theme.palette.text.primary,
        borderColor: theme.palette.divider,
        backgroundColor: "transparent",
        "&:hover": { backgroundColor: theme.palette.action.hover },
      },
      "& .driver-popover-next-btn:not(.driver-popover-btn-disabled)": {
        color: theme.palette.primary.contrastText,
        borderColor: theme.palette.primary.main,
        backgroundColor: theme.palette.primary.main,
        "&:hover": { backgroundColor: theme.palette.primary.dark },
      },
      "& button:focus-visible": {
        outline: `2px solid ${theme.palette.primary.main}`,
        outlineOffset: 2,
      },
      "& .driver-popover-arrow-side-top": { borderBlockStartColor: theme.palette.background.paper },
      "& .driver-popover-arrow-side-bottom": { borderBlockEndColor: theme.palette.background.paper },
      "& .driver-popover-arrow-side-left": { borderInlineStartColor: theme.palette.background.paper },
      "& .driver-popover-arrow-side-right": { borderInlineEndColor: theme.palette.background.paper },
    },
  };
}
