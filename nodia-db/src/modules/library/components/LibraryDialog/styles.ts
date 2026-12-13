import { styled } from "@mui/material/styles";

export const LibraryTools = styled("div")(({ theme }) => ({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: theme.spacing(1),
  "& .MuiButton-root": { minHeight: 44 },
  [theme.breakpoints.down("sm")]: {
    "& .MuiButton-root": { flex: "1 1 auto" },
  },
}));

export const RecordList = styled("ul")(({ theme }) => ({
  display: "grid",
  listStyle: "none",
  padding: 0,
  margin: 0,
  gap: theme.spacing(1),
}));

export const RecordItem = styled("li")(({ theme }) => ({
  containerType: "inline-size",
  minInlineSize: 0,
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: theme.spacing(1.5),
  padding: theme.spacing(1.25, 1.5),
  backgroundColor: theme.palette.background.paper,
  "& .MuiButton-root, & .MuiIconButton-root": { minHeight: 44, minWidth: 44 },
}));

export const RecordBody = styled("div")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: theme.spacing(1),
  alignItems: "center",
  "& bdi": { overflowWrap: "anywhere" },
  "@container (min-width: 24rem)": {
    gridTemplateColumns: "minmax(0, 1fr) auto",
  },
}));

export const RecordActions = styled("div")(({ theme }) => ({
  display: "flex",
  gap: theme.spacing(0.5),
  alignItems: "center",
  justifyContent: "flex-end",
}));

export const NoticePanel = styled("div")(({ theme }) => ({
  padding: theme.spacing(2),
  border: `1px dashed ${theme.palette.divider}`,
  borderRadius: theme.spacing(1.5),
  color: theme.palette.text.secondary,
}));

export const FileInput = styled("input")({
  display: "none",
});
