import { styled } from "@mui/material/styles";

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
