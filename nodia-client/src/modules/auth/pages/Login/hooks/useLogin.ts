import { useRef } from "react";
import { useLocation, useNavigate } from "react-router";
import type { CredentialResponse } from "@react-oauth/google";
import { isAxiosError } from "axios";
import { isSignOutPending, useGoogleSignIn, useIsSigningOut } from "../../../infrastructure/useServices";
import { notifyAuthError } from "../../../../../services/authFeedback";
import { loginReturnPath } from "../../../../../routes/loginReturnPath";

const useLogin = () => {
  const navigate = useNavigate();
  const { state } = useLocation();
  const destination = loginReturnPath(state);
  const mutation = useGoogleSignIn();
  const isSigningOut = useIsSigningOut();
  const submitting = useRef(false);
  const handleError = () => notifyAuthError(undefined, "auth:google_failed");
  const handleSuccess = ({ credential }: CredentialResponse) => {
    if (submitting.current || isSignOutPending()) return;
    if (!credential) { handleError(); return; }
    submitting.current = true;
    mutation.mutate(credential, {
      onSettled: () => { submitting.current = false; },
      onSuccess: () => navigate(destination ?? "/", { replace: true }),
      onError: (error) => {
        if (!destination && isAxiosError(error) && [401, 403].includes(error.response?.status ?? 0)) {
          navigate("/", { replace: true });
        }
      },
    });
  };
  return { handleSuccess, handleError, isPending: mutation.isPending, isSigningOut };
};

export default useLogin;
