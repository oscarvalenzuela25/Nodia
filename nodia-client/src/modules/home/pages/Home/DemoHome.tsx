import { useTranslation } from "react-i18next";
import { demoNavigationGroups, getDemoDestinationIcon } from "../../../../layouts/demoNavigation";
import DemoWorkspacePanel from "./components/DemoWorkspacePanel";
import { CatalogGroup, CatalogLink, HomeView } from "./HomeView";
import { CatalogGroups } from "./styles";

function DemoCards() {
  const { t } = useTranslation("home");
  return (
    <CatalogGroups>
      {demoNavigationGroups.map(group => (
        <CatalogGroup key={group.id} title={t(group.labelKey)} expanded={group.id === "products"}>
          {group.destinations.map(destination => {
            const status = destination.preview === "teacher" ? "study_preview"
              : destination.preview || destination.localPreview ? "preview" : "sign_in_required";
            return (
              <CatalogLink key={destination.key} path={destination.path} title={t(destination.labelKey)}
                detail={destination.localDemo ? null : t(`home:demo_destination.${status}`)}
                icon={getDemoDestinationIcon(destination)} />
            );
          })}
        </CatalogGroup>
      ))}
    </CatalogGroups>
  );
}

export default function DemoHome() {
  return <HomeView demoPanel={<DemoWorkspacePanel />}><DemoCards /></HomeView>;
}
