import { styled } from "@mui/material/styles";
import { Box } from "@mui/material";
import { CatalogSurface } from "../../catalogStyles";

export const PageContainer = styled(CatalogSurface)(({ theme }) => ({
  display: "flex",
  flexDirection: "column",
  gap: theme.spacing(3),
  width: "100%",
}));

export const HeaderPanel = styled(Box)(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: theme.spacing(1.5),
}));

export const HeaderTitleBox = styled(Box)(({ theme }) => ({
  display: "grid",
  gap: theme.spacing(0.75),
  minWidth: 0,
}));

export { CatalogTitleContainer as PageTitleContainer, CatalogTitle as PageTitle } from "../../catalogStyles";
export { PageSubtitle } from "../../styles";

export const HeaderActionsBox = styled(Box)(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 22rem) minmax(0, 1fr)",
  alignItems: "center",
  gap: theme.spacing(1.5),
  "& .MuiOutlinedInput-root": { minHeight: 44 },
  [theme.breakpoints.down("md")]: {
    gridTemplateColumns: "minmax(0, 1fr)",
  },
}));

export const HeaderButtonsRow = styled(Box)(({ theme }) => ({
  display: "flex",
  alignItems: "center",
  justifyContent: "flex-end",
  flexWrap: "wrap",
  gap: theme.spacing(1.5),
  "& > button": { minHeight: 44 },
  [theme.breakpoints.down("sm")]: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr)",
    "& > button": { width: "100%" },
  },
}));

export const CardsGrid = styled(Box)(({ theme }) => ({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  borderBlockStart: `1px solid ${theme.palette.divider}`,
  minWidth: 0,
}));
