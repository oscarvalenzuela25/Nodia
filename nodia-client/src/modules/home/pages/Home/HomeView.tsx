import { useId, type PropsWithChildren, type ReactNode } from "react";
import ArrowForwardOutlined from "@mui/icons-material/ArrowForwardOutlined";
import Skeleton from "@mui/material/Skeleton";
import { useTranslation } from "react-i18next";
import EditorialThemeProvider from "../../../../providers/EditorialThemeProvider";
import {
  CatalogSection,
  CatalogList,
  CatalogCardPlaceholder,
  ContainerPage,
  HomeIntro,
  WelcomeMessage,
  SectionTitle,
  SettingsCard,
  CardIconWrapper,
  CardContent,
  CardDirection,
  CardTitle,
  CardDescription,
} from "./styles";

export function HomeView({ children, demoPanel }: PropsWithChildren<{ demoPanel?: ReactNode }>) {
  const { t } = useTranslation("home");
  return (
    <EditorialThemeProvider>
      <ContainerPage>
        <HomeIntro data-demo={demoPanel ? "" : undefined}>
          <WelcomeMessage>{t("home:welcome")}</WelcomeMessage>
          {demoPanel}
        </HomeIntro>
        {children}
      </ContainerPage>
    </EditorialThemeProvider>
  );
}

export function CatalogGroup({
  title,
  children,
  expanded = false,
}: PropsWithChildren<{ title: string; expanded?: boolean }>) {
  const id = useId();
  return (
    <CatalogSection aria-labelledby={id} data-catalog-density={expanded ? "expanded" : undefined}>
      <SectionTitle id={id}>{title}</SectionTitle>
      <CatalogList>{children}</CatalogList>
    </CatalogSection>
  );
}

export function CatalogLoading() {
  return (
    <CatalogSection aria-hidden="true" data-catalog-density="expanded">
      <Skeleton variant="text" width={160} height={34} sx={{ mb: 1.5 }} />
      <CatalogList>
        {Array.from({ length: 6 }, (_, index) => (
          <li key={index}>
            <CatalogCardPlaceholder>
              <Skeleton variant="rectangular" width={32} height={32} />
              <CardContent>
                <Skeleton variant="text" width="60%" />
                <Skeleton variant="text" width="80%" />
              </CardContent>
            </CatalogCardPlaceholder>
          </li>
        ))}
      </CatalogList>
    </CatalogSection>
  );
}

type CatalogLinkProps = { path: string; title: string; detail?: string | null; icon: ReactNode; iconTestId?: string };

export function CatalogLink({ path, title, detail, icon, iconTestId }: CatalogLinkProps) {
  const id = useId();
  const detailId = `${id}-detail`;
  return (
    <li>
      <SettingsCard to={path} aria-labelledby={id} aria-describedby={detail ? detailId : undefined}>
        <CardIconWrapper aria-hidden="true" data-testid={iconTestId}>{icon}</CardIconWrapper>
        <CardContent>
          <CardTitle id={id}>{title}</CardTitle>
          {detail && <CardDescription id={detailId}>{detail}</CardDescription>}
        </CardContent>
        <CardDirection aria-hidden="true"><ArrowForwardOutlined /></CardDirection>
      </SettingsCard>
    </li>
  );
}
