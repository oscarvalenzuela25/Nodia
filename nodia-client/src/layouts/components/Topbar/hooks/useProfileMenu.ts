import { useState } from "react";
import { useNavigate } from "react-router";
import useAuth from "../../../../hooks/useAuth";
import { useIsSigningOut, useSignOut } from "../../../../modules/auth/infrastructure/useServices";

export default function useProfileMenu() {
  const [menu, setMenu] = useState<{ anchor: HTMLElement; sessionVersion: number } | null>(null);
  const { user, isAuthenticated, isRefreshing, sessionVersion } = useAuth();
  const isSigningOut = useIsSigningOut();
  const signOut = useSignOut();
  const navigate = useNavigate();
  const anchorEl = isAuthenticated && menu?.sessionVersion === sessionVersion && menu.anchor.isConnected ? menu.anchor : null;
  const closeMenu = () => setMenu(null);
  const handleLogout = () => {
    closeMenu();
    signOut.mutate();
    navigate("/", { replace: true });
  };
  return { user, isAuthenticated, isBusy: isRefreshing || isSigningOut || signOut.isPending,
    anchorEl, openMenu: (anchor: HTMLElement) => setMenu({ anchor, sessionVersion }), closeMenu, handleLogout };
}
