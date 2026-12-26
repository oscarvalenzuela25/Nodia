import { useMutation } from "@tanstack/react-query";
import { googleLogout } from "@react-oauth/google";
import { sileo } from "sileo";
import { create } from "zustand";
import { queryClient } from "../../../config/reactQuery";
import useAuthStore from "../../../store/authStore";
import i18n from "../../../translate";
import { notifyAuthError } from "../../../services/authFeedback";
import { loginWithGoogle, logoutSession } from "./services";

// Local sign-out clears both query caches before the server reply arrives.
const useSignOutTransition = create(() => ({ pending: false }));
export const isSignOutPending = () => useSignOutTransition.getState().pending;
export const useIsSigningOut = () => useSignOutTransition((state) => state.pending);

export const useGoogleSignIn = () => useMutation({
  mutationFn: loginWithGoogle,
  onSuccess: (session) => {
    useAuthStore.getState().login(session);
    sileo.success({ title: i18n.t("auth:login_success") });
  },
  onError: (error) => notifyAuthError(error),
}, queryClient);

export const useSignOut = () => useMutation({
  mutationFn: async () => {
    useSignOutTransition.setState({ pending: true });
    try {
      const auth = useAuthStore.getState();
      const userId = auth.user?.id;
      if (userId) {
        void import("../../notifications/infrastructure/pushInstallation")
          .then(({ cleanupPushOnLogout }) => cleanupPushOnLogout(userId))
          .catch(() => undefined);
      }
      auth.logout();
      googleLogout();
      await logoutSession();
    } finally {
      useSignOutTransition.setState({ pending: false });
    }
  },
  onSuccess: () => sileo.success({ title: i18n.t("auth:logout_success") }),
  onError: (error) => notifyAuthError(error, "auth:logout_failed"),
}, queryClient);
