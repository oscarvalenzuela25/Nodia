import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Outlet, useSearchParams } from "react-router";
import AppearanceControls from "../../preferences/AppearanceControls";
import { getSurfaceVisibility } from "../../routes/workspacePresentation";
import { Brand, Content, Frame, Header, HeaderActionSlot, HeaderDocumentSlot, HeaderIdentity, SkipLink } from "./styles";

export interface WorkspaceHeaderSlots {
  actions: HTMLDivElement | null;
  document: HTMLDivElement | null;
}

export default function WorkspaceLayout() {
  const { t } = useTranslation("workspace");
  const [search] = useSearchParams();
  const [headerActions, setHeaderActions] = useState<HTMLDivElement | null>(null);
  const [headerDocument, setHeaderDocument] = useState<HTMLDivElement | null>(null);
  const headerSlots: WorkspaceHeaderSlots = { actions: headerActions, document: headerDocument };

  return (
    <Frame>
      <SkipLink href="#workspace-content">{t("skip_to_workspace")}</SkipLink>
      {getSurfaceVisibility(search, "header") === "visible" && (
        <Header>
          <HeaderIdentity>
            <Brand to="/">{t("app_name")}</Brand>
            <HeaderDocumentSlot ref={setHeaderDocument} />
          </HeaderIdentity>
          <AppearanceControls>
            <HeaderActionSlot ref={setHeaderActions} />
          </AppearanceControls>
        </Header>
      )}
      <Content id="workspace-content" tabIndex={-1}>
        <Outlet context={headerSlots} />
      </Content>
    </Frame>
  );
}
