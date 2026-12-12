import SchemaOutlined from "@mui/icons-material/SchemaOutlined";
import { useTranslation } from "react-i18next";
import { Outlet, useSearchParams } from "react-router";
import AppearanceControls from "../../preferences/AppearanceControls";
import { getSurfaceVisibility } from "../../routes/workspacePresentation";
import { Brand, Content, Frame, Header, SkipLink } from "./styles";

export default function WorkspaceLayout() {
  const { t } = useTranslation("workspace");
  const [search] = useSearchParams();

  return (
    <Frame>
      <SkipLink href="#workspace-content">{t("skip_to_workspace")}</SkipLink>
      {getSurfaceVisibility(search, "header") === "visible" && (
        <Header>
          <Brand to="/">
            <SchemaOutlined aria-hidden />
            {t("app_name")}
          </Brand>
          <AppearanceControls />
        </Header>
      )}
      <Content id="workspace-content" tabIndex={-1}>
        <Outlet />
      </Content>
    </Frame>
  );
}
