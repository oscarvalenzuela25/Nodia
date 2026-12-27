import type { ReactNode, Ref } from "react";
import KeyboardArrowDownOutlined from "@mui/icons-material/KeyboardArrowDownOutlined";
import KeyboardArrowUpOutlined from "@mui/icons-material/KeyboardArrowUpOutlined";
import { Box, IconButton, Skeleton, Tooltip, Typography } from "@mui/material";
import { visuallyHidden } from "@mui/utils";
import { useTranslation } from "react-i18next";
import { CatalogTitle } from "../../../generalSettings/catalogStyles";
import { BusinessDetailHeaderSurface, HeadingActions, HeadingBody, HeadingFrame, HeadingIdentity, HeadingStatus } from "./styles";

type BusinessDetailHeadingProps = {
  name: string;
  active: boolean;
  description?: string;
  meta?: ReactNode;
  actions?: ReactNode;
  expanded: boolean;
  detailsId: string;
  headingRef?: Ref<HTMLHeadingElement>;
};

export default function BusinessDetailHeading({
  name, active, description, meta, actions, expanded, detailsId, headingRef,
}: BusinessDetailHeadingProps) {
  const { t } = useTranslation();
  return (
    <HeadingFrame data-expanded={expanded}>
      <HeadingIdentity>
        <CatalogTitle ref={headingRef} tabIndex={-1} sx={expanded ? undefined : visuallyHidden}>
          {name}
        </CatalogTitle>
        {expanded && <HeadingStatus data-active={active}>
          {t(active ? "business:status_active" : "business:status_inactive")}
        </HeadingStatus>}
      </HeadingIdentity>
      <div id={detailsId} hidden={!expanded}>
        {expanded && <HeadingBody>
          <Box sx={{ minWidth: 0, overflowWrap: "anywhere" }}>
            {meta}
            {description && <Typography color="text.secondary" sx={{ mt: meta ? 0.75 : 0 }}>
              {description}
            </Typography>}
          </Box>
          {actions && <HeadingActions>{actions}</HeadingActions>}
        </HeadingBody>}
      </div>
    </HeadingFrame>
  );
}

export function BusinessDetailHeaderSkeleton({ expanded }: { expanded: boolean }) {
  return (
    <BusinessDetailHeaderSurface aria-hidden="true" data-testid="business-detail-header-skeleton">
      {expanded && (
        <HeadingFrame data-expanded="true">
          <Skeleton animation={false} variant="text" width="60%" height={44} />
          <Skeleton animation={false} variant="text" width="35%" height={24} />
        </HeadingFrame>
      )}
      <Box sx={{ minHeight: { xs: 60, sm: 48 }, display: "flex", alignItems: "center" }}>
        <Skeleton animation={false} variant="text" width="36%" height={24} />
      </Box>
    </BusinessDetailHeaderSurface>
  );
}

type DisclosureProps = {
  expanded: boolean;
  detailsId: string;
  onToggle: () => void;
  disabled?: boolean;
  buttonRef?: Ref<HTMLButtonElement>;
};

export function BusinessDetailDisclosure({ expanded, detailsId, onToggle, disabled, buttonRef }: DisclosureProps) {
  const { t } = useTranslation();
  const label = t(expanded ? "business:detail_header_collapse" : "business:detail_header_expand");
  return (
    <Tooltip title={label} describeChild>
      <Box component="span" sx={{ display: "inline-flex", flexShrink: 0 }}>
        <IconButton ref={buttonRef} aria-label={label} aria-expanded={expanded}
          aria-controls={detailsId} onClick={onToggle} disabled={disabled} sx={{ width: 44, height: 44 }}>
          {expanded ? <KeyboardArrowUpOutlined /> : <KeyboardArrowDownOutlined />}
        </IconButton>
      </Box>
    </Tooltip>
  );
}
