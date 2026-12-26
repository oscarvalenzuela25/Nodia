import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { ActionButton, ContentWrapper, Description, Page, Title } from "../../../../layouts/PublicLayout/editorialStyles";

const Maintenance = () => {
  const { t } = useTranslation();

  return (
    <Page>
      <ContentWrapper>
        <Title>{t("core:maintenance_title")}</Title>
        <Description>{t("core:maintenance_message")}</Description>
        <ActionButton component={Link} to="/" variant="contained">
          {t("core:go_home")}
        </ActionButton>
      </ContentWrapper>
    </Page>
  );
};

export default Maintenance;
