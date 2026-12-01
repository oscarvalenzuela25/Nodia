import type { FC } from "react";
import Grid from "@mui/material/Grid";
import { Alert, Box, Button, Typography } from "@mui/material";
import { Skeleton } from "boneyard-js/react";
import { useTranslation } from "react-i18next";
import useAuth from "../../../../hooks/useAuth";
import { demoNavigationGroups, getDemoDestinationIcon } from "../../../../layouts/demoNavigation";
import { isDemoPreviewEnabled } from "../../../../routes/demoPolicy";
import DemoWorkspacePanel from "./components/DemoWorkspacePanel";
import useHome from "./hooks/useHome";
import { SettingsCardsGridSkeleton } from "../../../../components/skeletons";
import {
  ContainerPage,
  WelcomeMessage,
  SectionTitle,
  SettingsCard,
  CardIconWrapper,
  CardTitle,
  CardDescription,
} from "./styles";

function DemoCards() {
  const { t } = useTranslation("home");

  return (
    <>
      <DemoWorkspacePanel />
      {demoNavigationGroups.map(group => (
        <Box key={group.id} sx={{ mb: 4 }}>
          <SectionTitle>{t(group.labelKey)}</SectionTitle>
          <Grid container rowSpacing={3} columnSpacing={2}>
            {group.destinations.map(destination => (
              <Grid size={{ xs: 12, sm: 6, md: 3 }} key={destination.key}>
                <SettingsCard to={destination.path}>
                  <CardIconWrapper className="card-icon-wrapper">
                    {getDemoDestinationIcon(destination)}
                  </CardIconWrapper>
                  <CardTitle>{t(destination.labelKey)}</CardTitle>
                </SettingsCard>
              </Grid>
            ))}
          </Grid>
        </Box>
      ))}
    </>
  );
}

function SessionCards() {
  const {
    t,
    userModules,
    isLoading,
    isError,
    errorMessage,
    refetchAuthContext,
    getGroupTitle,
    getModuleTitle,
    getModuleDesc,
    getModulePath,
    getModuleIcon,
  } = useHome();

  return (
    <>
      {isError && (
        <Alert
          severity="error"
          action={
            <Button
              color="inherit"
              size="small"
              onClick={() => {
                void refetchAuthContext();
              }}
            >
              {t("core:retry")}
            </Button>
          }
          sx={{ mb: 4 }}
          data-testid="home-auth-error"
        >
          <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
            {t("core:auth_context_error_title")}
          </Typography>
          <Typography variant="body2">
            {errorMessage || t("core:auth_context_error_message")}
          </Typography>
        </Alert>
      )}

      <Skeleton loading={isLoading} fallback={<SettingsCardsGridSkeleton count={8} />}>
        {userModules && userModules.length > 0 ? (
          userModules.map((group) => {
            const groupTitle = getGroupTitle(group);
            const modules = group.modules ?? [];
            if (modules.length === 0) return null;

            return (
              <Box key={group.module_group_key} sx={{ mb: 4 }}>
                <SectionTitle>{groupTitle}</SectionTitle>
                <Grid container rowSpacing={3} columnSpacing={2}>
                  {modules.map((m) => {
                    const title = getModuleTitle(m);
                    const desc = getModuleDesc(m);
                    const path = getModulePath(m);

                    return (
                      <Grid size={{ xs: 12, sm: 6, md: 3 }} key={m.key}>
                        <SettingsCard to={path}>
                          <CardIconWrapper className="card-icon-wrapper" data-testid={`card-icon-${m.key}`}>
                            {getModuleIcon(m.key, m.icon)}
                          </CardIconWrapper>
                          <CardTitle>{title}</CardTitle>
                          {desc ? <CardDescription>{desc}</CardDescription> : null}
                        </SettingsCard>
                      </Grid>
                    );
                  })}
                </Grid>
              </Box>
            );
          })
        ) : (
          !isError && !isLoading && (
            <Box sx={{ py: 6, textAlign: "center" }}>
              <Typography component="h2" variant="h6" color="text.secondary" sx={{ mb: 1 }}>
                {t("home:no_modules_title")}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {t("home:no_modules_desc")}
              </Typography>
            </Box>
          )
        )}
      </Skeleton>
    </>
  );
}

const Home: FC = () => {
  const { t } = useTranslation("home");
  const { isDemo } = useAuth();

  return (
    <ContainerPage>
      <WelcomeMessage>{t("home:welcome")}</WelcomeMessage>
      {isDemoPreviewEnabled(isDemo) ? <DemoCards /> : <SessionCards />}
    </ContainerPage>
  );
};

export default Home;
