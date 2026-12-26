import { Box } from "@mui/material";
import { styled } from "@mui/material/styles";

export const ArtifactCard = styled(Box)(({ theme }) => ({
  minWidth: 0, width: "100%", maxWidth: "100%", display: "flex", flexDirection: "column", gap: theme.spacing(1.5), overflowWrap: "anywhere",
  "& .MuiButton-root": { minHeight: 44, alignSelf: "flex-start", [theme.breakpoints.down("sm")]: { width: "100%" } },
  ...(theme.editorial && {
    "& h5": { fontFamily: `var(--nodia-editorial-display, ${theme.typography.fontFamily})`, fontSize: "1.35rem", lineHeight: 1.15 },
  }),
}));
