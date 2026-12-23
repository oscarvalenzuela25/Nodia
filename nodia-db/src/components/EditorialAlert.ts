import Alert from "@mui/material/Alert";
import { alpha, styled } from "@mui/material/styles";

export default styled(Alert)(({ theme }) => {
  const band = (accent: string) => ({
    backgroundColor: alpha(accent, 0.08),
    borderColor: alpha(accent, 0.35),
    borderInlineStartColor: accent,
    "& .MuiAlert-icon": { color: accent },
  });
  const shade = theme.palette.mode === "dark" ? "light" : "dark";
  return {
    minInlineSize: 0,
    border: `1px solid ${theme.palette.divider}`,
    borderInlineStartWidth: 3,
    borderRadius: "0.15rem",
    color: theme.palette.text.primary,
    padding: theme.spacing(0.5, 1.5),
    "&.MuiAlert-colorError": band(theme.palette.error[shade]),
    "&.MuiAlert-colorWarning": band(theme.palette.warning[shade]),
    "&.MuiAlert-colorInfo": band(theme.palette.info[shade]),
    "&.MuiAlert-colorSuccess": band(theme.palette.success[shade]),
    "& .MuiAlert-message": { minInlineSize: 0, overflowWrap: "anywhere", overflow: "visible" },
  };
});
