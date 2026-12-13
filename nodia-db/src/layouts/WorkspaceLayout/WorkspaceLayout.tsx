import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Outlet, useSearchParams } from "react-router";
import AppearanceControls from "../../preferences/AppearanceControls";
import { getSurfaceVisibility } from "../../routes/workspacePresentation";
import { Brand, Content, Frame, Header, HeaderActionSlot, SkipLink } from "./styles";

export default function WorkspaceLayout() {
  const { t } = useTranslation("workspace");
  const [search] = useSearchParams();
  const [headerActions, setHeaderActions] = useState<HTMLDivElement | null>(null);

  return (
    <Frame>
      <SkipLink href="#workspace-content">{t("skip_to_workspace")}</SkipLink>
      {getSurfaceVisibility(search, "header") === "visible" && (
        <Header>
          <Brand to="/">
            {t("app_name")}
          </Brand>
          <AppearanceControls>
            <HeaderActionSlot ref={setHeaderActions} />
          </AppearanceControls>
        </Header>
      )}
      <Content id="workspace-content" tabIndex={-1}>
        <Outlet context={headerActions} />
      </Content>
    </Frame>
  );
}
