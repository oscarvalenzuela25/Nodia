import { useId, type PropsWithChildren, type ReactNode } from "react";
import Grid from "@mui/material/Grid";
import { useTranslation } from "react-i18next";
import EditorialThemeProvider from "../../../../providers/EditorialThemeProvider";
import {
  CatalogSection,
  ContainerPage,
  HomeIntro,
  WelcomeMessage,
  SectionTitle,
  SettingsCard,
  CardIconWrapper,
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

export function CatalogGroup({ title, children }: PropsWithChildren<{ title: string }>) {
  const id = useId();
  return (
    <CatalogSection aria-labelledby={id}>
      <SectionTitle id={id}>{title}</SectionTitle>
      <Grid component="ul" container rowSpacing={{ xs: 0, sm: 1 }} columnSpacing={2}
        sx={{ m: 0, p: 0, listStyle: "none" }}>
        {children}
      </Grid>
    </CatalogSection>
  );
}

type CatalogLinkProps = { path: string; title: string; detail?: string | null; icon: ReactNode; iconTestId?: string };

export function CatalogLink({ path, title, detail, icon, iconTestId }: CatalogLinkProps) {
  const id = useId();
  const detailId = `${id}-detail`;
  return (
    <Grid component="li" size={{ xs: 12, sm: 6, md: 3 }}>
      <SettingsCard to={path} aria-labelledby={id} aria-describedby={detail ? detailId : undefined}>
        <CardIconWrapper aria-hidden="true" data-testid={iconTestId}>{icon}</CardIconWrapper>
        <div>
          <CardTitle id={id}>{title}</CardTitle>
          {detail && <CardDescription id={detailId}>{detail}</CardDescription>}
        </div>
      </SettingsCard>
    </Grid>
  );
}
