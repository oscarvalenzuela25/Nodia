import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { useRef, useState } from "react";
import { LinearProgress, Stack, Typography } from "@mui/material";
import { GoogleLogin, GoogleOAuthProvider } from "@react-oauth/google";
import envs from "../../../../config/.envs";
import ArrowBackOutlinedIcon from "@mui/icons-material/ArrowBackOutlined";
import useLogin from "./hooks/useLogin";
import useThemeType from "../../../../hooks/useThemeType";
import {
  ActionButton,
  ContentWrapper,
  Description,
  Page,
  Title,
} from "../../../../layouts/PublicLayout/editorialStyles";
import {
  LogoTitle,
  BackButton,
  GoogleSignInContainer,
  SignInProgress,
} from "./styles";

const Login = () => {
  const { t, i18n } = useTranslation();
  const { themeType } = useThemeType();
  const [scriptFailed, setScriptFailed] = useState(false);
  const [scriptAttempt, setScriptAttempt] = useState(0);
  const googleArea = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { handleSuccess, handleError, isPending, isSigningOut } = useLogin();
  const isBusy = isPending || isSigningOut;

  return (
    <Page>
      <ContentWrapper>
        <LogoTitle>Nodia</LogoTitle>
        <Title>{t("auth:login_title")}</Title>
        <Description>{t("auth:login_description")}</Description>
        <GoogleSignInContainer ref={googleArea} role="group" aria-label={t("auth:google_access")}
          data-has-sdk={envs.GOOGLE_CLIENT_ID ? "" : undefined} tabIndex={-1} inert={isBusy} aria-busy={isBusy}>
          {envs.GOOGLE_CLIENT_ID ? (
            <GoogleOAuthProvider
              // The SDK loads its locale only on mount; retry/locale remounts just this boundary.
              key={`${i18n.language}:${scriptAttempt}`}
              clientId={envs.GOOGLE_CLIENT_ID}
              locale={i18n.language}
              onScriptLoadSuccess={() => setScriptFailed(false)}
              onScriptLoadError={() => {
                setScriptFailed(true);
                handleError();
              }}
            >
              {scriptFailed ? (
                <Stack spacing={1.5} sx={{ alignItems: "flex-start", width: "100%" }}>
                  <Typography role="status" color="text.secondary">{t("auth:google_failed")}</Typography>
                  <ActionButton
                    variant="outlined"
                    disabled={isBusy}
                    onClick={() => {
                      googleArea.current?.focus({ preventScroll: true });
                      setScriptFailed(false);
                      setScriptAttempt((attempt) => attempt + 1);
                    }}
                  >
                    {t("core:retry")}
                  </ActionButton>
                </Stack>
              ) : (
                <GoogleLogin
                  onSuccess={handleSuccess}
                  onError={handleError}
                  theme={themeType === "dark" ? "filled_black" : "outline"}
                  size="large"
                  text="continue_with"
                  shape="pill"
                />
              )}
            </GoogleOAuthProvider>
          ) : <Typography color="text.secondary">{t("auth:google_unavailable")}</Typography>}
        </GoogleSignInContainer>
        <SignInProgress>
          {isBusy && <LinearProgress aria-label={t(isSigningOut ? "auth:signing_out" : "auth:signing_in")} />}
        </SignInProgress>
        <BackButton
          type="button"
          variant="text"
          disabled={isPending}
          onClick={() => navigate("/")}
          startIcon={<ArrowBackOutlinedIcon />}
        >
          {t("auth:back_to_home")}
        </BackButton>
      </ContentWrapper>
    </Page>
  );
};

export default Login;
