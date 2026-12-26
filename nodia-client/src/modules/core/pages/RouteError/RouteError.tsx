import { useTranslation } from "react-i18next";
import useRouteErrorState from "./hooks/useRouteErrorState";
import {
  Actions,
  ActionButton,
  ContentWrapper,
  Description,
  Page,
  Title,
} from "../../../../layouts/PublicLayout/editorialStyles";

const RouteError = () => {
  const { t } = useTranslation();
  const { handleGoHome, handleRetry, message, title } = useRouteErrorState();

  return (
    <Page>
      <ContentWrapper>
        <Title>{title}</Title>
        <Description>{message}</Description>
        <Actions>
          <ActionButton type="button" variant="contained" onClick={handleRetry}>
            {t("core:retry")}
          </ActionButton>
          <ActionButton type="button" variant="outlined" onClick={handleGoHome}>
            {t("core:go_home")}
          </ActionButton>
        </Actions>
      </ContentWrapper>
    </Page>
  );
};

export default RouteError;
