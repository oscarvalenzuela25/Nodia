import { alpha, styled } from "@mui/material/styles";

export const CoverFrame = styled("div")(({ theme }) => ({
  display: "grid",
  placeItems: "center",
  aspectRatio: "4 / 3",
  overflow: "hidden",
  minWidth: 0,
  background: alpha(theme.palette.text.primary, 0.035),
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: theme.editorial ? 0 : theme.spacing(1.5),
  ...(theme.editorial && {
    "&:focus-visible": { outline: `2px solid ${theme.palette.text.primary}`, outlineOffset: 3 },
  }),
  "& img": {
    display: "block",
    width: "100%",
    height: "100%",
    objectFit: "contain",
    gridArea: "1 / 1",
    minWidth: 0,
    minHeight: 0,
  },
}));

export const GalleryThumbnails = styled("ul")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "repeat(auto-fill, minmax(52px, 1fr))",
  gap: theme.spacing(1),
  padding: 0,
  margin: 0,
  listStyle: "none",
}));

export const GalleryThumbnail = styled("li")(({ theme }) => ({
  minWidth: 0,
  "& button": {
    display: "block",
    width: "100%",
    background: theme.palette.action.hover,
    border: `2px solid ${theme.palette.divider}`,
    borderRadius: theme.editorial ? 0 : theme.spacing(1),
    aspectRatio: "1",
    minHeight: 44,
    overflow: "hidden",
  },
  "& button[aria-pressed='true']": { borderColor: theme.palette.primary.main },
  "& button:focus-visible, & button.Mui-focusVisible": {
    outline: `2px solid ${theme.palette.text.primary}`, outlineOffset: theme.editorial ? 3 : 2,
  },
  "& img": { display: "block", width: "100%", height: "100%", objectFit: "cover" },
  "& [data-gallery-number]": {
    position: "absolute", insetBlockEnd: 2, insetInlineStart: 2,
    borderRadius: theme.editorial ? 0 : theme.spacing(0.75), paddingInline: theme.spacing(0.5),
    background: theme.palette.background.paper, color: theme.palette.text.primary,
    fontSize: theme.typography.pxToRem(11), fontWeight: 700,
    fontVariantNumeric: "tabular-nums",
  },
  "& [data-gallery-current]": {
    position: "absolute",
    insetBlockStart: 2,
    insetInlineEnd: 2,
    padding: theme.spacing(0.25),
    display: "grid",
    placeItems: "center",
    background: theme.palette.primary.main,
    color: theme.palette.primary.contrastText,
    "& svg": { fontSize: 16 },
  },
}));

export const GalleryDraftActions = styled("div")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 8rem), 1fr))",
  alignItems: "stretch",
  gap: theme.spacing(1),
  "& button": { minHeight: 44, whiteSpace: "normal" },
  "& [data-gallery-add]": { gridColumn: "1 / -1" },
}));
