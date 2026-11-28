import type { FC, PropsWithChildren } from "react";
import { Box } from "@mui/material";
import { Navigate } from "react-router";
import RouteLoader from "../components/RouteLoader";
import useAuth from "../hooks/useAuth";

type Props = PropsWithChildren<{ requireSession?: boolean }>;

const Guard: FC<Props> = ({ children, requireSession = false }) => {
  const { isSessionValid, isDemo } = useAuth();
  if (requireSession && isDemo) return <Navigate to="/login" replace />;

  if (!isDemo && !isSessionValid) {
    return (
      <Box sx={{ p: 2 }}>
        <RouteLoader appearance="access" messageKey="auth:session_restoring" />
      </Box>
    );
  }

  return <Box>{children}</Box>;
};

export default Guard;
