import { styled } from "@mui/material/styles";
import { ActionButton, ContentWrapper } from "../../../../layouts/PublicLayout/editorialStyles";
import { contentPanel } from "../../../../theme/contentPanel";

export const LoginPanel = styled(ContentWrapper)(({ theme }) => ({
  ...contentPanel(theme),
  padding: theme.spacing(2),
  [theme.breakpoints.up("sm")]: { padding: theme.spacing(3) },
}));

export const LogoTitle = styled("span")(({ theme }) => ({
  fontFamily: '"Karmatic Arcade", monospace, sans-serif',
  fontSize: "24px",
  fontWeight: 400,
  letterSpacing: "0.08em",
  background: 'linear-gradient(135deg, ' + theme.palette.primary.main + ', ' +
    (theme.palette.tertiary?.main ?? theme.palette.secondary.main) + ')',
  WebkitBackgroundClip: "text",
  WebkitTextFillColor: "transparent",
  lineHeight: 1.2,
  userSelect: "none",
  "@media (forced-colors: active)": {
    WebkitTextFillColor: "CanvasText",
  },
}));

export const GoogleSignInContainer = styled("div")(({ theme }) => ({
  display: "grid",
  alignContent: "center",
  justifyItems: "start",
  minHeight: 44,
  width: "100%",
  "&[data-has-sdk]": {
    // Reserve the recovery message and retry action as well as the SDK button.
    minHeight: theme.spacing(13),
    [theme.breakpoints.down("sm")]: { minHeight: theme.spacing(16) },
  },
  "& iframe": {
    // GIS owns its button theme; mismatched iframe color schemes paint an opaque canvas.
    colorScheme: "light",
  },
  "&:focus-visible": { outline: "2px solid CanvasText", outlineOffset: 4 },
}));

export const SignInProgress = styled("div")({
  minHeight: 4,
  width: "100%",
});

export const BackButton = styled(ActionButton)({
  justifyContent: "start",
  paddingInline: 0,
});
