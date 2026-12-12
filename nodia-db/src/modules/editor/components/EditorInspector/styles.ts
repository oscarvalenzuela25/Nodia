import { styled } from "@mui/material/styles";

export const InspectorBody = styled("div")(({ theme }) => ({
  containerType: "inline-size",
  display: "flex",
  flexDirection: "column",
  minWidth: 0,
  gap: theme.spacing(1.5),
  "& summary": { cursor: "pointer", minBlockSize: 44, alignContent: "center", fontWeight: 600 },
  "& bdi": { overflowWrap: "anywhere" },
  "& .MuiButton-root, & .MuiIconButton-root": { minHeight: 44 },
}));

export const FieldRow = styled("li")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) auto",
  alignItems: "center",
  paddingBlock: theme.spacing(0.25),
  borderBlockEnd: `1px solid ${theme.palette.divider}`,
  minWidth: 0,
  "@container (max-width: 14rem)": { gridTemplateColumns: "minmax(0, 1fr)" },
}));
