import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { ActionButton, ContentWrapper, Description, Page, Title } from "../../../../layouts/PublicLayout/editorialStyles";

const NotFound = () => {
  const { t } = useTranslation();

  return (
    <Page>
      <ContentWrapper>
        <Title>{t("core:not_found_page_title")}</Title>
        <Description>{t("core:not_found_page_message")}</Description>
        <ActionButton component={Link} to="/" variant="contained">
          {t("core:back_home")}
        </ActionButton>
      </ContentWrapper>
    </Page>
  );
};

export default NotFound;
