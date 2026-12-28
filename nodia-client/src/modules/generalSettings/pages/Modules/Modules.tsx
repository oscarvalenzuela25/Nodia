import type { FC, MouseEvent } from "react";
import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";
import {
  Box,
  Chip,
  Button,
  IconButton,
  Typography,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tooltip,
  Menu,
  MenuItem,
  ListItemIcon,
  ListItemText,
  Alert,
  Collapse,
  ToggleButton,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import ViewModuleOutlinedIcon from "@mui/icons-material/ViewModuleOutlined";
import ViewAgendaOutlinedIcon from "@mui/icons-material/ViewAgendaOutlined";
import CategoryOutlinedIcon from "@mui/icons-material/CategoryOutlined";
import AddCircleOutlinedIcon from "@mui/icons-material/AddCircleOutlined";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import BlockOutlinedIcon from "@mui/icons-material/BlockOutlined";
import CheckCircleOutlineOutlinedIcon from "@mui/icons-material/CheckCircleOutlineOutlined";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import FilterAltOutlinedIcon from "@mui/icons-material/FilterAltOutlined";
import LinkOutlinedIcon from "@mui/icons-material/LinkOutlined";
import { sileo } from "sileo";
import EditorialThemeProvider from "../../../../providers/EditorialThemeProvider";
import {
  CatalogFilters,
  CatalogToolbar,
  CatalogSurface,
  CatalogTableScroll,
  CatalogTitle,
  CatalogTitleContainer,
} from "../../catalogStyles";
import { PageSubtitle } from "../../styles";

import Filter from "../../../../components/Filter";
import ActiveStatusSelect from "../../../../components/Filter/components/ActiveStatusSelect";
import FilterChips from "../../../../components/Filter/components/FilterChips";
import { TableToolbar } from "../../../../components/TableToolbar";
import InputSearch from "../../../../components/inputs/InputSearch";
import SelectMultipleInput from "../../../../components/inputs/SelectMultipleInput";
import ConfirmDialog from "../../../../components/ConfirmDialog";
import MobileRecordCard from "../../../../components/MobileRecordCard";
import ModuleModal from "./components/ModuleModal";
import ModuleGroupModal from "./components/ModuleGroupModal";
import ModuleCatalogResults from "./components/ModuleCatalogResults";
import DragOrderHandle from "./components/DragOrderHandle";
import { getOrderHandleId } from "./components/DragOrderHandle/identity";
import OrderModeControls, { OrderInstructions } from "./components/OrderModeControls";
import { useOrderDrag, type DragOrderItem } from "./hooks/useOrderDrag";
import { groupModulePage } from "./moduleGrouping";
import { getModules, getModuleGroups } from "./infrastructure/services";
import useAuthStore from "../../../../store/authStore";
import { claimHttpErrorNotification, getHttpErrorMessage } from "../../../../config/httpFeedback";
import { getModuleIcon, getGroupIcon } from "../../../../store/generalSettings";
import { getModuleDescriptionTranslation } from "../../../../store/generalSettings/helpers";
import type {
  ModuleEntity,
  ModuleFormData,
  ModuleGroupEntity,
  ModuleGroupFormData,
  ModuleGroupSummary,
  MoveOrderCommand,
  MoveModuleOrderCommand,
} from "./types";
import {
  useModules,
  useCreateModule,
  useUpdateModule,
  useModuleGroups,
  useCreateModuleGroup,
  useUpdateModuleGroup,
  useDeleteModule,
  useDeleteModuleGroup,
  useMoveModuleOrder,
  useMoveModuleGroupOrder,
  deleteErrorMessage,
  moduleKeys,
  moduleGroupKeys,
} from "./infrastructure/useServices";
import {
  CatalogSection,
  CatalogDataTable,
  CatalogSectionHeading,
  CatalogSectionTitle,
  PerspectiveControls,
  GroupSectionHeading,
  DragOrderTableRow,
  DragOrderCard,
  DragHandleCell,
} from "./styles";

type ViewMode = "split" | "modules" | "groups";
type CatalogKind = "module" | "group";

const rowActionId = (kind: CatalogKind, id: string) => `module-catalog-${kind}-actions-${id}`;
const sectionHeadingId = (kind: CatalogKind) => `module-catalog-${kind}-heading`;

const ModulesPage: FC = () => {

  const { t, i18n } = useTranslation(["modules", "core"]);
  const queryClient = useQueryClient();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");

  // Perspective view mode: split, modules, groups
  const [viewMode, setViewMode] = useState<ViewMode>("split");
  const [hasSettledGroups, setHasSettledGroups] = useState(false);
  const layerOrigin = useRef<{ kind: CatalogKind; id?: string; element?: HTMLElement } | null>(null);
  const movingFocus = useRef<{ kind: CatalogKind; id: string; session: number } | null>(null);
  const [isOrdering, setIsOrdering] = useState(false);
  const orderRequestRef = useRef(false);
  const orderAnchorRef = useRef<string | undefined>(undefined);
  const orderGroupLocationRef = useRef<{ id: string; page: number } | undefined>(undefined);
  const [orderLocationFailed, setOrderLocationFailed] = useState(false);
  const [isLocatingOrder, setIsLocatingOrder] = useState(false);
  const normalPagesRef = useRef<{ page: number; pageGroups: number; rowsPerPage: number; rowsPerPageGroups: number } | null>(null);
  const [isGroupsExpanded, setIsGroupsExpanded] = useState<boolean>(true);

  // Search and Pagination for Modules
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [page, setPage] = useState<number>(0);
  const [rowsPerPage, setRowsPerPage] = useState<number>(10);

  // Search and Pagination for Module Groups
  const [searchTermGroups, setSearchTermGroups] = useState<string>("");
  const [pageGroups, setPageGroups] = useState<number>(0);
  const [rowsPerPageGroups, setRowsPerPageGroups] = useState<number>(5);
  const [groupActiveFilter, setGroupActiveFilter] = useState<
    "active" | "inactive" | "all"
  >("active");
  const [groupActivityDraft, setGroupActivityDraft] = useState<typeof groupActiveFilter>("active");
  const [moduleToDelete, setModuleToDelete] = useState<ModuleEntity | null>(
    null,
  );
  const [groupToDelete, setGroupToDelete] = useState<ModuleGroupEntity | null>(
    null,
  );

  // Filter modal draft state for Modules
  const [draftFilterKeys, setDraftFilterKeys] = useState<string[]>([]);
  const [draftFilterGroupIds, setDraftFilterGroupIds] = useState<string[]>([]);
  const [draftFilterActive, setDraftFilterActive] = useState<boolean | null>(true);

  // Applied filter state for Modules
  const [appliedFilterKeys, setAppliedFilterKeys] = useState<string[]>([]);
  const [appliedFilterGroupIds, setAppliedFilterGroupIds] = useState<string[]>(
    [],
  );
  const [appliedFilterActive, setAppliedFilterActive] = useState<
    boolean | null
  >(true);

  // Module Create / Edit Modal state
  const [isModuleModalOpen, setIsModuleModalOpen] = useState<boolean>(false);
  const [selectedModuleForEdit, setSelectedModuleForEdit] =
    useState<ModuleFormData | null>(null);

  // Module Group Create / Edit Modal state
  const [isGroupModalOpen, setIsGroupModalOpen] = useState<boolean>(false);
  const [selectedGroupForEdit, setSelectedGroupForEdit] =
    useState<ModuleGroupFormData | null>(null);

  // Module row actions menu
  const [actionMenuAnchor, setActionMenuAnchor] =
    useState<HTMLButtonElement | null>(null);
  const [targetModule, setTargetModule] = useState<ModuleEntity | null>(null);

  // Group row actions menu
  const [groupActionMenuAnchor, setGroupActionMenuAnchor] =
    useState<HTMLButtonElement | null>(null);
  const [targetGroup, setTargetGroup] = useState<ModuleGroupEntity | null>(
    null,
  );

  // Confirm Active / Inactive Dialog state for Module
  const [moduleToToggle, setModuleToToggle] = useState<ModuleEntity | null>(
    null,
  );
  const [isConfirmToggleOpen, setIsConfirmToggleOpen] =
    useState<boolean>(false);

  // Confirm Active / Inactive Dialog state for Group
  const [groupToToggle, setGroupToToggle] = useState<ModuleGroupEntity | null>(
    null,
  );
  const [isConfirmToggleGroupOpen, setIsConfirmToggleGroupOpen] =
    useState<boolean>(false);

  // Helper: resolves translated name for a module
  const getModuleDisplayName = useCallback(
    (keyOrModule: string | ModuleEntity): string => {
      if (typeof keyOrModule === "object" && keyOrModule) {
        const lang = i18n.language?.startsWith("en") ? "en" : "es";
        const altLang = lang === "en" ? "es" : "en";
        const keyTrans = keyOrModule.translates?.find((tr) => tr.key === "key");
        const translated = keyTrans?.[lang] || keyTrans?.[altLang];
        if (translated) return translated;
      }
      const key =
        typeof keyOrModule === "string" ? keyOrModule : keyOrModule.key;

      if (i18n.exists(`modules:module_names.${key}`)) {
        return t(`modules:module_names.${key}`);
      }

      return key || t("modules:empty_value", "-");
    },
    [i18n, t],
  );

  // Helper: resolves translated name for a module group
  const getGroupDisplayName = useCallback(
    (group?: ModuleGroupSummary | ModuleGroupEntity | null): string => {
      if (!group) return t("modules:empty_value", "-");
      const lang = i18n.language?.startsWith("en") ? "en" : "es";
      const altLang = lang === "en" ? "es" : "en";
      const keyTrans = group.translates?.find((tr) => tr.key === "key");
      const translated = keyTrans?.[lang] || keyTrans?.[altLang];
      if (translated) return translated;
      return group.key || t("modules:empty_value", "-");
    },
    [i18n, t],
  );

  // Query: All modules for filter dropdowns (all=true, includes=false)
  const {
    data: allModulesResponse,
    isLoading: isLoadingAllModules,
    isFetching: isFetchingAllModules,
  } = useModules({ all: true, includes: false }, { enabled: !isOrdering });

  // Query: All module groups for filter dropdowns
  const {
    data: allGroupsResponse,
    isLoading: isLoadingAllGroups,
    isFetching: isFetchingAllGroups,
  } = useModuleGroups({ all: true }, { enabled: !isOrdering });

  const allModulesData = allModulesResponse?.data;
  // Key filter options for modules
  const keyFilterOptions = useMemo(() => {
    if (!allModulesData) return [];
    return allModulesData.map((m) => {
      const name = getModuleDisplayName(m);
      return {
        value: m.key,
        label: name !== "-" && name !== m.key ? `${name} (${m.key})` : m.key,
      };
    });
  }, [allModulesData, getModuleDisplayName]);

  const allGroupsData = allGroupsResponse?.data;
  // Group filter options for modules formatted as Translate (key)
  const groupFilterOptions = useMemo(() => {
    if (!allGroupsData) return [];
    return allGroupsData.map((g) => {
      const name = getGroupDisplayName(g);
      return {
        value: g.id,
        label: name !== "-" && name !== g.key ? `${name} (${g.key})` : g.key,
      };
    });
  }, [allGroupsData, getGroupDisplayName]);

  // Ransack query for paginated modules table
  const ransackQueryModules = useMemo(() => {
    const q: Record<string, unknown> = {};

    if (searchTerm.trim()) {
      q.key_cont = searchTerm.trim();
    }
    if (appliedFilterKeys.length > 0) {
      q.key_in = appliedFilterKeys;
    }
    if (appliedFilterGroupIds.length > 0) {
      q.module_group_id_in = appliedFilterGroupIds;
    }
    if (appliedFilterActive !== null) {
      q.is_active_eq = appliedFilterActive;
    }

    return Object.keys(q).length > 0 ? q : undefined;
  }, [
    searchTerm,
    appliedFilterKeys,
    appliedFilterGroupIds,
    appliedFilterActive,
  ]);

  // Query: Paginated modules for table (with includes=true)
  const {
    data: modulesResponse,
    isLoading: isLoadingModules,
    isFetching: isFetchingModules,
    isPlaceholderData: isPlaceholderModules,
    isError: isErrorModules,
    error: modulesError,
    refetch: refetchModules,
  } = useModules({
    page: page + 1,
    size: rowsPerPage,
    includes: true,
    q: isOrdering ? undefined : ransackQueryModules,
    ...(isOrdering ? { ordering: true } : {}),
  });

  // Ransack query for paginated module groups
  const ransackQueryGroups = useMemo(() => {
    const q: Record<string, unknown> = {};
    if (groupActiveFilter !== "all")
      q.is_active_eq = groupActiveFilter === "active";
    if (searchTermGroups.trim()) {
      q.key_cont = searchTermGroups.trim();
    }
    return Object.keys(q).length > 0 ? q : undefined;
  }, [searchTermGroups, groupActiveFilter]);

  // Query: Paginated module groups
  const {
    data: groupsResponse,
    isLoading: isLoadingGroups,
    isFetching: isFetchingGroups,
    isPlaceholderData: isPlaceholderGroups,
    isError: isErrorGroups,
    error: groupsError,
    refetch: refetchGroups,
  } = useModuleGroups({
    page: pageGroups + 1,
    limit: rowsPerPageGroups,
    q: isOrdering ? undefined : ransackQueryGroups,
    ...(isOrdering ? { ordering: true } : {}),
  });

  const moveModuleMutation = useMoveModuleOrder();
  const moveGroupMutation = useMoveModuleGroupOrder();
  const isOrderPending = moveModuleMutation.isPending || moveGroupMutation.isPending;
  const needsOrderRecovery = moveModuleMutation.recoveryRequired || moveGroupMutation.recoveryRequired;
  const isRecoveringOrder = moveModuleMutation.isRecovering || moveGroupMutation.isRecovering;

  // Module Mutations
  const createModuleMutation = useCreateModule();
  const updateModuleMutation = useUpdateModule();
  const deleteModuleMutation = useDeleteModule();
  const isMutatingModule =
    createModuleMutation.isPending ||
    updateModuleMutation.isPending ||
    deleteModuleMutation.isPending || isOrderPending || isRecoveringOrder;

  // Group Mutations
  const createGroupMutation = useCreateModuleGroup();
  const updateGroupMutation = useUpdateModuleGroup();
  const deleteGroupMutation = useDeleteModuleGroup();
  const isMutatingGroup =
    createGroupMutation.isPending ||
    updateGroupMutation.isPending ||
    deleteGroupMutation.isPending || isOrderPending || isRecoveringOrder;
  const isBusyModules =
    isLoadingModules ||
    isFetchingModules ||
    isMutatingModule ||
    isMutatingGroup;
  const isBusyGroups =
    isLoadingGroups || isFetchingGroups || isMutatingGroup || isMutatingModule;

  const isCrudBusyModules = isBusyModules || isOrdering;
  const isCrudBusyGroups = isBusyGroups || isOrdering;
  const isOrderDisabled = isBusyModules || isBusyGroups || isErrorModules || isErrorGroups
    || needsOrderRecovery || orderLocationFailed || isLocatingOrder;

  const modulesList: ModuleEntity[] = useMemo(
    () => modulesResponse?.data ?? [],
    [modulesResponse?.data],
  );
  const totalModulesCount = modulesResponse?.meta?.total_items ?? 0;

  const groupsList: ModuleGroupEntity[] = useMemo(
    () => groupsResponse?.data ?? [],
    [groupsResponse?.data],
  );
  const totalGroupsCount = groupsResponse?.meta?.total_items ?? 0;
  const modulePages = groupModulePage(modulesList);
  const lastModulePage = Math.max(0, Math.ceil(totalModulesCount / rowsPerPage) - 1);
  const lastGroupPage = Math.max(0, Math.ceil(totalGroupsCount / rowsPerPageGroups) - 1);
  if (!hasSettledGroups && (groupsResponse || isErrorGroups)) setHasSettledGroups(true);
  if (!isOrdering && modulesResponse && !isPlaceholderModules && !isBusyModules && !isErrorModules && page > lastModulePage) {
    setPage(lastModulePage);
  }
  if (!isOrdering && groupsResponse && !isPlaceholderGroups && !isBusyGroups && !isErrorGroups && pageGroups > lastGroupPage) {
    setPageGroups(lastGroupPage);
  }

  const rememberLayerFocus = (kind: CatalogKind, id?: string, anchor?: HTMLElement | null) => {
    const active = document.activeElement;
    layerOrigin.current = {
      kind, id,
      element: anchor ?? (active instanceof HTMLButtonElement ? active : undefined),
    };
  };

  const returnLayerFocus = () => {
    const origin = layerOrigin.current;
    if (!origin) return;
    layerOrigin.current = null;
    const heading = document.getElementById(sectionHeadingId(origin.kind));
    const row = origin.id ? document.getElementById(rowActionId(origin.kind, origin.id)) : null;
    const trigger = [origin.element, row].find((element) =>
      element?.isConnected && !element.matches(":disabled") && heading?.closest("section")?.contains(element));
    (trigger ?? heading)?.focus();
  };

  const domain =
    typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : "http://localhost:5173";

  const handleCopyLink = (url: string) => {
    navigator.clipboard.writeText(url);
    sileo.info({
      title: t("modules:notifications.link_copied_title", "Enlace copiado"),
      description: t(
        "modules:notifications.link_copied_desc",
        "La URL del módulo ha sido copiada al portapapeles.",
      ),
    });
  };

  const getModuleFullUrl = (link?: string): string => {
    if (!link) return "";
    if (link.startsWith("http://") || link.startsWith("https://")) {
      return link;
    }
    return `${domain}${link.startsWith("/") ? link : `/${link}`}`;
  };

  // Module Row Actions
  const handleOpenActionMenu = (
    e: MouseEvent<HTMLButtonElement>,
    item: ModuleEntity,
  ) => {
    setActionMenuAnchor(e.currentTarget);
    setTargetModule(item);
  };

  const handleCloseActionMenu = () => {
    setActionMenuAnchor(null);
    setTargetModule(null);
  };

  const handleOpenCreateModal = () => {
    rememberLayerFocus("module");
    setSelectedModuleForEdit(null);
    setIsModuleModalOpen(true);
  };

  const handleOpenEditModal = (item = targetModule) => {
    if (item) {
      rememberLayerFocus("module", item.id, actionMenuAnchor);
      const transItem = item.translates?.find((tr) => tr.key === "key");
      const description = getModuleDescriptionTranslation(item.translates);
      setSelectedModuleForEdit({
        id: item.id,
        key: item.key,
        link: item.link || "",
        icon: item.icon || null,
        module_group_id: item.module_group_id || item.module_group?.id || "",
        nameTranslations: {
          es: transItem?.es || "",
          en: transItem?.en || "",
        },
        descriptionTranslations: {
          es: description?.es ?? "",
          en: description?.en ?? "",
        },
        isActive: item.is_active ?? true,
      });
      setIsModuleModalOpen(true);
    }
    handleCloseActionMenu();
  };

  const handleRequestToggleActive = (item: ModuleEntity) => {
    rememberLayerFocus("module", item.id, actionMenuAnchor);
    updateModuleMutation.reset();
    setModuleToToggle(item);
    setIsConfirmToggleOpen(true);
    handleCloseActionMenu();
  };

  const handleCloseConfirmToggle = () => {
    setIsConfirmToggleOpen(false);
    setModuleToToggle(null);
  };

  const handleConfirmToggleActive = async () => {
    if (!moduleToToggle || isBusyModules) return;
    try {
      await updateModuleMutation.mutateAsync({
        moduleId: moduleToToggle.id,
        payload: {
          is_active: !(moduleToToggle.is_active ?? true),
        },
      });
      setIsConfirmToggleOpen(false);
      setModuleToToggle(null);
    } catch {
      // Toast handled by onError in hook
    }
  };

  const handleSaveModule = async (data: ModuleFormData) => {
    try {
      if (data.id) {
        await updateModuleMutation.mutateAsync({
          moduleId: data.id,
          payload: {
            key: data.key,
            module_group_id: data.module_group_id,
            link: data.link,
            icon: data.icon,
            is_active: data.isActive,
            translates: data.translates,
          },
        });
      } else {
        await createModuleMutation.mutateAsync({
          key: data.key,
          module_group_id: data.module_group_id,
          link: data.link,
          icon: data.icon,
          is_active: data.isActive,
          translates: data.translates,
        });
      }
      setIsModuleModalOpen(false);
    } catch {
      // Toast handled by onError in hook
    }
  };

  // Group Row Actions
  const handleOpenGroupActionMenu = (
    e: MouseEvent<HTMLButtonElement>,
    group: ModuleGroupEntity,
  ) => {
    setGroupActionMenuAnchor(e.currentTarget);
    setTargetGroup(group);
  };

  const handleCloseGroupActionMenu = () => {
    setGroupActionMenuAnchor(null);
    setTargetGroup(null);
  };

  const handleOpenCreateGroupModal = () => {
    rememberLayerFocus("group");
    setSelectedGroupForEdit(null);
    setIsGroupModalOpen(true);
  };

  const handleOpenEditGroupModal = (item = targetGroup) => {
    if (item) {
      rememberLayerFocus("group", item.id, groupActionMenuAnchor);
      const transItem = item.translates?.find((tr) => tr.key === "key");
      setSelectedGroupForEdit({
        id: item.id,
        key: item.key,
        icon: item.icon || null,
        nameTranslations: {
          es: transItem?.es || "",
          en: transItem?.en || "",
        },
        isActive: item.is_active ?? true,
      });
      setIsGroupModalOpen(true);
    }
    handleCloseGroupActionMenu();
  };

  const handleRequestToggleActiveGroup = (group: ModuleGroupEntity) => {
    rememberLayerFocus("group", group.id, groupActionMenuAnchor);
    updateGroupMutation.reset();
    setGroupToToggle(group);
    setIsConfirmToggleGroupOpen(true);
    handleCloseGroupActionMenu();
  };

  const handleCloseConfirmToggleGroup = () => {
    setIsConfirmToggleGroupOpen(false);
    setGroupToToggle(null);
  };

  const handleConfirmToggleActiveGroup = async () => {
    if (!groupToToggle || isBusyGroups) return;
    try {
      await updateGroupMutation.mutateAsync({
        groupId: groupToToggle.id,
        payload: {
          is_active: !(groupToToggle.is_active ?? true),
        },
      });
      setIsConfirmToggleGroupOpen(false);
      setGroupToToggle(null);
    } catch {
      // Toast handled by onError in hook
    }
  };

  const handleSaveGroup = async (data: ModuleGroupFormData) => {
    try {
      if (data.id) {
        await updateGroupMutation.mutateAsync({
          groupId: data.id,
          payload: {
            key: data.key,
            icon: data.icon,
            is_active: data.isActive,
            translates: data.translates,
          },
        });
      } else {
        await createGroupMutation.mutateAsync({
          key: data.key,
          icon: data.icon,
          is_active: data.isActive,
          translates: data.translates,
        });
      }
      setIsGroupModalOpen(false);
    } catch {
      // Toast handled by onError in hook
    }
  };

  // Quick filter modules by group from groups table row
  const handleQuickFilterByGroup = (groupId: string) => {
    if (isOrdering) return;
    setAppliedFilterGroupIds((current) => current.length === 1 && current[0] === groupId ? [] : [groupId]);
    setPage(0);
    if (viewMode === "groups") {
      setViewMode("split");
    }
  };

  // Module filter application
  const handleApplyFilters = () => {
    setAppliedFilterKeys(draftFilterKeys);
    setAppliedFilterGroupIds(draftFilterGroupIds);
    setAppliedFilterActive(draftFilterActive);
    setPage(0);
  };

  const handleClearFilters = () => {
    setDraftFilterKeys([]);
    setDraftFilterGroupIds([]);
    setDraftFilterActive(true);
    setAppliedFilterKeys([]);
    setAppliedFilterGroupIds([]);
    setAppliedFilterActive(true);
    setPage(0);
  };

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (appliedFilterKeys.length > 0) count += appliedFilterKeys.length;
    if (appliedFilterGroupIds.length > 0) count += appliedFilterGroupIds.length;
    if (appliedFilterActive !== null) count += 1;
    return count;
  }, [appliedFilterKeys, appliedFilterGroupIds, appliedFilterActive]);

  const showGroups = viewMode === "split" || viewMode === "groups";
  const showModules = viewMode === "split" || viewMode === "modules";

  const requestDeleteModule = (item: ModuleEntity) => {
    rememberLayerFocus("module", item.id, actionMenuAnchor);
    deleteModuleMutation.reset();
    setModuleToDelete(item);
    handleCloseActionMenu();
  };
  const requestDeleteGroup = (item: ModuleGroupEntity) => {
    rememberLayerFocus("group", item.id, groupActionMenuAnchor);
    deleteGroupMutation.reset();
    setGroupToDelete(item);
    handleCloseGroupActionMenu();
  };
  const confirmDeleteModule = async () => {
    if (!moduleToDelete || isBusyModules) return;
    try {
      await deleteModuleMutation.mutateAsync(moduleToDelete.id);
      if (modulesList.length === 1 && page > 0) setPage((value) => value - 1);
      setModuleToDelete(null);
    } catch {
      /* Keep the confirmation and target for retry; hook emits the toast. */
    }
  };
  const confirmDeleteGroup = async () => {
    if (!groupToDelete || isBusyGroups) return;
    try {
      await deleteGroupMutation.mutateAsync(groupToDelete.id);
      if (groupsList.length === 1 && pageGroups > 0)
        setPageGroups((value) => value - 1);
      setGroupToDelete(null);
    } catch {
      /* Keep the confirmation and target for retry; hook emits the toast. */
    }
  };

  const toggleOrdering = () => {
    if (isBusyModules || isBusyGroups || isLocatingOrder || orderRequestRef.current) return;
    if (!isOrdering) {
      setOrderLocationFailed(false);
      orderAnchorRef.current = undefined;
      orderGroupLocationRef.current = undefined;
      normalPagesRef.current = { page, pageGroups, rowsPerPage, rowsPerPageGroups };
      setPage(0);
      setPageGroups(0);
      setRowsPerPage((value) => Math.min(value, 100));
      setRowsPerPageGroups((value) => Math.min(value, 100));
      handleCloseActionMenu();
      handleCloseGroupActionMenu();
      setIsOrdering(true);
    } else {
      const previous = normalPagesRef.current;
      if (previous) {
        setPage(previous.page);
        setPageGroups(previous.pageGroups);
        setRowsPerPage(previous.rowsPerPage);
        setRowsPerPageGroups(previous.rowsPerPageGroups);
      }
      setIsOrdering(false);
    }
  };

  const locateMovedModule = async (anchor: string) => {
    const sessionVersion = useAuthStore.getState().sessionVersion;
    setIsLocatingOrder(true);
    try {
      const response = await getModules({ ordering: true, locate_id: anchor, size: rowsPerPage, includes: true });
      if (useAuthStore.getState().sessionVersion !== sessionVersion) return;
      queryClient.setQueryData(moduleKeys.list({
        page: response.meta.page, size: rowsPerPage, includes: true, q: undefined, ordering: true,
      }), response);
      setPage(response.meta.page - 1);
      setOrderLocationFailed(false);
    } catch (error) {
      if (useAuthStore.getState().sessionVersion !== sessionVersion) return;
      setOrderLocationFailed(true);
      if (claimHttpErrorNotification(error)) sileo.error({ title: t("modules:notifications.error_title"), description: getHttpErrorMessage(error) });
    } finally {
      setIsLocatingOrder(false);
    }
  };

  const reconcileMovedGroup = async (id: string, groupPage: number) => {
    const sessionVersion = useAuthStore.getState().sessionVersion;
    orderGroupLocationRef.current = { id, page: groupPage };
    setIsLocatingOrder(true);
    try {
      const response = await getModuleGroups({ ordering: true, page: groupPage, limit: rowsPerPageGroups });
      if (useAuthStore.getState().sessionVersion !== sessionVersion) return;
      queryClient.setQueryData(moduleGroupKeys.list({
        page: response.meta.page, limit: rowsPerPageGroups, q: undefined, ordering: true,
      }), response);
      setPageGroups(response.meta.page - 1);
      setOrderLocationFailed(false);
      if (!response.data.some((item) => item.id === id)) {
        sileo.info({ title: t("modules:order_conflict") });
      }
    } catch (error) {
      if (useAuthStore.getState().sessionVersion !== sessionVersion) return;
      setOrderLocationFailed(true);
      if (claimHttpErrorNotification(error)) sileo.error({ title: t("modules:notifications.error_title"), description: getHttpErrorMessage(error) });
    } finally {
      setIsLocatingOrder(false);
    }
  };

  const executeModuleMove = async (module: ModuleEntity, command: MoveModuleOrderCommand) => {
    if (!isOrdering || isOrderDisabled || orderRequestRef.current) return;
    orderRequestRef.current = true;
    const sessionVersion = useAuthStore.getState().sessionVersion;
    if (document.activeElement?.id === getOrderHandleId("module", module.id)) {
      movingFocus.current = { kind: "module", id: module.id, session: sessionVersion };
    }
    orderAnchorRef.current = module.id;
    orderGroupLocationRef.current = undefined;
    try {
      await moveModuleMutation.mutateAsync({ id: module.id, command });
      if (useAuthStore.getState().sessionVersion === sessionVersion) await locateMovedModule(module.id);
    } catch {
      // Reconcile by reading; an uncertain drop never repeats a PATCH.
      if (useAuthStore.getState().sessionVersion === sessionVersion) await locateMovedModule(module.id);
    } finally {
      orderRequestRef.current = false;
    }
  };

  const executeGroupMove = async (group: Pick<ModuleGroupEntity, "id">, command: MoveOrderCommand) => {
    if (!isOrdering || isOrderDisabled || orderRequestRef.current) return;
    orderRequestRef.current = true;
    const sessionVersion = useAuthStore.getState().sessionVersion;
    if (document.activeElement?.id === getOrderHandleId("group", group.id)) {
      movingFocus.current = { kind: "group", id: group.id, session: sessionVersion };
    }
    orderAnchorRef.current = undefined;
    orderGroupLocationRef.current = { id: group.id, page: pageGroups + 1 };
    try {
      const response = await moveGroupMutation.mutateAsync({ id: group.id, command });
      if (useAuthStore.getState().sessionVersion !== sessionVersion) return;
      await reconcileMovedGroup(group.id, response.page);
    } catch {
      if (useAuthStore.getState().sessionVersion === sessionVersion)
        await reconcileMovedGroup(group.id, orderGroupLocationRef.current?.page ?? pageGroups + 1);
    } finally {
      orderRequestRef.current = false;
    }
  };

  const moveModule = async (module: ModuleEntity, direction: "up" | "down") => {
    if (!module.ordering || module.sort_order === undefined || module.module_group_id === undefined) return;
    const neighbor = direction === "up" ? module.ordering.previous : module.ordering.next;
    if (!neighbor) return;
    await executeModuleMove(module, { direction, expected_sort_order: module.sort_order,
      expected_module_group_id: module.module_group_id, expected_neighbor: neighbor, page_size: rowsPerPage });
  };

  const moveGroup = async (group: ModuleGroupEntity, direction: "up" | "down") => {
    if (!group.ordering || group.sort_order === undefined) return;
    const neighbor = direction === "up" ? group.ordering.previous : group.ordering.next;
    if (!neighbor) return;
    await executeGroupMove(group, { direction, expected_sort_order: group.sort_order,
      expected_neighbor: neighbor, page_size: rowsPerPageGroups });
  };

  const dragItems = useMemo<DragOrderItem[]>(() => [
    ...modulesList.flatMap((module): DragOrderItem[] =>
      module.sort_order === undefined || !module.ordering || module.module_group_id === undefined ? [] : [{
        kind: "module", id: module.id, groupId: module.module_group_id,
        sortOrder: module.sort_order, label: getModuleDisplayName(module),
      }]),
    ...groupsList.flatMap((group): DragOrderItem[] => group.sort_order === undefined || !group.ordering ? [] : [{
      kind: "group", id: group.id, sortOrder: group.sort_order, label: getGroupDisplayName(group),
    }]),
  ], [modulesList, groupsList, getModuleDisplayName, getGroupDisplayName]);
  const dragItemsById = useMemo(() => new Map(dragItems.map((item) => [`${item.kind}:${item.id}`, item])), [dragItems]);
  const actorVersion = useAuthStore((state) => state.sessionVersion);
  useEffect(() => {
    const origin = movingFocus.current;
    if (!origin) return;
    if (!isOrdering || origin.session !== actorVersion) {
      movingFocus.current = null;
      return;
    }
    if (isOrderDisabled) return;
    movingFocus.current = null;
    const handle = document.getElementById(getOrderHandleId(origin.kind, origin.id));
    if (document.activeElement === document.body || document.activeElement === handle) {
      (handle ?? document.getElementById(sectionHeadingId(origin.kind)))?.focus();
    }
  }, [actorVersion, isOrderDisabled, isOrdering]);
  const drag = useOrderDrag({
    items: dragItems, disabled: !isOrdering || isOrderDisabled, contextKey: actorVersion,
    onDrop: (source, target, placement) => {
      if (source.kind !== target.kind || source.id === target.id) return;
      if (source.kind === "module") {
        const module = modulesList.find((item) => item.id === source.id);
        if (!module || !source.groupId || source.groupId !== target.groupId) return;
        void executeModuleMove(module, { direction: placement, expected_sort_order: source.sortOrder,
          expected_module_group_id: source.groupId, expected_neighbor: { id: target.id, sort_order: target.sortOrder },
          page_size: rowsPerPage });
      } else {
        const group = groupsList.find((item) => item.id === source.id);
        if (!group) return;
        void executeGroupMove(group, { direction: placement, expected_sort_order: source.sortOrder,
          expected_neighbor: { id: target.id, sort_order: target.sortOrder }, page_size: rowsPerPageGroups });
      }
    },
    onStep: (item, direction) => {
      if (item.kind === "module") {
        const module = modulesList.find((row) => row.id === item.id);
        if (module) void moveModule(module, direction);
      } else {
        const group = groupsList.find((row) => row.id === item.id);
        if (group) void moveGroup(group, direction);
      }
    },
  });
  const isDragging = Boolean(drag.dragState);
  const renderDragHandle = (kind: "module" | "group", id: string) => {
    const item = dragItemsById.get(`${kind}:${id}`);
    if (!isOrdering || !item) return null;
    return <DragOrderHandle item={item} disabled={isOrderDisabled}
      dragging={drag.dragState?.source.kind === kind && drag.dragState.source.id === id}
      bindings={drag.getHandleProps(item)} />;
  };
  const dragRowProps = (kind: "module" | "group", id: string) => {
    const item = dragItemsById.get(`${kind}:${id}`);
    return isOrdering && item ? drag.getRowProps(item) : {};
  };

  const recoverOrdering = async () => {
    if (orderRequestRef.current || isRecoveringOrder || isLocatingOrder) return;
    orderRequestRef.current = true;
    try {
      if (moveModuleMutation.recoveryRequired && !await moveModuleMutation.recover()) return;
      if (moveGroupMutation.recoveryRequired && !await moveGroupMutation.recover()) return;
      if (orderLocationFailed) {
        if (orderAnchorRef.current) await locateMovedModule(orderAnchorRef.current);
        else if (orderGroupLocationRef.current) await reconcileMovedGroup(orderGroupLocationRef.current.id, orderGroupLocationRef.current.page);
      }
    } catch {
      // Failed read-only recovery remains visible and keeps movement disabled.
    } finally {
      orderRequestRef.current = false;
    }
  };

  const groupsExpanded = viewMode === "groups" || isGroupsExpanded;
  const renderModules = showModules && (
    viewMode === "modules" || !groupsExpanded || !isLoadingGroups || hasSettledGroups
  );
  const navigationLocked = isDragging || isOrderPending || isRecoveringOrder || isLocatingOrder;
  const pageLocked = navigationLocked || needsOrderRecovery || orderLocationFailed;
  const moduleHeading = sectionHeadingId("module");
  const groupHeading = sectionHeadingId("group");
  const code = { fontFamily: "monospace", fontSize: "0.75rem", overflowWrap: "anywhere" };
  const createSize = { minHeight: 44, width: { xs: "100%", sm: "auto" } };

  const status = (active?: boolean) => (
    <Chip
      size="small"
      variant="outlined"
      icon={active === undefined ? undefined : active ? <CheckCircleOutlineOutlinedIcon /> : <BlockOutlinedIcon />}
      label={t(active === undefined ? "modules:empty_value" : active ? "modules:status.active" : "modules:status.inactive")}
      sx={{
        color: "text.primary", width: "max-content", borderRadius: 0,
        "& .MuiChip-icon": { color: "inherit", fontSize: 14 },
        "& .MuiChip-label": { px: 0.75 },
      }}
    />
  );

  const readError = (failed: boolean, error: unknown) => {
    if (!failed) return undefined;
    if (!(error instanceof Error)) return t("core:server_error_toast");
    return i18n.exists(error.message) ? i18n.t(error.message) : error.message;
  };

  const groupFilterLabel = (id: string) => t(
    appliedFilterGroupIds.length === 1 && appliedFilterGroupIds[0] === id
      ? "modules:groups.view_all" : "modules:groups.filter_by_group",
  );

  const recordIcon = (kind: CatalogKind, key: string, icon?: string | null) => (
    <Tooltip title={icon || t("modules:form.default_icon")} arrow>
      <Box
        data-testid={`${kind}-icon-${key}`}
        sx={{ display: "inline-flex", alignItems: "center", color: "primary.main" }}
      >
        {kind === "module" ? getModuleIcon(key, icon) : getGroupIcon(key, icon)}
      </Box>
    </Tooltip>
  );

  const recordStatus = (kind: CatalogKind, row: ModuleEntity | ModuleGroupEntity) => (
    <Box sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 0.75 }}>
      {recordIcon(kind, row.key, row.icon)}
      {status(row.is_active)}
    </Box>
  );

  return (
    <CatalogSurface aria-labelledby="module-catalog-title">
      <Box sx={{ display: "grid", gap: 0.75, mb: 1.5 }}>
        <CatalogTitleContainer>
          <CatalogTitle id="module-catalog-title">{t("modules:title")}</CatalogTitle>
          <ViewModuleOutlinedIcon color="primary" />
        </CatalogTitleContainer>
        <PageSubtitle>{t("modules:subtitle")}</PageSubtitle>
      </Box>

      <Box sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 1.5 }}>
        <PerspectiveControls
          value={viewMode}
          exclusive
          size="small"
          aria-label={t("modules:views.label")}
          disabled={navigationLocked}
          onChange={(_, value: ViewMode | null) => { if (value) setViewMode(value); }}
        >
          <ToggleButton value="split"><ViewAgendaOutlinedIcon fontSize="small" />{t("modules:views.split")}</ToggleButton>
          <ToggleButton value="modules"><ViewModuleOutlinedIcon fontSize="small" />{t("modules:views.modules")}</ToggleButton>
          <ToggleButton value="groups"><CategoryOutlinedIcon fontSize="small" />{t("modules:views.groups")}</ToggleButton>
        </PerspectiveControls>
        <OrderModeControls
          isOrdering={isOrdering}
          onToggle={toggleOrdering}
          disabled={
            navigationLocked || isBusyModules || isBusyGroups || isModuleModalOpen || isGroupModalOpen ||
            Boolean(moduleToDelete || groupToDelete || isConfirmToggleOpen || isConfirmToggleGroupOpen)
          }
        />
      </Box>
      <OrderInstructions active={isOrdering} />
      {isOrdering && (needsOrderRecovery || orderLocationFailed) && (
        <Alert severity="error" sx={{ mt: 1.5 }} action={
          <Button variant="outlined" color="inherit" disabled={isRecoveringOrder || isLocatingOrder}
            onClick={() => { void recoverOrdering(); }} sx={{ minHeight: 44 }}>
            {t("modules:ordering.recovery_retry")}
          </Button>
        }>{t("modules:ordering.recovery_required")}</Alert>
      )}

      {showGroups && (
        <CatalogSection aria-labelledby={groupHeading}>
          <CatalogSectionHeading>
            <Box>
              <Box sx={{ display: "flex", alignItems: "baseline", gap: 1, flexWrap: "wrap" }}>
                <CatalogSectionTitle id={groupHeading} tabIndex={-1}>{t("modules:groups.title")}</CatalogSectionTitle>
                {groupsResponse && (
                  <Typography component="span" variant="caption" color="text.secondary">
                    {t("modules:catalog_count", { count: totalGroupsCount })}
                  </Typography>
                )}
              </Box>
              <Typography variant="body2" color="text.secondary">{t("modules:groups.subtitle")}</Typography>
            </Box>
            {!isOrdering && !groupsExpanded && (
            <Button variant="contained" startIcon={<AddCircleOutlinedIcon />} onClick={handleOpenCreateGroupModal}
              disabled={isCrudBusyGroups} sx={createSize}>
              {t("modules:groups.new_group")}
            </Button>
            )}
            {viewMode === "split" && (
              <Tooltip title={t(isGroupsExpanded ? "modules:views.collapse_groups" : "modules:views.expand_groups")} arrow>
                <span>
                  <IconButton
                    aria-label={t(isGroupsExpanded ? "modules:views.collapse_groups" : "modules:views.expand_groups")}
                    aria-expanded={isGroupsExpanded}
                    aria-controls="module-catalog-group-content"
                    disabled={navigationLocked}
                    onClick={() => setIsGroupsExpanded((expanded) => !expanded)}
                    sx={{ width: 44, height: 44 }}
                  >
                    {isGroupsExpanded ? <ExpandLessIcon /> : <ExpandMoreIcon />}
                  </IconButton>
                </span>
              </Tooltip>
            )}
          </CatalogSectionHeading>

          <Collapse id="module-catalog-group-content" in={groupsExpanded} timeout={reducedMotion ? 0 : undefined}>
            {!isOrdering && (
              <CatalogToolbar
                filter={<Filter
                  disabled={isCrudBusyGroups}
                  activeCount={groupActiveFilter === "all" ? 0 : 1}
                  onOpen={() => setGroupActivityDraft(groupActiveFilter)}
                  onFilter={() => { setGroupActiveFilter(groupActivityDraft); setPageGroups(0); }}
                  onClear={() => { setGroupActivityDraft("active"); setGroupActiveFilter("active"); setPageGroups(0); }}
                >
                  <ActiveStatusSelect value={groupActivityDraft} onChange={setGroupActivityDraft} disabled={isCrudBusyGroups} />
                </Filter>}
                selectedFilters={groupActiveFilter !== "all" && <CatalogFilters>
                  <FilterChips
                    label={t(groupActiveFilter === "active" ? "modules:status.active_only" : "modules:status.inactive_only")}
                    disabled={isCrudBusyGroups}
                    onAction={() => { setGroupActiveFilter("all"); setPageGroups(0); }}
                  />
                </CatalogFilters>}
                search={<InputSearch
                  value={searchTermGroups}
                  onChange={(value) => { setSearchTermGroups(value); setPageGroups(0); }}
                  placeholder={t("modules:groups.search_placeholder")}
                  fullWidth
                  disabled={isCrudBusyGroups}
                />}
                actions={groupsExpanded && <Button variant="contained" startIcon={<AddCircleOutlinedIcon />}
                  onClick={handleOpenCreateGroupModal} disabled={isCrudBusyGroups} sx={createSize}>
                  {t("modules:groups.new_group")}
                </Button>}
              />
            )}
            <ModuleCatalogResults
              mobile={isMobile}
              scope="group"
              count={groupsList.length}
              total={groupsResponse ? totalGroupsCount : undefined}
              page={pageGroups}
              pageSize={rowsPerPageGroups}
              pageSizes={[5, 10, 20]}
              loading={isLoadingGroups}
              fetching={isFetchingGroups}
              disabled={isBusyGroups || pageLocked}
              ordering={isOrdering}
              error={readError(isErrorGroups, groupsError)}
              onRetry={() => { void refetchGroups(); }}
              onCreate={handleOpenCreateGroupModal}
              onPage={setPageGroups}
              onPageSize={(size) => { setRowsPerPageGroups(size); setPageGroups(0); }}
            >
              {isMobile ? (
                <Box role="list" sx={{ display: "grid", gap: 1.5, py: 1.5 }}>
                  {groupsList.map((group) => (
                    <DragOrderCard key={group.id} role="listitem" {...dragRowProps("group", group.id)}>
                      <MobileRecordCard
                        title={getGroupDisplayName(group)}
                        disabled={isCrudBusyGroups}
                        actionsTriggerId={rowActionId("group", group.id)}
                        leadingAction={renderDragHandle("group", group.id)}
                        status={recordStatus("group", group)}
                        fields={[
                          { key: "id", label: t("modules:groups.table.id"), value: group.id },
                          { key: "key", label: t("modules:groups.table.key"), value: group.key },
                        ]}
                        primaryAction={isOrdering ? undefined : {
                          key: "filter", label: groupFilterLabel(group.id), onClick: () => handleQuickFilterByGroup(group.id),
                        }}
                        actions={[
                          { key: "update", label: t("modules:actions_menu.update"), icon: <EditOutlinedIcon />, onClick: () => handleOpenEditGroupModal(group) },
                          { key: "toggle", label: t(group.is_active ? "modules:deactivate" : "modules:activate"), disabled: group.is_active === undefined, onClick: () => handleRequestToggleActiveGroup(group) },
                          { key: "delete", label: t("modules:actions_menu.delete"), icon: <DeleteOutlinedIcon />, color: "error", onClick: () => requestDeleteGroup(group) },
                        ]}
                      />
                    </DragOrderCard>
                  ))}
                </Box>
              ) : (
                <CatalogTableScroll tabIndex={0} role="region" aria-label={t("modules:groups.table_region")}>
                  <CatalogDataTable aria-labelledby={groupHeading} sx={{ minWidth: 820 }}>
                    <colgroup>
                      {isOrdering && <col style={{ width: 56 }} />}
                      <col style={{ width: 164 }} /><col style={{ width: 62 }} /><col />
                      <col style={{ width: "23%" }} /><col style={{ width: 112 }} /><col style={{ width: 86 }} />
                    </colgroup>
                    <TableHead>
                      <TableRow>
                        {isOrdering && <DragHandleCell variant="head">{t("modules:ordering.drag_column")}</DragHandleCell>}
                        <TableCell>{t("modules:groups.table.id")}</TableCell>
                        <TableCell align="center">{t("modules:groups.table.icon")}</TableCell>
                        <TableCell>{t("modules:groups.table.name")}</TableCell>
                        <TableCell>{t("modules:groups.table.key")}</TableCell>
                        <TableCell>{t("modules:groups.table.active")}</TableCell>
                        <TableCell align="center">{t("modules:groups.table.actions")}</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {groupsList.map((group) => (
                        <DragOrderTableRow key={group.id} hover {...dragRowProps("group", group.id)}>
                          {isOrdering && <DragHandleCell>{renderDragHandle("group", group.id)}</DragHandleCell>}
                          <TableCell sx={{ ...code, whiteSpace: "nowrap", px: 1 }}>{group.id}</TableCell>
                          <TableCell align="center">{recordIcon("group", group.key, group.icon)}</TableCell>
                          <TableCell component="th" scope="row" sx={{ fontWeight: 600 }}>
                            <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                              <Box component="span" sx={{ minWidth: 0 }}>{getGroupDisplayName(group)}</Box>
                              {!isOrdering && (
                                <Tooltip title={groupFilterLabel(group.id)} arrow>
                                  <span>
                                    <IconButton aria-label={groupFilterLabel(group.id)} onClick={() => handleQuickFilterByGroup(group.id)}
                                      disabled={isCrudBusyGroups || isCrudBusyModules} sx={{ width: 44, height: 44 }}>
                                      <FilterAltOutlinedIcon fontSize="small" />
                                    </IconButton>
                                  </span>
                                </Tooltip>
                              )}
                            </Box>
                          </TableCell>
                          <TableCell sx={code}>{group.key}</TableCell>
                          <TableCell>{status(group.is_active)}</TableCell>
                          <TableCell align="center">
                            <IconButton
                              id={rowActionId("group", group.id)}
                              aria-label={t("modules:row_actions", { name: getGroupDisplayName(group) })}
                              aria-haspopup="menu"
                              aria-expanded={targetGroup?.id === group.id || undefined}
                              aria-controls={targetGroup?.id === group.id ? "module-catalog-group-menu" : undefined}
                              onClick={(event) => handleOpenGroupActionMenu(event, group)}
                              disabled={isCrudBusyGroups}
                              sx={{ width: 44, height: 44 }}
                            ><MoreVertIcon /></IconButton>
                          </TableCell>
                        </DragOrderTableRow>
                      ))}
                    </TableBody>
                  </CatalogDataTable>
                </CatalogTableScroll>
              )}
            </ModuleCatalogResults>
          </Collapse>
        </CatalogSection>
      )}

      {renderModules && (
        <CatalogSection aria-labelledby={moduleHeading}>
          <CatalogSectionTitle id={moduleHeading} tabIndex={-1}>{t("modules:catalog_title")}</CatalogSectionTitle>
          {!isOrdering && <TableToolbar
            filter={(
              <Filter
                disabled={isCrudBusyModules}
                applyDisabled={isBusyModules}
                onOpen={() => {
                  setDraftFilterKeys(appliedFilterKeys);
                  setDraftFilterGroupIds(appliedFilterGroupIds);
                  setDraftFilterActive(appliedFilterActive);
                }}
                onFilter={handleApplyFilters}
                onClear={handleClearFilters}
                activeCount={activeFiltersCount}
                title={t("modules:filter_modal_title")}
                subtitle={t("modules:filter_modal_subtitle")}
              >
                <SelectMultipleInput
                  label={t("modules:table.key")}
                  options={keyFilterOptions}
                  value={draftFilterKeys}
                  onChange={setDraftFilterKeys}
                  placeholder={t("modules:form.key_placeholder")}
                  disabled={isBusyModules || isLoadingAllModules || isFetchingAllModules}
                />
                <SelectMultipleInput
                  label={t("modules:form.group")}
                  options={groupFilterOptions}
                  value={draftFilterGroupIds}
                  onChange={setDraftFilterGroupIds}
                  placeholder={t("modules:form.group_placeholder")}
                  disabled={isBusyModules || isLoadingAllGroups || isFetchingAllGroups}
                />
                <ActiveStatusSelect
                  value={draftFilterActive === null ? "all" : draftFilterActive ? "active" : "inactive"}
                  onChange={(value) => setDraftFilterActive(value === "all" ? null : value === "active")}
                  disabled={isCrudBusyModules}
                />
              </Filter>
            )}
            selectedFilters={activeFiltersCount > 0 && (
              <CatalogFilters>
                {appliedFilterKeys.map((key) => {
                  const option = keyFilterOptions.find((entry) => entry.value === key);
                  return <FilterChips key={key} disabled={isCrudBusyModules} label={t("modules:filter_chips.key", { value: option?.label ?? key })}
                    onAction={() => { setAppliedFilterKeys((items) => items.filter((item) => item !== key)); setPage(0); }} />;
                })}
                {appliedFilterGroupIds.map((id) => {
                  const option = groupFilterOptions.find((entry) => entry.value === id);
                  const group = groupsList.find((entry) => entry.id === id);
                  return <FilterChips key={`group-${id}`} disabled={isCrudBusyModules} label={t("modules:filter_chips.group", { value: option?.label ?? (group ? getGroupDisplayName(group) : id) })}
                    onAction={() => { setAppliedFilterGroupIds((items) => items.filter((item) => item !== id)); setPage(0); }} />;
                })}
                {appliedFilterActive !== null && (
                  <FilterChips
                    disabled={isCrudBusyModules}
                    label={t(appliedFilterActive ? "modules:filter_chips.active_only" : "modules:status.inactive_only")}
                    onAction={() => { setAppliedFilterActive(null); setPage(0); }}
                  />
                )}
              </CatalogFilters>
            )}
            search={(
              <InputSearch
                value={searchTerm}
                onChange={(value) => { setSearchTerm(value); setPage(0); }}
                placeholder={t("modules:search_placeholder")}
                fullWidth
                disabled={isCrudBusyModules}
              />
            )}
            actions={(
              <Button variant="contained" startIcon={<AddCircleOutlinedIcon />} onClick={handleOpenCreateModal}
              disabled={isCrudBusyModules} sx={createSize}>{t("modules:new_module")}</Button>
            )}
          />}

          <ModuleCatalogResults
            mobile={isMobile}
            scope="module"
            count={modulesList.length}
            total={modulesResponse ? totalModulesCount : undefined}
            page={page}
            pageSize={rowsPerPage}
            pageSizes={[5, 10, 25, 50]}
            loading={isLoadingModules}
            fetching={isFetchingModules}
            disabled={isBusyModules || pageLocked}
            ordering={isOrdering}
            error={readError(isErrorModules, modulesError)}
            onRetry={() => { void refetchModules(); }}
            onCreate={handleOpenCreateModal}
            onPage={setPage}
            onPageSize={(size) => { setRowsPerPage(size); setPage(0); }}
          >
            {isMobile ? (
              <Box sx={{ display: "grid", gap: 1.5, py: 1.5 }}>
                {modulePages.map((rows) => {
                  const first = rows[0];
                  const headingId = `module-catalog-parent-${first.id}`;
                  return (
                    <Box component="section" key={first.id} aria-labelledby={headingId}>
                      <GroupSectionHeading id={headingId}>{getGroupDisplayName(first.module_group)}</GroupSectionHeading>
                      <Box role="list" sx={{ display: "grid", gap: 1.5 }}>
                        {rows.map((module) => (
                          <DragOrderCard key={module.id} role="listitem" {...dragRowProps("module", module.id)}>
                            <MobileRecordCard
                              title={getModuleDisplayName(module)}
                              disabled={isCrudBusyModules}
                              actionsTriggerId={rowActionId("module", module.id)}
                              leadingAction={renderDragHandle("module", module.id)}
                              status={recordStatus("module", module)}
                              fields={[
                                { key: "id", label: t("modules:table.id"), value: module.id },
                                { key: "key", label: t("modules:table.key"), value: module.key },
                                { key: "link", label: t("modules:table.link"), value: module.link ?? t("modules:empty_value"), fullWidth: true },
                              ]}
                              primaryAction={module.link && !isOrdering ? {
                                key: "link", label: t("modules:open_link"),
                                onClick: () => window.open(getModuleFullUrl(module.link), "_blank", "noopener,noreferrer"),
                              } : undefined}
                              actions={[
                                { key: "update", label: t("modules:actions_menu.update"), icon: <EditOutlinedIcon />, onClick: () => handleOpenEditModal(module) },
                                { key: "toggle", label: t(module.is_active ? "modules:deactivate" : "modules:activate"), disabled: module.is_active === undefined, onClick: () => handleRequestToggleActive(module) },
                                ...(module.link ? [{ key: "copy-link", label: t("modules:copy_link"), icon: <ContentCopyIcon />, onClick: () => handleCopyLink(getModuleFullUrl(module.link)) }] : []),
                                { key: "delete", label: t("modules:actions_menu.delete"), icon: <DeleteOutlinedIcon />, color: "error", onClick: () => requestDeleteModule(module) },
                              ]}
                            />
                          </DragOrderCard>
                        ))}
                      </Box>
                    </Box>
                  );
                })}
              </Box>
            ) : (
              <CatalogTableScroll tabIndex={0} role="region" aria-label={t("modules:table_region")}>
                <CatalogDataTable aria-labelledby={moduleHeading} sx={{ minWidth: 990 }}>
                  <colgroup>
                    {isOrdering && <col style={{ width: 56 }} />}
                    <col style={{ width: 164 }} /><col style={{ width: 62 }} /><col />
                    <col style={{ width: "18%" }} /><col style={{ width: "23%" }} />
                    <col style={{ width: 104 }} /><col style={{ width: 80 }} />
                  </colgroup>
                  <TableHead>
                    <TableRow>
                      {isOrdering && <DragHandleCell variant="head">{t("modules:ordering.drag_column")}</DragHandleCell>}
                      <TableCell>{t("modules:table.id")}</TableCell>
                      <TableCell align="center">{t("modules:table.icon")}</TableCell>
                      <TableCell>{t("modules:table.name")}</TableCell>
                      <TableCell>{t("modules:table.key")}</TableCell>
                      <TableCell>{t("modules:table.link")}</TableCell>
                      <TableCell>{t("modules:table.active")}</TableCell>
                      <TableCell align="center">{t("modules:table.actions")}</TableCell>
                    </TableRow>
                  </TableHead>
                  {modulePages.map((rows) => (
                    <TableBody key={rows[0].id}>
                      <TableRow>
                        <TableCell component="th" scope="rowgroup" colSpan={isOrdering ? 8 : 7} sx={{ py: 0 }}>
                          <GroupSectionHeading>{getGroupDisplayName(rows[0].module_group)}</GroupSectionHeading>
                        </TableCell>
                      </TableRow>
                      {rows.map((module) => (
                        <DragOrderTableRow key={module.id} hover {...dragRowProps("module", module.id)}>
                          {isOrdering && <DragHandleCell>{renderDragHandle("module", module.id)}</DragHandleCell>}
                          <TableCell sx={{ ...code, whiteSpace: "nowrap", px: 1 }}>{module.id}</TableCell>
                          <TableCell align="center">{recordIcon("module", module.key, module.icon)}</TableCell>
                          <TableCell component="th" scope="row" sx={{ fontWeight: 600 }}>{getModuleDisplayName(module)}</TableCell>
                          <TableCell sx={code}>{module.key}</TableCell>
                          <TableCell>
                            {module.link ? (
                              <Box sx={{ display: "flex", gap: 0.5, alignItems: "center", minWidth: 0 }}>
                                <LinkOutlinedIcon fontSize="small" color="primary" />
                                <Typography component="a" href={getModuleFullUrl(module.link)} target="_blank" rel="noopener noreferrer"
                                  sx={{ ...code, color: "primary.main", minWidth: 0 }} title={getModuleFullUrl(module.link)}>
                                  {module.link}
                                </Typography>
                                <Tooltip title={t("modules:copy_link")} arrow>
                                  <span>
                                    <IconButton aria-label={t("modules:copy_link")} onClick={() => handleCopyLink(getModuleFullUrl(module.link))}
                                      disabled={isCrudBusyModules} sx={{ width: 44, height: 44 }}>
                                      <ContentCopyIcon fontSize="small" />
                                    </IconButton>
                                  </span>
                                </Tooltip>
                              </Box>
                            ) : t("modules:empty_value")}
                          </TableCell>
                          <TableCell>{status(module.is_active)}</TableCell>
                          <TableCell align="center">
                            <IconButton
                              id={rowActionId("module", module.id)}
                              aria-label={t("modules:row_actions", { name: getModuleDisplayName(module) })}
                              aria-haspopup="menu"
                              aria-expanded={targetModule?.id === module.id || undefined}
                              aria-controls={targetModule?.id === module.id ? "module-catalog-module-menu" : undefined}
                              onClick={(event) => handleOpenActionMenu(event, module)}
                              disabled={isCrudBusyModules}
                              sx={{ width: 44, height: 44 }}
                            ><MoreVertIcon /></IconButton>
                          </TableCell>
                        </DragOrderTableRow>
                      ))}
                    </TableBody>
                  ))}
                </CatalogDataTable>
              </CatalogTableScroll>
            )}
          </ModuleCatalogResults>
        </CatalogSection>
      )}

      {/* Module Row Actions Menu */}
      <Menu
        id="module-catalog-module-menu"
        anchorEl={actionMenuAnchor}
        open={Boolean(actionMenuAnchor && !isMobile)}
        onClose={handleCloseActionMenu}
        transformOrigin={{ horizontal: "right", vertical: "top" }}
        anchorOrigin={{ horizontal: "right", vertical: "bottom" }}
        slotProps={{
          paper: { sx: { minWidth: 160 } },
          list: { "aria-labelledby": actionMenuAnchor?.id },
          transition: { onExited: handleCloseActionMenu },
        }}
      >
        <MenuItem
          onClick={() => handleOpenEditModal()}
          disabled={isCrudBusyModules}
        >
          <ListItemIcon>
            <EditOutlinedIcon fontSize="small" color="primary" />
          </ListItemIcon>
          <ListItemText primary={t("modules:actions_menu.update")} />
        </MenuItem>
        {targetModule && targetModule.is_active !== undefined && (
          <MenuItem
            onClick={() => handleRequestToggleActive(targetModule)}
            divider
            disabled={isCrudBusyModules}
          >
            <ListItemIcon>
              {(targetModule.is_active ?? true) ? (
                <BlockOutlinedIcon fontSize="small" color="error" />
              ) : (
                <CheckCircleOutlineOutlinedIcon
                  fontSize="small"
                  color="success"
                />
              )}
            </ListItemIcon>
            <ListItemText
              primary={
                (targetModule.is_active ?? true)
                  ? t("modules:deactivate")
                  : t("modules:activate")
              }
            />
          </MenuItem>
        )}
        {targetModule && (
          <MenuItem
            onClick={() => requestDeleteModule(targetModule)}
            disabled={isCrudBusyModules}
            sx={{ color: "error.main" }}
          >
            <ListItemIcon>
              <DeleteOutlinedIcon
                fontSize="small"
                sx={{ color: "error.main" }}
              />
            </ListItemIcon>
            <ListItemText primary={t("modules:actions_menu.delete")} />
          </MenuItem>
        )}
      </Menu>

      {/* Module Group Row Actions Menu */}
      <Menu
        id="module-catalog-group-menu"
        anchorEl={groupActionMenuAnchor}
        open={Boolean(groupActionMenuAnchor && !isMobile)}
        onClose={handleCloseGroupActionMenu}
        transformOrigin={{ horizontal: "right", vertical: "top" }}
        anchorOrigin={{ horizontal: "right", vertical: "bottom" }}
        slotProps={{
          paper: { sx: { minWidth: 160 } },
          list: { "aria-labelledby": groupActionMenuAnchor?.id },
          transition: { onExited: handleCloseGroupActionMenu },
        }}
      >
        <MenuItem
          onClick={() => handleOpenEditGroupModal()}
          disabled={isCrudBusyGroups}
        >
          <ListItemIcon>
            <EditOutlinedIcon fontSize="small" color="primary" />
          </ListItemIcon>
          <ListItemText primary={t("modules:actions_menu.update")} />
        </MenuItem>
        {targetGroup && targetGroup.is_active !== undefined && (
          <MenuItem
            onClick={() => handleRequestToggleActiveGroup(targetGroup)}
            divider
            disabled={isCrudBusyGroups}
          >
            <ListItemIcon>
              {(targetGroup.is_active ?? true) ? (
                <BlockOutlinedIcon fontSize="small" color="error" />
              ) : (
                <CheckCircleOutlineOutlinedIcon
                  fontSize="small"
                  color="success"
                />
              )}
            </ListItemIcon>
            <ListItemText
              primary={
                (targetGroup.is_active ?? true)
                  ? t("modules:deactivate")
                  : t("modules:activate")
              }
            />
          </MenuItem>
        )}
        {targetGroup && (
          <MenuItem
            onClick={() => requestDeleteGroup(targetGroup)}
            disabled={isCrudBusyGroups}
            sx={{ color: "error.main" }}
          >
            <ListItemIcon>
              <DeleteOutlinedIcon
                fontSize="small"
                sx={{ color: "error.main" }}
              />
            </ListItemIcon>
            <ListItemText primary={t("modules:actions_menu.delete")} />
          </MenuItem>
        )}
      </Menu>

      <ConfirmDialog
        open={Boolean(moduleToDelete)}
        autoFocusCancel
        closeOnEscape
        onExited={returnLayerFocus}
        onClose={() => {
          if (!deleteModuleMutation.isPending) setModuleToDelete(null);
        }}
        onConfirm={confirmDeleteModule}
        isLoading={deleteModuleMutation.isPending}
        confirmDisabled={isBusyModules}
        title={t("modules:confirm_delete_title")}
        message={t("modules:confirm_delete_message", {
          name: moduleToDelete ? getModuleDisplayName(moduleToDelete) : "",
        })}
        confirmText={t("modules:actions_menu.delete")}
        cancelText={t("core:cancel")}
      >
        {deleteModuleMutation.error && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {deleteErrorMessage(deleteModuleMutation.error)}
          </Alert>
        )}
      </ConfirmDialog>
      <ConfirmDialog
        open={Boolean(groupToDelete)}
        autoFocusCancel
        closeOnEscape
        onExited={returnLayerFocus}
        onClose={() => {
          if (!deleteGroupMutation.isPending) setGroupToDelete(null);
        }}
        onConfirm={confirmDeleteGroup}
        isLoading={deleteGroupMutation.isPending}
        confirmDisabled={isBusyGroups}
        title={t("modules:groups.confirm_delete_title")}
        message={t("modules:groups.confirm_delete_message", {
          name: groupToDelete ? getGroupDisplayName(groupToDelete) : "",
        })}
        confirmText={t("modules:actions_menu.delete")}
        cancelText={t("core:cancel")}
      >
        {deleteGroupMutation.error && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {deleteErrorMessage(deleteGroupMutation.error)}
          </Alert>
        )}
      </ConfirmDialog>

      {/* Confirm Toggle Active Dialog for Module */}
      <ConfirmDialog
        open={isConfirmToggleOpen}
        autoFocusCancel
        closeOnEscape
        onExited={returnLayerFocus}
        onClose={handleCloseConfirmToggle}
        onConfirm={handleConfirmToggleActive}
        isLoading={isMutatingModule}
        confirmDisabled={isBusyModules}
        title={
          (moduleToToggle?.is_active ?? true)
            ? t("modules:confirm_deactivate_title")
            : t("modules:confirm_activate_title")
        }
        message={
          (moduleToToggle?.is_active ?? true)
            ? t("modules:confirm_deactivate_message", {
                name: moduleToToggle ? getModuleDisplayName(moduleToToggle) : "",
              })
            : t("modules:confirm_activate_message", {
                name: moduleToToggle ? getModuleDisplayName(moduleToToggle) : "",
              })
        }
        confirmText={
          (moduleToToggle?.is_active ?? true)
            ? t("modules:deactivate")
            : t("modules:activate")
        }
        cancelText={t("core:cancel")}
      >
        {updateModuleMutation.error && (
          <Alert severity="error" sx={{ mt: 2 }}>{getHttpErrorMessage(updateModuleMutation.error)}</Alert>
        )}
      </ConfirmDialog>

      {/* Confirm Toggle Active Dialog for Module Group */}
      <ConfirmDialog
        open={isConfirmToggleGroupOpen}
        autoFocusCancel
        closeOnEscape
        onExited={returnLayerFocus}
        onClose={handleCloseConfirmToggleGroup}
        onConfirm={handleConfirmToggleActiveGroup}
        isLoading={isMutatingGroup}
        confirmDisabled={isBusyGroups}
        title={
          (groupToToggle?.is_active ?? true)
            ? t("modules:groups.confirm_deactivate_title")
            : t("modules:groups.confirm_activate_title")
        }
        message={
          (groupToToggle?.is_active ?? true)
            ? t("modules:groups.confirm_deactivate_message", {
                name: groupToToggle ? getGroupDisplayName(groupToToggle) : "",
              })
            : t("modules:groups.confirm_activate_message", {
                name: groupToToggle ? getGroupDisplayName(groupToToggle) : "",
              })
        }
        confirmText={
          (groupToToggle?.is_active ?? true)
            ? t("modules:deactivate")
            : t("modules:activate")
        }
        cancelText={t("core:cancel")}
      >
        {updateGroupMutation.error && (
          <Alert severity="error" sx={{ mt: 2 }}>{getHttpErrorMessage(updateGroupMutation.error)}</Alert>
        )}
      </ConfirmDialog>

      {/* Module Create / Edit Modal */}
      <ModuleModal
        open={isModuleModalOpen}
        onClose={() => setIsModuleModalOpen(false)}
        onExited={returnLayerFocus}
        onSubmit={handleSaveModule}
        initialData={selectedModuleForEdit}
        isSubmitting={isMutatingModule}
      />

      {/* Module Group Create / Edit Modal */}
      <ModuleGroupModal
        open={isGroupModalOpen}
        onClose={() => setIsGroupModalOpen(false)}
        onExited={returnLayerFocus}
        onSubmit={handleSaveGroup}
        initialData={selectedGroupForEdit}
        isSubmitting={isMutatingGroup}
      />
    </CatalogSurface>
  );
};

const Modules: FC = () => <EditorialThemeProvider><ModulesPage /></EditorialThemeProvider>;

export default Modules;
