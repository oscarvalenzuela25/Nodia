import { Navigate, type RouteObject } from "react-router";
import WorkspaceLayout from "../layouts/WorkspaceLayout";
import SystemPage from "../modules/core/pages/SystemPage";
import WorkspaceRoute from "./WorkspaceRoute";

export const routes: RouteObject[] = [
  {
    element: <WorkspaceLayout />,
    children: [
      {
        errorElement: <SystemPage kind="error" />,
        children: [
          { index: true, id: "workspace-home", element: <WorkspaceRoute kind="home" /> },
          {
            path: "diagrams/:id",
            id: "workspace-diagram",
            element: <WorkspaceRoute kind="diagram" />,
          },
          {
            path: "diagrams/file/:filename",
            id: "workspace-file",
            element: <WorkspaceRoute kind="file" />,
          },
          {
            path: "templates/:id",
            id: "workspace-template",
            element: <WorkspaceRoute kind="template" />,
          },
          { path: "maintenance", id: "maintenance", element: <SystemPage kind="maintenance" /> },
          { path: "404", id: "not-found", element: <SystemPage kind="notFound" /> },
          { path: "*", id: "unmatched", element: <Navigate to="/404" replace /> },
        ],
      },
    ],
  },
];
