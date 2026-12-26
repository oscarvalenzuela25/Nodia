import { Button, IconButton } from "@mui/material";
import { alpha, styled } from "@mui/material/styles";

export type FlashcardCollectionView = "list" | "grid";

export const CollectionItems = styled("ul", {
  shouldForwardProp: prop => prop !== "mode",
})<{ mode: FlashcardCollectionView }>(({ theme, mode }) => ({
  display: "grid",
  inlineSize: "100%",
  minInlineSize: 0,
  margin: 0,
  padding: 0,
  listStyle: "none",
  gap: theme.spacing(mode === "grid" ? 1.5 : 0.75),
  ...(mode === "grid" && {
    gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, max(9.75rem, 23%)), 1fr))",
  }),
}));

export const CollectionCell = styled("li")({
  minInlineSize: 0,
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  "& > *": { gridArea: "1 / 1" },
});

export const CollectionButton = styled(Button, {
  shouldForwardProp: prop => prop !== "mode",
})<{ mode: FlashcardCollectionView }>(({ theme, mode }) => ({
  display: "flex",
  gap: theme.spacing(1.25),
  justifyContent: "flex-start",
  alignItems: "center",
  minInlineSize: 0,
  minBlockSize: 52,
  padding: theme.spacing(1, 6, 1, 1.5),
  textAlign: "start",
  textTransform: "none",
  color: theme.palette.text.primary,
  backgroundColor: theme.palette.background.default,
  borderColor: theme.palette.divider,
  borderRadius: theme.editorial ? 0 : theme.spacing(1.5),
  ...(theme.editorial && mode === "list" && {
    borderWidth: "0 0 1px",
    backgroundColor: "transparent",
  }),
  "&:hover": {
    borderColor: alpha(theme.palette.primary.main, 0.5),
    backgroundColor: alpha(theme.palette.primary.main, theme.palette.action.hoverOpacity),
  },
  "&.Mui-focusVisible": { outline: "2px solid", outlineColor: theme.palette.primary.main, outlineOffset: -2 },
  ...(mode === "grid" && {
    flexDirection: "column",
    alignItems: "stretch",
    minBlockSize: "8.25rem",
    padding: theme.spacing(1.5),
  }),
}));

export const CollectionRowText = styled("span")({
  display: "grid",
  alignContent: "start",
  flex: 1,
  minInlineSize: 0,
  overflowWrap: "anywhere",
});

export const CollectionRowMark = styled("span")(({ theme }) => ({
  position: "relative",
  display: "inline-grid",
  placeItems: "center",
  flexShrink: 0,
  inlineSize: 28,
  blockSize: 28,
  overflow: "hidden",
  borderRadius: theme.spacing(0.875),
  color: theme.palette.primary.main,
  backgroundColor: alpha(theme.palette.primary.main, 0.14),
  "& > .MuiSvgIcon-root": { fontSize: theme.typography.pxToRem(16) },
  "& > img": {
    position: "absolute",
    inset: 0,
    inlineSize: "100%",
    blockSize: "100%",
    objectFit: "cover",
  },
}));

export const CollectionSnippet = styled("span")({
  display: "-webkit-box",
  WebkitBoxOrient: "vertical",
  WebkitLineClamp: 3,
  lineClamp: 3,
  minInlineSize: 0,
  overflow: "hidden",
  overflowWrap: "anywhere",
  whiteSpace: "normal",
});

export const CollectionAction = styled(IconButton)(({ theme }) => ({
  inlineSize: 44,
  blockSize: 44,
  color: theme.palette.text.secondary,
  borderRadius: theme.editorial ? 0 : theme.spacing(1.25),
  "&:hover, &.Mui-focusVisible, &[aria-expanded='true']": { color: theme.palette.text.primary },
  "&.Mui-focusVisible": { outline: "2px solid", outlineColor: theme.palette.primary.main, outlineOffset: -2 },
}));

export const CollectionActionSlot = styled("span", {
  shouldForwardProp: prop => prop !== "mode",
})<{ mode: FlashcardCollectionView }>(({ theme, mode }) => ({
  display: "inline-flex",
  zIndex: 1,
  alignSelf: mode === "grid" ? "start" : "center",
  justifySelf: "end",
  marginBlockStart: mode === "grid" ? theme.spacing(0.25) : 0,
  marginInlineEnd: theme.spacing(0.25),
}));
