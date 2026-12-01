import type { FC, MouseEvent } from "react";
import { useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useLocation } from "react-router";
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
} from "@mui/material";
import HomeOutlinedIcon from "@mui/icons-material/HomeOutlined";
import NewspaperOutlinedIcon from "@mui/icons-material/NewspaperOutlined";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import useAuth from "../../../hooks/useAuth";
import { NEWS_ROUTE } from "../../../modules/news/constants/routes";

import {
  useVisibleModules,
  getModulePath,
  getModuleIcon,
  getGroupIcon,
} from "../../../store/generalSettings";
import type {
  TranslateItem,
} from "../../../store/generalSettings/types";
import {
  SidenavDrawer,
  LogoContainer,
  LogoTitle,
  NavItemButton,
  NavItemText,
  ModuleHeaderButton,
  ModuleHeaderText,
} from "./styles";
import type { SidenavItem } from "./types";
import { activeNavigationItem } from "../../../routes/activeNavigationItem";
import { isDemoPreviewEnabled } from "../../../routes/demoPolicy";
import { demoNavigationGroups, getDemoDestinationIcon } from "../../demoNavigation";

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
  onDrawerToggle: () => void;
  desktopCollapsed?: boolean;
};

const homeItem: SidenavItem = {
  id: "inicio",
  nameKey: "menu_home",
  path: "/",
  icon: <HomeOutlinedIcon />,
};

const demoMenuItems: SidenavItem[] = [homeItem, ...demoNavigationGroups.map(group => ({
  id: group.id,
  nameKey: group.labelKey,
  icon: getGroupIcon(group.id),
  subModules: group.destinations.map(destination => ({
    id: destination.key,
    nameKey: destination.labelKey,
    path: destination.path,
    icon: getDemoDestinationIcon(destination),
  })),
}))];

function Sidenav(props: Props) {
  const { isDemo, isSessionValid, user } = useAuth();
  if (isDemoPreviewEnabled(isDemo)) return <NavigationDrawer {...props} menuItems={demoMenuItems} demo />;
  return <SessionSidenav {...props} canOpenNews={isSessionValid && Boolean(user?.id)} />;
}

const SessionSidenav: FC<Props & { canOpenNews: boolean }> = ({ canOpenNews, ...props }) => {
  const { t, i18n } = useTranslation("layout");
  const userModules = useVisibleModules();
  const lang = i18n.language || "es";

  const menuItems = useMemo<SidenavItem[]>(() => {
    const fixedItems = [homeItem];
    if (canOpenNews) {
      fixedItems.push({
        id: "news", nameKey: "menu_news", path: NEWS_ROUTE, icon: <NewspaperOutlinedIcon />,
      });
    }

    if (!userModules || userModules.length === 0) {
      return fixedItems;
    }

    const sortedGroups = userModules;

    const dynamicGroups: SidenavItem[] = sortedGroups.map((group) => {
      const groupTitle = getTranslatedLabel(
        group.translates,
        group.module_group_key,
        lang,
        t
      );

      const subModules = (group.modules ?? []).map((m) => {
        const moduleTitle = getTranslatedLabel(m.translates, m.key, lang, t);
        const path = getModulePath(m);
        const icon = getModuleIcon(m.key, m.icon);

        return {
          id: m.key,
          name: moduleTitle,
          path,
          icon,
        };
      });

      return {
        id: group.module_group_key,
        name: groupTitle,
        icon: getGroupIcon(group.module_group_key, group.icon),
        subModules,
      };
    });

    return [...fixedItems, ...dynamicGroups];
  }, [canOpenNews, userModules, lang, t]);

  return <NavigationDrawer {...props} menuItems={menuItems} />;
};

const NavigationDrawer: FC<Props & { menuItems: SidenavItem[]; demo?: boolean }> = ({
  mobileOpen, onDrawerToggle, desktopCollapsed = false, menuItems, demo = false,
}) => {
  const { t } = useTranslation("layout");
  const navigate = useNavigate();
  const location = useLocation();
  const theme = useTheme();
  const isLgUp = useMediaQuery(theme.breakpoints.up("lg"));
  const [openModules, setOpenModules] = useState<Record<string, boolean>>({});

  function destinationProps(path?: string) {
    if (demo && path) {
      return {
        component: Link, to: path,
        onClick: (event: MouseEvent) => {
          if (!isLgUp && !event.defaultPrevented && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey) {
            onDrawerToggle();
          }
        },
      };
    }
    return { onClick: () => {
      if (!path) return;
      navigate(path);
      if (!isLgUp) onDrawerToggle();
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

  const drawerVariant = isLgUp ? "permanent" : "temporary";
  const isCollapsed = desktopCollapsed;

  return (
    <SidenavDrawer
      variant={drawerVariant}
      anchor="left"
      open={isLgUp ? true : mobileOpen}
      onClose={onDrawerToggle}
      collapsed={isCollapsed}
      demo={demo}
    >
      <Box component="nav" aria-label={t("main_navigation")} sx={{ display: "flex", flexDirection: "column", gap: "32px" }}>
        {!isCollapsed && (
          <LogoContainer>
            <LogoTitle>Nodia</LogoTitle>
          </LogoContainer>
        )}

        <List disablePadding>
          {menuItems.map((moduleItem) => {
            const hasSubModules =
              Boolean(moduleItem.subModules) &&
              (moduleItem.subModules?.length ?? 0) > 0;

            const displayName =
              moduleItem.name ||
              (moduleItem.nameKey ? t(moduleItem.nameKey) : moduleItem.id);

            if (hasSubModules) {
              const isModuleOpen = openModules[moduleItem.id] ?? true;

              return (
                <ListItem key={moduleItem.id} disablePadding sx={{ display: "block" }}>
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
                        <ModuleHeaderText primary={displayName} />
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
                      {moduleItem.subModules?.map((subItem) => {
                        const subDisplayName =
                          subItem.name ||
                          (subItem.nameKey ? t(subItem.nameKey) : subItem.id);

                        return (
                          <ListItem
                            key={subItem.id}
                            disablePadding
                            sx={{ display: "block" }}
                          >
                            <Tooltip title={isCollapsed ? subDisplayName : ""} placement="right" arrow>
                              <NavItemButton
                                aria-label={subDisplayName}
                                isSubItem={!isCollapsed}
                                selected={activeItem === subItem}
                                aria-current={activeItem === subItem ? "page" : undefined}
                                {...destinationProps(subItem.path)}
                                sx={{
                                  justifyContent: isCollapsed
                                    ? "center"
                                    : "initial",
                                  ...(isCollapsed ? { pl: 1.5 } : { pl: "24px" }),
                                }}
                              >
                                {subItem.icon && (
                                  <ListItemIcon
                                    sx={{
                                      minWidth: 0,
                                      mr: isCollapsed ? 0 : 2,
                                      justifyContent: "center",
                                      color: "inherit",
                                      transition:
                                        "color 300ms cubic-bezier(0.4, 0, 0.2, 1) 0ms",
                                    }}
                                  >
                                    {subItem.icon}
                                  </ListItemIcon>
                                )}
                                {!isCollapsed && (
                                  <NavItemText primary={subDisplayName} />
                                )}
                              </NavItemButton>
                            </Tooltip>
                          </ListItem>
                        );
                      })}
                    </List>
                  </Collapse>
                </ListItem>
              );
            }

            return (
              <ListItem
                key={moduleItem.id}
                disablePadding
                sx={{ mb: 1, display: "block" }}
              >
                <Tooltip title={isCollapsed ? displayName : ""} placement="right" arrow>
                  <NavItemButton
                    aria-label={displayName}
                    selected={activeItem === moduleItem}
                    aria-current={activeItem === moduleItem ? "page" : undefined}
                    {...destinationProps(moduleItem.path)}
                    sx={{ justifyContent: isCollapsed ? "center" : "initial" }}
                  >
                    {moduleItem.icon && (
                      <ListItemIcon
                        sx={{
                          minWidth: 0,
                          mr: isCollapsed ? 0 : 2,
                          justifyContent: "center",
                          color: "inherit",
                          transition:
                            "color 300ms cubic-bezier(0.4, 0, 0.2, 1) 0ms",
                        }}
                      >
                        {moduleItem.icon}
                      </ListItemIcon>
                    )}
                    {!isCollapsed && <NavItemText primary={displayName} />}
                  </NavItemButton>
                </Tooltip>
              </ListItem>
            );
          })}
        </List>
      </Box>
    </SidenavDrawer>
  );
};

export default Sidenav;
