import { useId, useState } from "react";
import type { MouseEvent, ReactNode } from "react";
import { Link, type LinkProps } from "react-router";
import {
  Box,
  Button,
  IconButton,
  Menu,
  MenuItem,
  Typography,
  ListItemIcon,
  ListItemText,
} from "@mui/material";
import MoreVertOutlined from "@mui/icons-material/MoreVertOutlined";
import ArrowOutwardOutlined from "@mui/icons-material/ArrowOutwardOutlined";
import type { SxProps, Theme } from "@mui/material/styles";
import { useTranslation } from "react-i18next";
import MenuItemWithHelp, { MenuWithHelp } from "../MenuItemWithHelp";
import { CardRoot, FieldGrid } from "./styles";

export type MobileCardAction = {
  key: string;
  label: string;
  help?: string;
  onClick: () => void;
  disabled?: boolean;
  icon?: ReactNode;
  color?: "error";
};
export type MobileCardLinkAction = Omit<MobileCardAction, "onClick"> & {
  link: Pick<LinkProps, "to" | "state" | "onClick" | "target" | "rel">;
};
type Props = {
  title: string;
  subtitle?: string;
  titleComponent?: "h2" | "h3";
  accessibleTitle?: string;
  status?: ReactNode;
  fields: { key: string; label: string; value: ReactNode; fullWidth?: boolean }[];
  actions?: (MobileCardAction | MobileCardLinkAction)[];
  actionsTriggerId?: string;
  actionsTrigger?: ReactNode;
  actionsMenuSx?: SxProps<Theme>;
  leadingAction?: ReactNode;
  primaryAction?: MobileCardAction;
  primaryActionId?: string;
  primaryActionLoading?: boolean;
  disabled?: boolean;
  sx?: SxProps<Theme>;
};
export default function MobileRecordCard({
  title,
  subtitle,
  titleComponent = "h3",
  accessibleTitle,
  status,
  fields,
  actions = [],
  actionsTriggerId,
  actionsTrigger,
  actionsMenuSx,
  leadingAction,
  primaryAction,
  primaryActionId,
  primaryActionLoading,
  disabled = false,
  sx,
}: Props) {
  const { t } = useTranslation();
  const id = useId();
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const ActionsMenu = actions.some((action) => action.help) ? MenuWithHelp : Menu;

  return (
    <CardRoot aria-label={accessibleTitle ?? title} sx={sx}>
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: 1,
        }}
      >
        {leadingAction}
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography
            component={titleComponent}
            variant="body1"
            aria-label={accessibleTitle}
            sx={{ fontWeight: 600, overflowWrap: "anywhere" }}
          >
            {title}
          </Typography>
          {subtitle && (
            <Typography id={`${id}-subtitle`} variant="body2" sx={{ color: "text.secondary", overflowWrap: "anywhere" }}>
              {subtitle}
            </Typography>
          )}
          {status && <Box sx={{ mt: 0.5 }}>{status}</Box>}
        </Box>
        {actionsTrigger ?? (actions.length > 0 && (
          <IconButton
            id={actionsTriggerId}
            aria-label={t("layout:mobile_cards.actions", { name: accessibleTitle ?? title })}
            aria-describedby={subtitle ? `${id}-subtitle` : undefined}
            aria-haspopup="menu"
            aria-expanded={anchor ? true : undefined}
            aria-controls={anchor ? id : undefined}
            disabled={disabled}
            onClick={(event) => setAnchor(event.currentTarget)}
            sx={{ width: 44, height: 44 }}
          >
            <MoreVertOutlined />
          </IconButton>
        ))}
      </Box>
      <FieldGrid>
        {fields.map((field) => (
          <Box key={field.key} sx={{ gridColumn: field.fullWidth ? "1 / -1" : undefined, minWidth: 0 }}>
            <Typography
              component="dt"
              variant="caption"
              sx={{ color: "text.secondary" }}
            >
              {field.label}
            </Typography>
            <Typography
              component="dd"
              variant="body2"
              sx={{
                m: 0,
                mt: 0.25,
                fontWeight: 500,
                overflowWrap: "anywhere",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {field.value}
            </Typography>
          </Box>
        ))}
      </FieldGrid>
      {primaryAction && (
        <Button
          id={primaryActionId}
          fullWidth
          aria-describedby={subtitle ? `${id}-subtitle` : undefined}
          disabled={disabled || primaryAction.disabled}
          loading={primaryActionLoading}
          startIcon={primaryAction.icon ?? <ArrowOutwardOutlined />}
          onClick={() => {
            if (!disabled && !primaryAction.disabled) primaryAction.onClick();
          }}
          sx={{ minHeight: 44, bgcolor: "action.hover", borderRadius: 2 }}
        >
          {primaryAction.label}
        </Button>
      )}
      <ActionsMenu
        id={id}
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        slotProps={actionsMenuSx ? { paper: { sx: actionsMenuSx } } : undefined}
      >
        {actions.map((action) => {
          const actionDisabled = disabled || action.disabled;
          const sx = { minHeight: 44, color: action.color === "error" ? "error.main" : undefined };
          const content = <>
            {action.icon && <ListItemIcon sx={{ color: "inherit" }}>{action.icon}</ListItemIcon>}
            <ListItemText primary={action.label} />
          </>;
          if ("link" in action && !actionDisabled) {
            const linkProps = {
              component: Link,
              ...action.link,
              onClick: (event: MouseEvent<HTMLAnchorElement>) => {
                action.link.onClick?.(event);
                if (action.link.target === "_blank" && !event.defaultPrevented) setAnchor(null);
              },
              sx,
            };
            return action.help ? (
              <MenuItemWithHelp key={action.key} {...linkProps} help={action.help}>
                {content}
              </MenuItemWithHelp>
            ) : (
              <MenuItem key={action.key} {...linkProps}>{content}</MenuItem>
            );
          }
          const commandProps = {
            sx,
            disabled: actionDisabled,
            onClick: () => {
              if (actionDisabled || "link" in action) return;
              setAnchor(null);
              action.onClick();
            },
          };
          return action.help ? (
            <MenuItemWithHelp key={action.key} {...commandProps} help={action.help}>
              {content}
            </MenuItemWithHelp>
          ) : (
            <MenuItem key={action.key} {...commandProps}>{content}</MenuItem>
          );
        })}
      </ActionsMenu>
    </CardRoot>
  );
}
