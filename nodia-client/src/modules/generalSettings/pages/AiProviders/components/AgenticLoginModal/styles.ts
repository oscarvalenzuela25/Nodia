import { styled } from "@mui/material/styles";
import { Box } from "@mui/material";

export const LoginContent = styled("form")(({ theme }) => ({
  display: "flex", flexDirection: "column", gap: theme.spacing(2),
  ...(theme.editorial && {
    minWidth: 0,
    overflowWrap: "anywhere",
    [theme.breakpoints.down("sm")]: {
      "& .MuiAlert-root:has(.MuiAlert-action)": { flexWrap: "wrap" },
      "& .MuiAlert-action": { marginLeft: 0, width: "100%", paddingLeft: 0 },
      "& .MuiAlert-action .MuiButton-root": { width: "100%", minHeight: 44 },
    },
  }),
}));

export const LoginActions = styled(Box)(({ theme }) => ({
  display: "flex", gap: theme.spacing(1.5), justifyContent: "flex-end", width: "100%",
  [theme.breakpoints.down("sm")]: { flexDirection: "column", "& > button": { width: "100%" } },
}));

export const LoginStatus = styled(Box)(({ theme }) => theme.editorial ? {
  display: "grid",
  gap: theme.spacing(1),
  borderTop: `1px solid ${theme.palette.divider}`,
  paddingTop: theme.spacing(1.5),
} : { display: "contents" });
