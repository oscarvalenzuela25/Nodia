import type { FC, MouseEvent } from "react";
import { useId, useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useLocation, type Location } from "react-router";
import {
  List,
  ListItem,
  Box,
  ListItemIcon,
  useTheme,
  useMediaQuery,
  Divider,
  Collapse,
  Tooltip,
  IconButton,
} from "@mui/material";
import CloseOutlinedIcon from "@mui/icons-material/CloseOutlined";
import HomeOutlinedIcon from "@mui/icons-material/HomeOutlined";
import StorageOutlinedIcon from "@mui/icons-material/StorageOutlined";
import FolderSpecialOutlinedIcon from "@mui/icons-material/FolderSpecialOutlined";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import useAuth from "../../../hooks/useAuth";

import {
  useVisibleModules,
  getModulePath,
  getModuleIcon,
  getGroupIcon,
} from "../../../store/generalSettings";
import { normalizeModulePath } from "../../../store/generalSettings/helpers";
import type {
  TranslateItem,
} from "../../../store/generalSettings/types";
import {
  SidenavDrawer,
  LogoContainer,
  LogoTitle,
  DrawerHeader,
  DrawerNavigation,
  NavItemButton,
  NavItemText,
  ModuleHeaderButton,
  ModuleHeaderText,
  SplitNavigation,
  NavigationRail,
  RailBrand,
  RailItems,
  RailButton,
  NavigationPanel,
  PanelHeading,
  PanelItems,
  PanelItemButton,
} from "./styles";
import type { SidenavItem } from "./types";
import { activeNavigationItem } from "../../../routes/activeNavigationItem";
import { isDemoPreviewEnabled } from "../../../routes/demoPolicy";
import { demoNavigationGroups, getDemoDestinationIcon } from "../../demoNavigation";
import { NODIA_TEACHER_ROUTE } from "../../../modules/teacher/constants/routes";

const getTranslatedLabel = (
  translates: TranslateItem[] | undefined,
  defaultKey: string,
  lang: string,
  t: (key: string) => string
): string => {
  if (translates && translates.length > 0) {
    const isEn = lang.startsWith("en");
    const preferred = isEn ? "en" : "es";
    const secondary = isEn ? "es" : "en";

    const item =
      translates.find((tr) => tr.key === "key" || tr.key === "name") ||
      translates[0];

    if (item) {
      const val = item[preferred] || item[secondary];
      if (val && val.trim()) return val;
    }
  }

  const i18nCandidate = `menu_${defaultKey.toLowerCase().replace(/[-_]/g, "_")}`;
  const translated = t(i18nCandidate);
  if (translated && translated !== i18nCandidate) {
    return translated;
  }

  return defaultKey;
};

type Props = {
  mobileOpen: boolean;
  onDrawerClose: () => void;
  mobileDrawerId?: string;
  desktopCollapsed?: boolean;
};

const homeItem: SidenavItem = {
  id: "inicio",
  nameKey: "menu_home",
  path: "/",
  icon: <HomeOutlinedIcon />,
};

const dbItem: SidenavItem = {
  id: "nodia-db",
  nameKey: "menu_nodia_db",
  href: "https://db.nodia-tools.cv/",
  icon: <StorageOutlinedIcon />,
};

const portfolioItem: SidenavItem = {
  id: "portfolio",
  nameKey: "menu_portfolio",
  href: "https://portfolio.nodia-tools.cv",
  openInNewTab: true,
  icon: <FolderSpecialOutlinedIcon />,
};

const fixedItems = [homeItem, dbItem, portfolioItem];

const demoMenuItems: SidenavItem[] = [...fixedItems, ...demoNavigationGroups.map(group => ({
  id: group.id,
  nameKey: group.labelKey,
  icon: getGroupIcon(group.id),
  subModules: group.destinations.map(destination => ({
    id: destination.key,
    nameKey: destination.labelKey,
    path: destination.path,
    icon: getDemoDestinationIcon(destination),
    requiresSession: destination.requiresSession,
  })),
}))];

function Sidenav(props: Props) {
  const { isDemo } = useAuth();
  if (isDemoPreviewEnabled(isDemo)) return <NavigationDrawer {...props} menuItems={demoMenuItems} demo />;
  return <SessionSidenav {...props} />;
}

const SessionSidenav: FC<Props> = (props) => {
  const { t, i18n } = useTranslation("layout");
  const userModules = useVisibleModules();
  const lang = i18n.language || "es";

  const menuItems = useMemo<SidenavItem[]>(() => {
    const dynamicGroups: SidenavItem[] = userModules.flatMap((group) => {
      const subModules = group.modules.flatMap((module) => {
        const path = getModulePath(module);
        if (normalizeModulePath(path) === "/") return [];

        return [{
          id: module.key,
          name: getTranslatedLabel(module.translates, module.key, lang, t),
          path,
          icon: getModuleIcon(module.key, module.icon),
        }];
      });
      if (!subModules.length) return [];
      const groupTitle = getTranslatedLabel(
        group.translates,
        group.module_group_key,
        lang,
        t
      );

      return [{
        id: group.module_group_key,
        name: groupTitle,
        icon: getGroupIcon(group.module_group_key, group.icon),
        subModules,
      }];
    });

    return [...fixedItems, ...dynamicGroups];
  }, [userModules, lang, t]);

  return <NavigationDrawer {...props} menuItems={menuItems} />;
};

const NavigationDrawer: FC<Props & { menuItems: SidenavItem[]; demo?: boolean }> = ({
  mobileOpen, onDrawerClose, mobileDrawerId, desktopCollapsed = false, menuItems, demo = false,
}) => {
  const { t } = useTranslation("layout");
  const navigate = useNavigate();
  const location = useLocation();
  const theme = useTheme();
  const isLgUp = useMediaQuery(theme.breakpoints.up("lg"));
  const editorialDrawer = !isLgUp && theme.editorial;
  const panelId = useId();
  const [openModules, setOpenModules] = useState<Record<string, boolean>>({});
  const [preview, setPreview] = useState<{ location: Location; groupId: string }>();

  function destinationProps({ href, path, openInNewTab }: SidenavItem) {
    if (href) return {
      component: "a" as const,
      href,
      ...(openInNewTab && { target: "_blank", rel: "noopener noreferrer" }),
    };
    if (path === NODIA_TEACHER_ROUTE) {
      return { component: Link, to: path, target: "_blank", rel: "noopener noreferrer" };
    }

    if (demo && path) {
      return {
        component: Link, to: path,
        onClick: (event: MouseEvent) => {
          if (!isLgUp && !event.defaultPrevented && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey) {
            onDrawerClose();
          }
        },
      };
    }
    return { onClick: () => {
      if (!path) return;
      navigate(path);
      if (!isLgUp) onDrawerClose();
    } };
  }

  const toggleModule = (moduleId: string) => {
    setOpenModules((prev) => ({
      ...prev,
      [moduleId]: !(prev[moduleId] ?? true),
    }));
  };

  const activeItem = activeNavigationItem(location.pathname,
    menuItems.flatMap(item => item.subModules?.length ? item.subModules : [item]));
  const groups = menuItems.filter(item => item.subModules?.length);
  const previewGroup = preview?.location === location
    ? groups.find(group => group.id === preview.groupId)
    : undefined;
  const activeGroup = groups.find(group => group.subModules?.some(item => item === activeItem));
  const panelGroup = previewGroup ?? activeGroup ?? groups[0];
  const isCollapsed = isLgUp && desktopCollapsed;
  const isSplit = isLgUp && !isCollapsed && Boolean(panelGroup);

  function label(item: SidenavItem) {
    return item.name || (item.nameKey ? t(item.nameKey) : item.id);
  }

  function renderDestination(item: SidenavItem, layout: "main" | "nested" | "rail" | "panel") {
    const iconOnly = isCollapsed || layout === "rail";
    const displayName = label(item);
    const isFixed = fixedItems.includes(item);
    const signInHintId = item.requiresSession ? `${panelId}-${item.id}-sign-in` : undefined;
    const Button = layout === "rail" ? RailButton : layout === "panel" ? PanelItemButton : NavItemButton;
    return (
      <ListItem key={item.id} disablePadding sx={{ display: "block", mb: layout === "main" ? 1 : undefined }}>
        <Tooltip title={iconOnly || isFixed ? displayName : ""} placement="right" arrow>
          <Button
            aria-label={displayName}
            aria-describedby={signInHintId}
            selected={activeItem === item}
            aria-current={activeItem === item ? "page" : undefined}
            {...destinationProps(item)}
            sx={{
              ...(isFixed && { minHeight: 44 }),
              ...(iconOnly && { justifyContent: "center" }),
              ...(layout === "nested" && !iconOnly && { pl: "24px" }),
            }}
          >
            {item.icon && (
              <ListItemIcon sx={{ minWidth: 0, mr: iconOnly || layout === "panel" ? 0 : 2, color: "inherit" }}>
                {iconOnly && item.requiresSession ? <LockOutlinedIcon /> : item.icon}
              </ListItemIcon>
            )}
            {!iconOnly && <NavItemText primary={displayName} />}
            {!iconOnly && item.requiresSession && (
              <LockOutlinedIcon sx={{ ml: "auto", flexShrink: 0, fontSize: 16 }} />
            )}
          </Button>
        </Tooltip>
        {signInHintId && <span id={signInHintId} hidden>{t("core:demo_preview.section_locked")}</span>}
      </ListItem>
    );
  }

  return (
    <SidenavDrawer
      variant={isLgUp ? "permanent" : "temporary"}
      anchor="left"
      open={isLgUp ? true : mobileOpen}
      onClose={onDrawerClose}
      slotProps={{ paper: !isLgUp ? { id: mobileDrawerId, "aria-label": t("main_navigation") } : undefined }}
      collapsed={isCollapsed}
      demo={demo}
      split={isSplit}
    >
      {isSplit ? (
        <SplitNavigation aria-label={t("main_navigation")}>
          <NavigationRail>
            <RailBrand role="img" aria-label="Nodia">N</RailBrand>
            <RailItems disablePadding>
              {menuItems.filter(item => !item.subModules?.length).map(item => renderDestination(item, "rail"))}
              {groups.map((group, index) => (
                <ListItem key={group.id} disablePadding data-group-start={index === 0 ? "" : undefined}>
                  <Tooltip title={label(group)} placement="right" arrow>
                    <RailButton
                      aria-label={label(group)}
                      aria-pressed={panelGroup === group}
                      aria-controls={panelId}
                      selected={panelGroup === group}
                      onClick={() => setPreview({ location, groupId: group.id })}
                    >
                      {group.icon}
                    </RailButton>
                  </Tooltip>
                </ListItem>
              ))}
            </RailItems>
          </NavigationRail>
          <NavigationPanel id={panelId} aria-labelledby={`${panelId}-title`}>
            <PanelHeading id={`${panelId}-title`}>
              {panelGroup.icon}
              {label(panelGroup)}
            </PanelHeading>
            <PanelItems key={panelGroup.id} disablePadding>
              {panelGroup.subModules?.map(item => renderDestination(item, "panel"))}
            </PanelItems>
          </NavigationPanel>
        </SplitNavigation>
      ) : (
        <DrawerNavigation aria-label={t("main_navigation")} data-editorial-drawer={editorialDrawer ? "" : undefined}>
          {editorialDrawer ? (
            <DrawerHeader>
              <LogoTitle>Nodia</LogoTitle>
              <IconButton autoFocus aria-label={t("core:close")} onClick={onDrawerClose} sx={{ width: 44, height: 44 }}>
                <CloseOutlinedIcon />
              </IconButton>
            </DrawerHeader>
          ) : !isCollapsed && (
            <LogoContainer>
              <LogoTitle>Nodia</LogoTitle>
            </LogoContainer>
          )}

          <List disablePadding>
            {menuItems.map((moduleItem) => {
              const hasSubModules =
                Boolean(moduleItem.subModules) &&
                (moduleItem.subModules?.length ?? 0) > 0;

              if (hasSubModules) {
                const isModuleOpen = openModules[moduleItem.id] ?? true;

                return (
                  <ListItem key={moduleItem.id} disablePadding data-navigation-group="" sx={{ display: "block" }}>
                    {isCollapsed ? (
                      <Divider sx={{ my: 2 }} />
                    ) : (
                      <ModuleHeaderButton
                        onClick={() => toggleModule(moduleItem.id)}
                        aria-expanded={isModuleOpen}
                      >
                        <Box sx={{ display: "flex", alignItems: "center", minWidth: 0 }}>
                          {moduleItem.icon && (
                            <ListItemIcon
                              sx={{
                                minWidth: 0,
                                mr: 1.5,
                                justifyContent: "center",
                                color: "inherit",
                              }}
                            >
                              {moduleItem.icon}
                            </ListItemIcon>
                          )}
                          <ModuleHeaderText primary={label(moduleItem)} />
                        </Box>
                        <KeyboardArrowDownIcon
                          fontSize="small"
                          sx={{
                            transform: isModuleOpen
                              ? "rotate(180deg)"
                              : "rotate(0deg)",
                            "@media (prefers-reduced-motion: no-preference)": {
                              transition: theme.transitions.create("transform", {
                                duration: theme.transitions.duration.shorter,
                              }),
                            },
                            color: "inherit",
                          }}
                        />
                      </ModuleHeaderButton>
                    )}

                    <Collapse
                      in={isCollapsed ? true : isModuleOpen}
                      timeout="auto"
                      unmountOnExit
                    >
                      <List disablePadding>
                        {moduleItem.subModules?.map(item => renderDestination(item, "nested"))}
                      </List>
                    </Collapse>
                  </ListItem>
                );
              }

              return renderDestination(moduleItem, "main");
            })}
          </List>
        </DrawerNavigation>
      )}
    </SidenavDrawer>
  );
};

export default Sidenav;
