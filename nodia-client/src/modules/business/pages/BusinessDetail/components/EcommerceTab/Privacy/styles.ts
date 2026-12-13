import { alpha, styled, TableContainer } from "@mui/material";

export const RequestsTableContainer = styled(TableContainer)(({ theme }) => {
  const tint = theme.palette.mode === "dark" ? theme.palette.common.white : theme.palette.common.black;
  const thumb = alpha(tint, 0.2);
  return {
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: theme.palette.divider,
    borderRadius: theme.shape.borderRadius,
    scrollbarWidth: "thin",
    scrollbarColor: thumb + " transparent",
    "&::-webkit-scrollbar": { width: 6, height: 6 },
    "&::-webkit-scrollbar-track": { background: "transparent !important" },
    "&::-webkit-scrollbar-thumb": { backgroundColor: thumb, borderRadius: 9999, border: "none" },
    "&::-webkit-scrollbar-thumb:hover": { backgroundColor: alpha(tint, 0.35) },
    "&::-webkit-scrollbar-button": { display: "none !important", width: 0, height: 0 },
  };
});

export const PrivacyFields = styled("dl")(({ theme }) => ({
  margin: 0,
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  gap: theme.spacing(1.5, 2),
  overflowWrap: "anywhere",
  [theme.breakpoints.up("sm")]: { gridTemplateColumns: "repeat(2, minmax(0, 1fr))" },
}));
