import { Suspense, useEffect, useId, useRef, useState, type FC, type PropsWithChildren } from "react";
import { useTheme, useMediaQuery } from "@mui/material";
import Sidenav from "../components/Sidenav";
import Topbar from "../components/Topbar";
import RouteLoader from "../../components/RouteLoader";
import { LayoutWrapper, MainContainer, PageContent } from "./styles";
import MobileBottomNav from "../components/MobileBottomNav";
import useAuth from "../../hooks/useAuth";
import PwaUpdateNotice from "../../pwa/PwaUpdateNotice";
import ConnectionNotice from "../../pwa/ConnectionNotice";
import { isDemoPreviewEnabled } from "../../routes/demoPolicy";
import EditorialThemeProvider from "../../providers/EditorialThemeProvider";

type Props = PropsWithChildren<{ editorial?: boolean }>;

const BaseLayout: FC<Props> = ({ children, editorial = false }) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);

  const theme = useTheme();
  const isLgUp = useMediaQuery(theme.breakpoints.up("lg"));
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const [wasDesktop, setWasDesktop] = useState(isLgUp);
  const { isDemo, isSessionActive, isSessionValid } = useAuth();
  const demo = isDemoPreviewEnabled(isDemo);
  const hasMobileNav = isMobile && (isSessionValid || demo);

  const isCollapsed = isLgUp ? desktopCollapsed : false;
  const isDrawerOpen = !isLgUp && mobileOpen;
  const previousDrawerOpen = useRef(isDrawerOpen);
  const collapseToggleRef = useRef<HTMLButtonElement>(null);
  const pageContentRef = useRef<HTMLDivElement>(null);
  const mobileDrawerId = useId();

  if (wasDesktop !== isLgUp) {
    setWasDesktop(isLgUp);
    if (isLgUp && mobileOpen) setMobileOpen(false);
  }

  useEffect(() => {
    if (isLgUp && previousDrawerOpen.current) collapseToggleRef.current?.focus();
    previousDrawerOpen.current = isDrawerOpen;
  }, [isLgUp, isDrawerOpen]);

  const handleDrawerToggle = () => {
    setMobileOpen((open) => !open);
  };

  const handleCollapseToggle = () => {
    setDesktopCollapsed((collapsed) => !collapsed);
  };

  return (
    <LayoutWrapper>
      <EditorialThemeProvider enabled={editorial}>
        <Sidenav
          mobileOpen={isDrawerOpen}
          mobileDrawerId={mobileDrawerId}
          onDrawerClose={() => setMobileOpen(false)}
          desktopCollapsed={isCollapsed}
        />
      </EditorialThemeProvider>
      <MainContainer collapsed={isCollapsed}>
        <Topbar
          onDrawerToggle={handleDrawerToggle}
          mobileDrawerOpen={isDrawerOpen}
          mobileDrawerId={mobileDrawerId}
          desktopCollapsed={desktopCollapsed}
          onCollapseToggle={handleCollapseToggle}
          collapseToggleRef={collapseToggleRef}
          demo={demo}
        />
        <EditorialThemeProvider enabled={editorial}>
          {!demo && <ConnectionNotice allowRetry={isDemo || isSessionActive} recoveryFocus={pageContentRef} />}
          <PwaUpdateNotice recoveryFocus={pageContentRef} />
        </EditorialThemeProvider>
        <PageContent ref={pageContentRef} data-page-content tabIndex={-1} mobileNavigation={hasMobileNav}>
          <Suspense fallback={
            <EditorialThemeProvider enabled={editorial}><RouteLoader variant="page" /></EditorialThemeProvider>
          }>
            {children}
          </Suspense>
        </PageContent>
        {hasMobileNav && (
          <EditorialThemeProvider enabled={editorial}><MobileBottomNav demo={demo} /></EditorialThemeProvider>
        )}
      </MainContainer>
    </LayoutWrapper>
  );
};

export default BaseLayout;
