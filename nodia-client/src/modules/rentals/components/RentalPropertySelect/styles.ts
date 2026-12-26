import { Box } from "@mui/material";
import { styled } from "@mui/material/styles";
export const SelectorPanel = styled(Box)(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: theme.spacing(2),
  "& > :not(.MuiButton-root)": { minWidth: 0 },
  "& [data-boneyard-content]": { minWidth: 0 },
  "& > :nth-child(n+3)": { gridColumn: "1 / -1" },
  [theme.breakpoints.up("sm")]: {
    gridTemplateColumns: "minmax(0, 1fr) auto",
  },
}));
