import { styled } from "@mui/material/styles";

export const DbmlSurface = styled("aside")(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(1.5),
  minInlineSize: 0,
  maxInlineSize: "100%",
  border: "1px solid " + theme.palette.divider,
  background: theme.palette.background.paper,
  borderRadius: theme.shape.borderRadius,
  padding: theme.spacing(2),
  overflowWrap: "anywhere",
  "&[hidden]": { display: "none" },
  "& .MuiButton-root, & .MuiIconButton-root": { minBlockSize: 44, minInlineSize: 44 },
  "& .MuiButton-root": { whiteSpace: "normal" },
  [theme.breakpoints.down("sm")]: {
    padding: theme.spacing(1.5),
  },
}));

export const CodeArea = styled("textarea")(({ theme }) => ({
  display: "block",
  boxSizing: "border-box",
  inlineSize: "100%",
  minInlineSize: 0,
  minBlockSize: "12rem",
  blockSize: "clamp(12rem, 45dvh, 28rem)",
  padding: theme.spacing(1.25),
  margin: 0,
  color: theme.palette.text.primary,
  background: theme.palette.background.default,
  border: "1px solid " + theme.palette.divider,
  borderRadius: theme.shape.borderRadius,
  fontFamily: "ui-monospace, Consolas, Monaco, monospace",
  fontSize: "0.9rem",
  lineHeight: 1.65,
  resize: "vertical",
  textAlign: "left",
  tabSize: 2,
  "&:focus-visible": { outline: "2px solid " + theme.palette.primary.main, outlineOffset: 2 },
  "&[aria-invalid=true]": { borderColor: theme.palette.error.main },
}));

export const Problems = styled("ul")(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(0.25),
  margin: 0,
  padding: 0,
  listStyle: "none",
  minInlineSize: 0,
  maxBlockSize: "10rem",
  overflow: "auto",
  "& .MuiButton-root": { justifyContent: "flex-start", textAlign: "start" },
}));
