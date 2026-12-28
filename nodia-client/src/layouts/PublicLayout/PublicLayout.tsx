import { Suspense, useRef, type FC } from "react";
import Stack from "@mui/material/Stack";
import LanguageSelector from "../../components/LanguageSelector";
import ThemePresetSelector from "../../components/ThemePresetSelector";
import ThemeSelector from "../../components/ThemeSelector";
import RouteLoader from "../../components/RouteLoader";
import useAuth from "../../hooks/useAuth";
import EditorialThemeProvider from "../../providers/EditorialThemeProvider";
import ConnectionNotice from "../../pwa/ConnectionNotice";
import { PublicLayoutRoot, ControlsWrapper, PublicLayoutContent } from "./styles";
import type { PublicLayoutProps } from "./types";

const PublicLayout: FC<PublicLayoutProps> = ({ children, standalone = false, editorial = false }) => {
  const { isDemo, isSessionActive } = useAuth();
  const recoveryFocus = useRef<HTMLDivElement>(null);
  const content = (
    <>
      <ConnectionNotice allowRetry={standalone || isDemo || isSessionActive} recoveryFocus={recoveryFocus} />
      <PublicLayoutContent ref={recoveryFocus} data-public-content tabIndex={-1}>
        <Suspense fallback={<RouteLoader variant="fullscreen" />}>
          {children}
        </Suspense>
      </PublicLayoutContent>
    </>
  );

  return (
    <PublicLayoutRoot>
      {!standalone && (
        <ControlsWrapper>
          <Stack direction="row" spacing={2} sx={{ alignItems: "center" }}>
            <LanguageSelector />
            <ThemePresetSelector />
            <ThemeSelector />
          </Stack>
        </ControlsWrapper>
      )}
      {editorial ? <EditorialThemeProvider>{content}</EditorialThemeProvider> : content}
    </PublicLayoutRoot>
  );
};

export default PublicLayout;
