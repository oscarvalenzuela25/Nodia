import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { isRouteErrorResponse, useNavigate, useRouteError } from "react-router";

const useRouteErrorState = () => {
  const error = useRouteError();
  const navigate = useNavigate();
  const { t } = useTranslation();

  const notFound = isRouteErrorResponse(error) && error.status === 404;
  const title = t(notFound ? "core:route_not_found_title" : "core:route_error_title");
  const message = t(notFound ? "core:route_not_found_message" : "core:route_error_message");

  useEffect(() => {
    if (import.meta.env.DEV) {
      console.error(error);
    }
  }, [error]);

  const handleRetry = () => {
    window.location.reload();
  };

  const handleGoHome = () => {
    navigate("/");
  };

  return {
    title,
    message,
    handleRetry,
    handleGoHome,
  };
};

export default useRouteErrorState;
