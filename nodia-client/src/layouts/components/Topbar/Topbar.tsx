import type { FC, Ref } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import {
  Avatar,
  Box,
  Stack,
  IconButton,
  useTheme,
  Button,
  Menu,
  MenuItem,
  ListItemIcon,
  ListItemText,
  Divider,
  Typography,
} from "@mui/material";
import MenuOutlinedIcon from "@mui/icons-material/MenuOutlined";
import ArrowCircleLeftOutlinedIcon from "@mui/icons-material/ArrowCircleLeftOutlined";
import LogoutOutlinedIcon from "@mui/icons-material/LogoutOutlined";
import RefreshOutlinedIcon from "@mui/icons-material/RefreshOutlined";
import NotificationsOutlinedIcon from "@mui/icons-material/NotificationsOutlined";
import useProfileMenu from "./hooks/useProfileMenu";
import ThemeSelector from "../ThemeSelector";
import ThemePresetSelector from "../../../components/ThemePresetSelector";
import LanguageSelector from "../../../components/LanguageSelector";
import { DemoIndicator, TopbarRoot } from "./styles";
import AiProviderIndicators from "./components/AiProviderIndicators";
import { useCanAccessModule } from "../../../store/generalSettings/useGeneralSettings";
import { NOTIFICATIONS_ROUTE } from "../../../modules/notifications/constants/routes";

type Props = {
  onDrawerToggle: () => void;
  mobileDrawerOpen?: boolean;
  mobileDrawerId?: string;
  desktopCollapsed?: boolean;
  onCollapseToggle?: () => void;
  collapseToggleRef?: Ref<HTMLButtonElement>;
  demo?: boolean;
};

const Topbar: FC<Props> = ({
  onDrawerToggle,
  mobileDrawerOpen,
  mobileDrawerId,
  desktopCollapsed,
  onCollapseToggle,
  collapseToggleRef,
  demo = false,
}) => {
  const { t } = useTranslation("layout");
  const theme = useTheme();
  const navigate = useNavigate();
  const {
    user,
    isAuthenticated,
    isBusy,
    anchorEl,
    openMenu,
    closeMenu,
    handleLogout,
  } = useProfileMenu();
  const canManageAi = useCanAccessModule("/ai-providers");
  const canAccessBusiness = useCanAccessModule("/business");

  return (
    <TopbarRoot>
      {/* Mobile Drawer Toggle */}
      <IconButton
        onClick={onDrawerToggle}
        sx={{ display: { lg: "none" }, width: 44, height: 44, mr: "auto" }}
        color="inherit"
        aria-label={t("toggle_drawer")}
        aria-expanded={mobileDrawerOpen}
        aria-controls={mobileDrawerOpen ? mobileDrawerId : undefined}
      >
        <MenuOutlinedIcon />
      </IconButton>

      {/* Desktop Collapse Toggle */}
      <IconButton
        ref={collapseToggleRef}
        onClick={onCollapseToggle}
        sx={{
          display: { xs: "none", lg: "inline-flex" },
          mr: "auto",
          transform: desktopCollapsed ? "rotate(180deg)" : "none",
          "@media (prefers-reduced-motion: no-preference)": {
            transition: theme.transitions.create("transform"),
          },
        }}
        color="inherit"
        aria-label={t("collapse_drawer")}
        aria-expanded={desktopCollapsed === undefined ? undefined : !desktopCollapsed}
      >
        <ArrowCircleLeftOutlinedIcon />
      </IconButton>

      {isAuthenticated && (canManageAi || canAccessBusiness) && <AiProviderIndicators canManageAi={canManageAi} />}
      {demo && <DemoIndicator>{t("demo_mode")}</DemoIndicator>}
      <Stack
        direction="row"
        spacing={{ xs: 0.5, sm: 2 }}
        sx={{
          alignItems: "center",
          justifyContent: "flex-end",
          minWidth: 0,
          gridRow: 1,
          gridColumn: { xs: 2, sm: 3 },
        }}
      >
        <LanguageSelector />
        <ThemePresetSelector />
        <ThemeSelector />
        {isAuthenticated ? (
          <>
            <IconButton
              id="profile-menu-button"
              aria-label={t("auth:account_menu")}
              aria-controls={anchorEl ? "profile-menu" : undefined}
              aria-haspopup="menu"
              aria-expanded={Boolean(anchorEl)}
              disabled={isBusy}
              onClick={(event) => openMenu(event.currentTarget)}
            >
              <Avatar src={user?.image_url ?? undefined} alt={user?.name ?? ""}>
                {(user?.name || user?.email || "?").slice(0, 1).toUpperCase()}
              </Avatar>
            </IconButton>
            <Menu
              anchorEl={anchorEl}
              open={Boolean(anchorEl)}
              onClose={closeMenu}
              slotProps={{
                paper: { sx: { maxWidth: "min(22rem, calc(100% - 32px))" } },
                list: { id: "profile-menu", "aria-labelledby": "profile-menu-button", "aria-describedby": "profile-menu-identity" },
              }}
            >
              <Box component="li" id="profile-menu-identity" role="presentation" sx={{ overflowWrap: "anywhere" }}>
                <Typography sx={{ px: 2, pt: 1, fontWeight: 600 }}>
                  {user?.name}
                </Typography>
                <Typography
                  variant="body2"
                  sx={{ px: 2, pb: 1, color: "text.secondary" }}
                >
                  {user?.email}
                </Typography>
              </Box>
              <Divider component="li" />
              <Box component="li" role="presentation">
                <MenuItem
                  component={Link}
                  to={NOTIFICATIONS_ROUTE}
                  onClick={closeMenu}
                  disabled={isBusy}
                  sx={{ minHeight: 44 }}
                >
                  <ListItemIcon>
                    <NotificationsOutlinedIcon fontSize="small" />
                  </ListItemIcon>
                  <ListItemText>{t("notifications:title")}</ListItemText>
                </MenuItem>
              </Box>
              <MenuItem
                onClick={() => window.location.reload()}
                disabled={isBusy}
                sx={{ minHeight: 44 }}
              >
                <ListItemIcon>
                  <RefreshOutlinedIcon fontSize="small" />
                </ListItemIcon>
                <ListItemText>{t("refresh_information")}</ListItemText>
              </MenuItem>
              <MenuItem onClick={handleLogout} disabled={isBusy} sx={{ minHeight: 44 }}>
                <ListItemIcon>
                  <LogoutOutlinedIcon fontSize="small" />
                </ListItemIcon>
                <ListItemText>{t("auth:logout")}</ListItemText>
              </MenuItem>
            </Menu>
          </>
        ) : (
          <Button
            disabled={isBusy}
            variant="contained"
            color="primary"
            sx={{ minWidth: { xs: 44, sm: 64 }, minHeight: { xs: 44 }, px: { xs: 1, sm: 2 } }}
            onClick={() => navigate("/login")}
          >
            {t("login")}
          </Button>
        )}
      </Stack>
    </TopbarRoot>
  );
};

export default Topbar;
