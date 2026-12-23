import { TextField } from "@mui/material";
import { styled } from "@mui/material/styles";

export const EditorTextField = styled(TextField)(({ theme }) => ({
  minWidth: 0,
  "& .MuiOutlinedInput-root": {
    minHeight: 44,
    backgroundColor: theme.palette.background.paper,
  },
}));

export const ColorSwatch = styled("input")(({ theme }) => ({
  width: 44,
  height: 44,
  padding: theme.spacing(0.75),
  border: 0,
  borderRadius: theme.shape.borderRadius,
  background: "transparent",
  cursor: "pointer",
  "&::-webkit-color-swatch-wrapper": { padding: 0 },
  "&::-webkit-color-swatch": {
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: theme.shape.borderRadius,
  },
  "&::-moz-color-swatch": {
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: theme.shape.borderRadius,
  },
  "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: -3 },
}));

export const FormColumns = styled("div")(({ theme }) => ({
  display: "grid",
  alignItems: "start",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: theme.spacing(1.5),
  [theme.breakpoints.up("sm")]: {
    gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 10rem), 1fr))",
  },
}));

export const FormFlags = styled("fieldset")(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 11.5rem), 1fr))",
  gap: theme.spacing(1),
  border: 0,
  margin: 0,
  padding: 0,
  minWidth: 0,
  "& > legend": {
    ...theme.typography.subtitle2,
    fontWeight: 700,
    marginBlockEnd: theme.spacing(1),
    padding: 0,
  },
}));
