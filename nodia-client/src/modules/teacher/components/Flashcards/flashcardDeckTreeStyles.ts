import { Button, IconButton } from "@mui/material";
import { alpha, styled } from "@mui/material/styles";
import { FlashcardPanel } from "./styles";

export const LibraryTreePanel = styled(FlashcardPanel)(({ theme }) => ({
  container: "flashcard-tree / inline-size",
  ...(theme.editorial && {
    padding: 0,
    border: 0,
    borderRadius: 0,
    backgroundColor: "transparent",
    [theme.breakpoints.up("md")]: {
      paddingInlineEnd: theme.spacing(1.5),
      borderInlineEnd: `1px solid ${theme.palette.divider}`,
    },
  }),
}));

export const CompactTreeTrigger = styled(Button)(({ theme }) => ({
  justifyContent: "space-between",
  textAlign: "start",
  textTransform: "none",
  minHeight: 44,
  color: theme.palette.text.primary,
  borderColor: theme.palette.divider,
  ...(theme.editorial && { borderRadius: 0 }),
  [theme.breakpoints.up("md")]: { display: "none" },
}));

export const TreeFilters = styled("div")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: theme.spacing(1),
  "& > *": { minWidth: 0 },
  "@container flashcard-tree (min-width: 21rem)": {
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  },
}));

export const TreeList = styled("ul")(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(0.75),
  minWidth: 0,
  margin: 0,
  padding: 0,
  listStyle: "none",
}));

export const SetGroup = styled("li")({ minWidth: 0 });

export const SetBranch = styled(TreeList)(({ theme }) => ({
  "--branch-indent": theme.spacing(1.5),
  gap: theme.spacing(0.25),
  marginInlineStart: theme.spacing(2),
  "& > li": {
    position: "relative",
    minWidth: 0,
    paddingInlineStart: "var(--branch-indent)",
  },
  "& > li::before, & > li::after": {
    content: '""',
    position: "absolute",
    insetInlineStart: 0,
    pointerEvents: "none",
  },
  "& > li::before": {
    insetBlock: 0,
    borderInlineStart: "1px solid " + theme.palette.divider,
  },
  "& > li::after": {
    inlineSize: "var(--branch-indent)",
    insetBlockStart: "50%",
    borderBlockStart: "1px solid " + theme.palette.divider,
  },
  "& > li:last-child::before": { insetBlockEnd: "50%" },
  "@media (any-pointer: coarse)": {
    marginInlineStart: theme.spacing(2.75),
  },
}));

export const OpenDeckCollection = styled(Button)(({ theme }) => ({
  minHeight: 44,
  marginInlineStart: theme.spacing(2),
  paddingInline: theme.spacing(1.5),
  textTransform: "none",
  borderColor: "transparent",
}));

export const TreeRow = styled("div")(({ theme }) => ({
  "--tree-action-size": theme.spacing(4),
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  minWidth: 0,
  "& > *": { gridArea: "1 / 1" },
  "& > .MuiButton-root": {
    minHeight: 44,
    gap: theme.spacing(1),
    padding: theme.spacing(0.75, 1),
  },
  "&[data-parent-row] > .MuiButton-root": {
    paddingInlineStart: "calc(var(--tree-action-size) + " + theme.spacing(0.5) + ")",
  },
  "&[data-remove-row] > .MuiButton-root": {
    paddingInlineEnd: "calc(var(--tree-action-size) + " + theme.spacing(0.5) + ")",
  },
  "& > .MuiIconButton-root": {
    inlineSize: "var(--tree-action-size)",
    alignSelf: "center",
    justifySelf: "end",
    zIndex: 1,
  },
  "& > [data-tree-expand]": { justifySelf: "start" },
  "@media (any-pointer: coarse)": { "--tree-action-size": theme.spacing(5.5) },
}));

export const TreeName = styled("span")({
  minWidth: 0,
  flex: 1,
  overflowWrap: "anywhere",
  display: "grid",
});

export const TreeIconButton = styled(IconButton)(({ theme }) => ({
  flexShrink: 0,
  inlineSize: 32,
  blockSize: 36,
  color: theme.palette.text.secondary,
  "@media (any-pointer: coarse)": {
    inlineSize: 44,
    blockSize: 44,
  },
  "&.Mui-focusVisible": {
    outline: "2px solid " + theme.palette.primary.main,
    outlineOffset: -2,
  },
}));

export const TreeTrash = styled(TreeIconButton)(({ theme }) => ({
  "&:hover, &.Mui-focusVisible": {
    color: theme.palette.error.main,
    backgroundColor: alpha(theme.palette.error.main, theme.palette.action.hoverOpacity),
  },
}));

export const LibraryMark = styled("span")(({ theme }) => ({
  display: "inline-grid",
  placeItems: "center",
  inlineSize: 28,
  blockSize: 28,
  flex: "0 0 28px",
  borderRadius: theme.spacing(0.875),
  color: theme.palette.success.main,
  backgroundColor: alpha(theme.palette.success.main, 0.13),
  fontSize: theme.typography.pxToRem(16),
  "&[data-kind='set']": {
    color: theme.palette.warning.main,
    backgroundColor: alpha(theme.palette.warning.main, 0.14),
  },
  "&[data-kind='deck']": {
    color: theme.palette.primary.main,
    backgroundColor: alpha(theme.palette.primary.main, 0.15),
  },
}));

export const PageControls = styled("div")({
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
});
