import type { MouseEventHandler, PropsWithChildren, ReactNode, Ref } from "react";
import { useId } from "react";
import AddCircleOutlined from "@mui/icons-material/AddCircleOutlined";
import Inventory2Outlined from "@mui/icons-material/Inventory2Outlined";
import PeopleOutlined from "@mui/icons-material/PeopleOutlined";
import StorefrontOutlined from "@mui/icons-material/StorefrontOutlined";
import { Box, Button, Skeleton, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import EditorialThemeProvider from "../../../../providers/EditorialThemeProvider";
import { CatalogTitle, CatalogTitleContainer } from "../../../generalSettings/catalogStyles";
import { PageSubtitle } from "../../../generalSettings/styles";
import {
  DirectoryCard, DirectoryCardActions, DirectoryCardHeader, DirectoryCardLink,
  DirectoryCardMetrics, DirectoryCardProviders, DirectoryCardState, DirectoryCards, DirectoryHeader, DirectorySurface,
} from "./styles";

type DirectorySurfaceProps = PropsWithChildren<{
  onCreate: MouseEventHandler<HTMLButtonElement>;
  busy: boolean;
  titleRef?: Ref<HTMLHeadingElement>;
}>;

export function BusinessDirectorySurface({ children, onCreate, busy, titleRef }: DirectorySurfaceProps) {
  const { t } = useTranslation();
  return (
    <EditorialThemeProvider>
      <DirectorySurface aria-labelledby="business-directory-title">
        <DirectoryHeader>
          <Box sx={{ minWidth: 0 }}>
            <CatalogTitleContainer>
              <StorefrontOutlined color="primary" aria-hidden="true" />
              <CatalogTitle id="business-directory-title" ref={titleRef} tabIndex={-1}>
                {t("business:title")}
              </CatalogTitle>
            </CatalogTitleContainer>
            <PageSubtitle sx={{ mt: 0.5 }}>{t("business:subtitle")}</PageSubtitle>
          </Box>
          <Button variant="contained" startIcon={<AddCircleOutlined />} onClick={onCreate} disabled={busy}>
            {t("business:new_business")}
          </Button>
        </DirectoryHeader>
        {children}
      </DirectorySurface>
    </EditorialThemeProvider>
  );
}

export function BusinessDirectorySkeleton({ count = 3 }: { count?: number }) {
  return (
    <DirectoryCards aria-hidden="true" data-testid="cards-grid-skeleton">
      {Array.from({ length: count }, (_, index) => (
        <DirectoryCard key={index}>
          <DirectoryCardHeader>
            <Box sx={{ minWidth: 0 }}>
              <Skeleton animation={false} width="68%" height={26} />
              <Skeleton animation={false} width="34%" height={20} />
            </Box>
          </DirectoryCardHeader>
          <Skeleton animation={false} width="85%" height={20} />
          <DirectoryCardMetrics>
            <Skeleton animation={false} width="30%" height={20} />
            <Skeleton animation={false} width="34%" height={20} />
          </DirectoryCardMetrics>
        </DirectoryCard>
      ))}
    </DirectoryCards>
  );
}

type DirectoryCardProps = {
  name: string;
  to: string;
  active: boolean;
  description?: string;
  productsCount: number;
  collaboratorsCount?: number;
  actions?: ReactNode;
  providers?: ReactNode;
  blocked?: boolean;
  linkRef?: Ref<HTMLAnchorElement>;
  onOpen?: MouseEventHandler<HTMLAnchorElement>;
};

export function BusinessDirectoryCard({
  name, to, active, description, productsCount, collaboratorsCount, actions,
  providers, blocked, linkRef, onOpen,
}: DirectoryCardProps) {
  const { t } = useTranslation();
  const titleId = useId();
  return (
    <DirectoryCard aria-labelledby={titleId}>
      <DirectoryCardHeader>
        <Box sx={{ minWidth: 0 }}>
          <h2 id={titleId}>
            <DirectoryCardLink
              ref={linkRef}
              to={to}
              aria-disabled={blocked || undefined}
              tabIndex={blocked ? -1 : undefined}
              onClick={(event) => {
                if (blocked) event.preventDefault();
                else onOpen?.(event);
              }}
            >
              {name}
            </DirectoryCardLink>
          </h2>
          <DirectoryCardState data-active={active}>
            {t(active ? "business:status_active" : "business:status_inactive")}
          </DirectoryCardState>
        </Box>
        {actions && <DirectoryCardActions>{actions}</DirectoryCardActions>}
      </DirectoryCardHeader>
      {description && <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
        {description}
      </Typography>}
      {providers && <DirectoryCardProviders>{providers}</DirectoryCardProviders>}
      <DirectoryCardMetrics>
        <Typography variant="body2" color="text.secondary">
          <Inventory2Outlined fontSize="small" aria-hidden="true" />
          {t("business:products_count", { count: productsCount })}
        </Typography>
        {collaboratorsCount !== undefined && <Typography variant="body2" color="text.secondary">
          <PeopleOutlined fontSize="small" aria-hidden="true" />
          {t("business:collaborators_count", { count: collaboratorsCount })}
        </Typography>}
      </DirectoryCardMetrics>
    </DirectoryCard>
  );
}
