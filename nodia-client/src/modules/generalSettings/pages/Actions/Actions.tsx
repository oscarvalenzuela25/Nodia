import type { FC, MouseEvent } from "react";
import { useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Box,
  Button,
  Collapse,
  IconButton,
  ToggleButton,
  ToggleButtonGroup,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import AddCircleOutlinedIcon from "@mui/icons-material/AddCircleOutlined";
import BoltOutlinedIcon from "@mui/icons-material/BoltOutlined";
import ExpandLessIcon from "@mui/icons-material/ExpandLess";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import StorefrontOutlinedIcon from "@mui/icons-material/StorefrontOutlined";
import ViewAgendaOutlinedIcon from "@mui/icons-material/ViewAgendaOutlined";
import { sileo } from "sileo";
import Filter from "../../../../components/Filter";
import ActiveStatusSelect from "../../../../components/Filter/components/ActiveStatusSelect";
import FilterChips from "../../../../components/Filter/components/FilterChips";
import InputSearch from "../../../../components/inputs/InputSearch";
import SelectMultipleInput from "../../../../components/inputs/SelectMultipleInput";
import ConfirmDialog from "../../../../components/ConfirmDialog";
import EditorialThemeProvider from "../../../../providers/EditorialThemeProvider";
import {
  CatalogFilters,
  CatalogSurface,
  CatalogTitle,
  CatalogTitleContainer,
  CatalogToolbar,
} from "../../catalogStyles";
import ActionCatalog from "./components/ActionCatalog";
import ActionMenu from "./components/ActionMenu";
import { actionTriggerId } from "./actionDomIds";
import ActionModal from "./components/ActionModal";
import BusinessActionModal from "./components/BusinessActionModal";
import { ActionSectionTitle } from "./styles";
import {
  useActions,
  useCreateAction,
  useUpdateAction,
  useBusinessActions,
  useCreateBusinessAction,
  useUpdateBusinessAction,
  useDeleteBusinessAction,
  useDeleteAction,
} from "./infrastructure/useServices";
import type {
  ActionItem,
  ActionScope,
  ActionFormData,
  Action,
  BusinessAction,
  BusinessActionFormData,
} from "./types";

type ViewMode = "split" | "system" | "business";

const ActionsPage: FC = () => {
  const { t, i18n } = useTranslation(["actions", "core"]);
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));

  const focusOrigin = useRef<{
    scope: ActionScope;
    element?: HTMLElement;
    id?: string;
  }>(null);

  const recordFocus = (
    scope: ActionScope,
    id?: string,
    element?: HTMLElement,
  ) => {
    const active = document.activeElement;
    focusOrigin.current = {
      scope,
      id,
      element:
        element ??
        (active instanceof HTMLElement && active.tagName === "BUTTON"
          ? active
          : undefined),
    };
  };

  const restoreFocus = () => {
    const origin = focusOrigin.current;
    if (!origin) return;
    focusOrigin.current = null;
    const scopeHeading = document.getElementById(
      "actions-heading-" + origin.scope,
    );
    const rowTrigger =
      origin.id === undefined
        ? null
        : document.getElementById(actionTriggerId(origin.scope, origin.id));
    const trigger = [origin.element, rowTrigger].find(
      (element) =>
        element?.isConnected &&
        !element.matches(":disabled") &&
        element.tagName === "BUTTON" &&
        (element === rowTrigger ||
          scopeHeading?.closest("section")?.contains(element) ||
          element.id === "actions-create-" + origin.scope),
    );
    (trigger ?? scopeHeading)?.focus();
  };

  // Perspective view mode: split, system, business
  const [viewMode, setViewMode] = useState<ViewMode>("split");
  const [isBusinessExpanded, setIsBusinessExpanded] = useState<boolean>(true);
  const [hasSettledBusiness, setHasSettledBusiness] = useState(false);

  // Search and Pagination for System Actions
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [page, setPage] = useState<number>(0);
  const [rowsPerPage, setRowsPerPage] = useState<number>(10);

  // Search and Pagination for Business Actions
  const [searchTermBusiness, setSearchTermBusiness] = useState<string>("");
  const [pageBusiness, setPageBusiness] = useState<number>(0);
  const [rowsPerPageBusiness, setRowsPerPageBusiness] = useState<number>(10);
  const [appliedBusinessActive, setAppliedBusinessActive] = useState<
    boolean | null
  >(true);

  // Filter modal draft state for System Actions
  const [draftFilterActionKeys, setDraftFilterActionKeys] = useState<string[]>(
    [],
  );
  const [draftFilterActive, setDraftFilterActive] = useState<boolean | null>(
    true,
  );

  // Applied filter state for System Actions
  const [appliedFilterActionKeys, setAppliedFilterActionKeys] = useState<
    string[]
  >([]);
  const [appliedFilterActive, setAppliedFilterActive] = useState<
    boolean | null
  >(true);

  // System Action Create / Edit Modal state
  const [isActionModalOpen, setIsActionModalOpen] = useState<boolean>(false);
  const [selectedActionForEdit, setSelectedActionForEdit] =
    useState<ActionFormData | null>(null);

  // Business Action Create / Edit Modal state
  const [isBusinessModalOpen, setIsBusinessModalOpen] =
    useState<boolean>(false);
  const [selectedBusinessActionForEdit, setSelectedBusinessActionForEdit] =
    useState<BusinessActionFormData | null>(null);

  // System Table row actions menu
  const [actionMenuAnchor, setActionMenuAnchor] =
    useState<HTMLButtonElement | null>(null);
  const [targetAction, setTargetAction] = useState<ActionItem | null>(null);

  // Business Table row actions menu
  const [businessActionMenuAnchor, setBusinessActionMenuAnchor] =
    useState<HTMLButtonElement | null>(null);
  const [targetBusinessAction, setTargetBusinessAction] =
    useState<BusinessAction | null>(null);

  // Confirm Active / Inactive Dialog state for System Actions
  const [actionToToggle, setActionToToggle] = useState<ActionItem | null>(null);
  const [isConfirmToggleOpen, setIsConfirmToggleOpen] =
    useState<boolean>(false);

  // Confirm Active / Inactive Dialog state for Business Actions
  const [businessActionToToggle, setBusinessActionToToggle] =
    useState<BusinessAction | null>(null);
  const [isConfirmToggleBusinessOpen, setIsConfirmToggleBusinessOpen] =
    useState<boolean>(false);

  // Confirm Delete Dialog state for Business Actions
  const [businessActionToDelete, setBusinessActionToDelete] =
    useState<BusinessAction | null>(null);
  const [isConfirmDeleteBusinessOpen, setIsConfirmDeleteBusinessOpen] =
    useState<boolean>(false);
  const [isConfirmDeleteOpen, setIsConfirmDeleteOpen] = useState(false);
  const [actionToDelete, setActionToDelete] = useState<ActionItem | null>(null);

  // System Mutations
  const createActionMutation = useCreateAction();
  const updateActionMutation = useUpdateAction();
  const deleteActionMutation = useDeleteAction();
  const isMutatingSystem =
    createActionMutation.isPending ||
    updateActionMutation.isPending ||
    deleteActionMutation.isPending;

  // Business Mutations
  const createBusinessActionMutation = useCreateBusinessAction();
  const updateBusinessActionMutation = useUpdateBusinessAction();
  const deleteBusinessActionMutation = useDeleteBusinessAction();
  const isMutatingBusiness =
    createBusinessActionMutation.isPending ||
    updateBusinessActionMutation.isPending ||
    deleteBusinessActionMutation.isPending;

  const showSystem = viewMode === "split" || viewMode === "system";
  const showBusiness = viewMode === "split" || viewMode === "business";

  // Build Ransack query for System Actions
  const ransackQuery = useMemo(() => {
    const q: Record<string, unknown> = {};
    if (searchTerm.trim()) {
      q.key_cont = searchTerm.trim();
    }
    if (appliedFilterActive !== null) {
      q.is_active_eq = appliedFilterActive;
    }
    if (appliedFilterActionKeys.length > 0) {
      q.key_in = appliedFilterActionKeys;
    }
    return q;
  }, [searchTerm, appliedFilterActive, appliedFilterActionKeys]);

  // Query: All system actions for filter dropdowns (all=true, includes=true)
  const {
    data: allActionsResponse,
    isLoading: isLoadingAllActions,
    isFetching: isFetchingAllActions,
  } = useActions({ all: true, includes: true }, { enabled: showSystem });

  // Query: Paginated system actions with includes
  const {
    data: actionsResponse,
    isLoading,
    isFetching,
    isError,
    isPlaceholderData,
    error,
    refetch,
  } = useActions(
    {
      page: page + 1,
      size: rowsPerPage,
      includes: true,
      q: Object.keys(ransackQuery).length > 0 ? ransackQuery : undefined,
    },
    { enabled: showSystem },
  );

  // Build Ransack query for Business Actions
  const ransackQueryBusiness = useMemo(() => {
    const q: Record<string, unknown> = {};
    if (appliedBusinessActive !== null) q.is_active_eq = appliedBusinessActive;
    if (searchTermBusiness.trim()) {
      q.key_cont = searchTermBusiness.trim();
    }
    return q;
  }, [searchTermBusiness, appliedBusinessActive]);

  // Query: Paginated business actions
  const {
    data: businessActionsResponse,
    isLoading: isLoadingBusiness,
    isFetching: isFetchingBusiness,
    isError: isErrorBusiness,
    isPlaceholderData: isPlaceholderBusiness,
    error: errorBusiness,
    refetch: refetchBusiness,
  } = useBusinessActions(
    {
      page: pageBusiness + 1,
      size: rowsPerPageBusiness,
      q:
        Object.keys(ransackQueryBusiness).length > 0
          ? ransackQueryBusiness
          : undefined,
    },
    { enabled: showBusiness },
  );

  const actions: ActionItem[] = useMemo(() => {
    if (actionsResponse?.data) {
      return actionsResponse.data.map((a: Action) => {
        const keyTrans = a.translates?.find((t) => t.key === "key");
        const commentTrans = a.translates?.find((t) => t.key === "comment");
        const nameTranslations = keyTrans
          ? { es: keyTrans.es, en: keyTrans.en }
          : undefined;
        const descriptionTranslations = commentTrans
          ? { es: commentTrans.es, en: commentTrans.en }
          : undefined;
        const lang = i18n.language?.startsWith("en") ? "en" : "es";
        const altLang = lang === "en" ? "es" : "en";
        const description =
          commentTrans?.[lang] ||
          commentTrans?.[altLang] ||
          a.description ||
          null;
        const name =
          keyTrans?.[lang] ||
          keyTrans?.[altLang] ||
          (i18n.exists(`actions:action_names.${a.key}`)
            ? t(`actions:action_names.${a.key}`)
            : null);

        return {
          id: a.id,
          name,
          key: a.key,
          nameTranslations,
          descriptionTranslations,
          description,
          isActive: a.is_active ?? true,
          translates: a.translates,
        };
      });
    }
    return [];
  }, [actionsResponse, t, i18n]);

  const totalItems = useMemo(() => {
    return actionsResponse?.meta?.total_items ?? actions.length;
  }, [actionsResponse, actions.length]);

  const businessActionsList: BusinessAction[] = useMemo(() => {
    return businessActionsResponse?.data ?? [];
  }, [businessActionsResponse?.data]);

  const totalBusinessItems = useMemo(() => {
    return (
      businessActionsResponse?.meta?.total_items ?? businessActionsList.length
    );
  }, [businessActionsResponse, businessActionsList.length]);

  if (!hasSettledBusiness && (businessActionsResponse || isErrorBusiness)) {
    setHasSettledBusiness(true);
  }

  const lastSystemPage = Math.max(0, Math.ceil(totalItems / rowsPerPage) - 1);
  if (
    actionsResponse &&
    !isPlaceholderData &&
    !isFetching &&
    !isError &&
    page > lastSystemPage
  ) {
    setPage(lastSystemPage);
  }

  const lastBusinessPage = Math.max(
    0,
    Math.ceil(totalBusinessItems / rowsPerPageBusiness) - 1,
  );
  if (
    businessActionsResponse &&
    !isPlaceholderBusiness &&
    !isFetchingBusiness &&
    !isErrorBusiness &&
    pageBusiness > lastBusinessPage
  ) {
    setPageBusiness(lastBusinessPage);
  }

  const handleChangePage = (_: unknown, newPage: number) => {
    setPage(newPage);
  };

  const handleChangeRowsPerPage = (
    event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
  };

  const handleChangePageBusiness = (_: unknown, newPage: number) => {
    setPageBusiness(newPage);
  };

  const handleChangeRowsPerPageBusiness = (
    event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    setRowsPerPageBusiness(parseInt(event.target.value, 10));
    setPageBusiness(0);
  };

  const actionFilterOptions = useMemo(() => {
    const sourceActions =
      allActionsResponse?.data ?? actionsResponse?.data ?? [];
    return sourceActions.map((a: Action) => {
      const keyTrans = a.translates?.find((t) => t.key === "key");
      const lang = i18n.language?.startsWith("en") ? "en" : "es";
      const altLang = lang === "en" ? "es" : "en";
      const name =
        keyTrans?.[lang] ||
        keyTrans?.[altLang] ||
        (i18n.exists(`actions:action_names.${a.key}`)
          ? t(`actions:action_names.${a.key}`)
          : null);
      const label = name ? `${name} (${a.key})` : a.key;
      return {
        value: a.key,
        label,
      };
    });
  }, [allActionsResponse?.data, actionsResponse?.data, t, i18n]);

  // System Action Menu Handlers
  const handleOpenActionMenu = (
    e: MouseEvent<HTMLButtonElement>,
    action: ActionItem,
  ) => {
    setActionMenuAnchor(e.currentTarget);
    setTargetAction(action);
  };

  const handleCloseActionMenu = () => {
    setActionMenuAnchor(null);
    setTargetAction(null);
  };

  const handleOpenCreateModal = (event: MouseEvent<HTMLButtonElement>) => {
    recordFocus("system", undefined, event.currentTarget);
    setSelectedActionForEdit(null);
    setIsActionModalOpen(true);
  };

  const handleOpenEditModal = (action: ActionItem | null = targetAction) => {
    if (action) {
      recordFocus("system", action.id, actionMenuAnchor ?? undefined);
      const keyTrans = action.translates?.find((t) => t.key === "key");
      const commentTrans = action.translates?.find((t) => t.key === "comment");
      setSelectedActionForEdit({
        id: action.id,
        key: action.key,
        nameTranslations: action.nameTranslations ?? {
          es: keyTrans?.es ?? "",
          en: keyTrans?.en ?? "",
        },
        descriptionTranslations: action.descriptionTranslations ?? {
          es: commentTrans?.es ?? "",
          en: commentTrans?.en ?? "",
        },
        description: action.description,
        isActive: action.isActive,
        translates: action.translates,
      });
      setIsActionModalOpen(true);
    }
    handleCloseActionMenu();
  };

  // Business Action Menu Handlers
  const handleOpenBusinessActionMenu = (
    e: MouseEvent<HTMLButtonElement>,
    action: BusinessAction,
  ) => {
    setBusinessActionMenuAnchor(e.currentTarget);
    setTargetBusinessAction(action);
  };

  const handleCloseBusinessActionMenu = () => {
    setBusinessActionMenuAnchor(null);
    setTargetBusinessAction(null);
  };

  const handleOpenCreateBusinessModal = (
    event: MouseEvent<HTMLButtonElement>,
  ) => {
    recordFocus("business", undefined, event.currentTarget);
    setSelectedBusinessActionForEdit(null);
    setIsBusinessModalOpen(true);
  };

  const handleOpenEditBusinessModal = (
    action: BusinessAction | null = targetBusinessAction,
  ) => {
    if (action) {
      recordFocus("business", action.id, businessActionMenuAnchor ?? undefined);
      const keyTrans = action.translates?.find((t) => t.key === "key");
      const descTrans = action.translates?.find(
        (t) => t.key === "description" || t.key === "comment",
      );
      setSelectedBusinessActionForEdit({
        id: action.id,
        key: action.key,
        is_active: action.is_active ?? true,
        has_description: action.has_description ?? false,
        nameTranslations: {
          es: keyTrans?.es ?? "",
          en: keyTrans?.en ?? "",
        },
        descriptionTranslations: {
          es: descTrans?.es ?? "",
          en: descTrans?.en ?? "",
        },
        translates: action.translates,
      });
      setIsBusinessModalOpen(true);
    }
    handleCloseBusinessActionMenu();
  };

  // Submit System Action
  const handleSaveAction = async (data: ActionFormData) => {
    try {
      if (data.id) {
        await updateActionMutation.mutateAsync({
          actionId: data.id,
          payload: {
            key: data.key,
            is_active: data.isActive,
            translates: data.translates,
          },
        });
      } else {
        await createActionMutation.mutateAsync({
          key: data.key,
          is_active: data.isActive,
          translates: data.translates,
        });
      }
      setIsActionModalOpen(false);
    } catch {
      // Handled by mutation onError sileo toast
    }
  };

  // Submit Business Action
  const handleSaveBusinessAction = async (data: BusinessActionFormData) => {
    try {
      if (data.id) {
        await updateBusinessActionMutation.mutateAsync({
          actionId: data.id,
          payload: {
            key: data.key,
            is_active: data.is_active,
            has_description: data.has_description,
            translates: data.translates,
          },
        });
      } else {
        await createBusinessActionMutation.mutateAsync({
          key: data.key,
          is_active: data.is_active,
          has_description: data.has_description,
          translates: data.translates,
        });
      }
      setIsBusinessModalOpen(false);
    } catch {
      // Handled by mutation onError sileo toast
    }
  };

  // Toggle active for System Action
  const handleRequestToggleActive = (action: ActionItem) => {
    recordFocus("system", action.id, actionMenuAnchor ?? undefined);
    setActionToToggle(action);
    setIsConfirmToggleOpen(true);
    handleCloseActionMenu();
  };

  const handleCloseConfirmToggle = () => {
    setIsConfirmToggleOpen(false);
  };

  const handleConfirmToggleActive = async () => {
    if (!actionToToggle || isBusySystem) return;
    try {
      await updateActionMutation.mutateAsync({
        actionId: actionToToggle.id,
        payload: {
          is_active: !actionToToggle.isActive,
        },
      });
      setIsConfirmToggleOpen(false);
    } catch {
      // Handled by mutation onError sileo toast
    }
  };

  // Toggle active for Business Action
  const handleRequestToggleActiveBusiness = (action: BusinessAction) => {
    recordFocus("business", action.id, businessActionMenuAnchor ?? undefined);
    setBusinessActionToToggle(action);
    setIsConfirmToggleBusinessOpen(true);
    handleCloseBusinessActionMenu();
  };

  const handleCloseConfirmToggleBusiness = () => {
    setIsConfirmToggleBusinessOpen(false);
  };

  const handleConfirmToggleActiveBusiness = async () => {
    if (!businessActionToToggle || isBusyBusiness) return;
    try {
      await updateBusinessActionMutation.mutateAsync({
        actionId: businessActionToToggle.id,
        payload: {
          is_active: !businessActionToToggle.is_active,
        },
      });
      setIsConfirmToggleBusinessOpen(false);
    } catch {
      // Handled by mutation onError sileo toast
    }
  };

  // Delete for Business Action
  const handleRequestDeleteBusiness = (action: BusinessAction) => {
    recordFocus("business", action.id, businessActionMenuAnchor ?? undefined);
    setBusinessActionToDelete(action);
    setIsConfirmDeleteBusinessOpen(true);
    handleCloseBusinessActionMenu();
  };

  const handleCloseConfirmDeleteBusiness = () => {
    setIsConfirmDeleteBusinessOpen(false);
  };

  const handleConfirmDeleteBusiness = async () => {
    if (!businessActionToDelete || isBusyBusiness) return;
    try {
      await deleteBusinessActionMutation.mutateAsync(businessActionToDelete.id);
      setIsConfirmDeleteBusinessOpen(false);
    } catch {
      // Handled by mutation onError sileo toast
    }
  };

  const handleCopyId = (id: string) => {
    navigator.clipboard.writeText(id);
    sileo.info({
      title: t("actions:copy"),
      description: t("actions:copied"),
    });
  };

  const handleRequestDeleteAction = (action: ActionItem) => {
    recordFocus("system", action.id, actionMenuAnchor ?? undefined);
    setActionToDelete(action);
    setIsConfirmDeleteOpen(true);
    handleCloseActionMenu();
  };

  const handleConfirmDeleteAction = async () => {
    if (!actionToDelete || isBusySystem) return;
    try {
      await deleteActionMutation.mutateAsync(actionToDelete.id);
      setIsConfirmDeleteOpen(false);
    } catch {
      // Mutation owns the toast; preserve the target for review and retry.
    }
  };

  // Filter application for System Actions
  const handleApplyFilters = () => {
    setAppliedFilterActionKeys(draftFilterActionKeys);
    setAppliedFilterActive(draftFilterActive);
    setPage(0);
  };

  const handleClearFilters = () => {
    setDraftFilterActionKeys([]);
    setDraftFilterActive(true);
    setAppliedFilterActionKeys([]);
    setAppliedFilterActive(true);
    setPage(0);
  };

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (appliedFilterActionKeys.length > 0)
      count += appliedFilterActionKeys.length;
    if (appliedFilterActive !== null) count += 1;
    return count;
  }, [appliedFilterActionKeys, appliedFilterActive]);

  // Business Action helper functions
  const getBusinessActionDisplayName = (ba: BusinessAction) => {
    const lang = i18n.language?.startsWith("en") ? "en" : "es";
    const altLang = lang === "en" ? "es" : "en";
    const keyTrans = ba.translates?.find((tr) => tr.key === "key");
    return keyTrans?.[lang] || keyTrans?.[altLang] || ba.key;
  };

  const getBusinessActionDescription = (ba: BusinessAction) => {
    const lang = i18n.language?.startsWith("en") ? "en" : "es";
    const altLang = lang === "en" ? "es" : "en";
    const descTrans = ba.translates?.find(
      (tr) => tr.key === "description" || tr.key === "comment",
    );
    return descTrans?.[lang] || descTrans?.[altLang] || null;
  };

  const isBusySystem = isLoading || isFetching || isMutatingSystem;
  const isBusyBusiness =
    isLoadingBusiness || isFetchingBusiness || isMutatingBusiness;

  const getReadError = (failed: boolean, failure: unknown) =>
    failed
      ? failure instanceof Error
        ? failure.message
        : t("actions:error_state.description")
      : undefined;

  const businessExpanded = viewMode === "business" || isBusinessExpanded;
  // Both queries start together. In split view the initial business result sets
  // the position of the lower section, including its keyboard targets.
  const renderSystemSection =
    showSystem &&
    (viewMode === "system" ||
      !businessExpanded ||
      !isLoadingBusiness ||
      hasSettledBusiness);
  const segmentation = {
    "& button.MuiToggleButton-root": {
      minHeight: 44,
      px: 1.5,
      gap: 0.75,
      borderRadius: 0,
      textTransform: "none",
      lineHeight: 1.2,
    },
  };
  const businessCreateButton = (
    <Button
      id="actions-create-business"
      variant="contained"
      startIcon={<AddCircleOutlinedIcon />}
      onClick={handleOpenCreateBusinessModal}
      disabled={isBusyBusiness}
      sx={{
        minHeight: 44,
        ...(!businessExpanded && { gridColumn: { xs: "1 / -1", sm: 3 } }),
      }}
    >
      {t("actions:new_business_action")}
    </Button>
  );

  const confirmations = {
    autoFocusCancel: true,
    closeOnEscape: true,
    cancelText: t("core:cancel"),
    onExited: restoreFocus,
  };

  return (
    <CatalogSurface aria-labelledby="actions-title">
      <Box component="header" sx={{ mb: 3 }}>
        <CatalogTitleContainer>
          <CatalogTitle id="actions-title">{t("actions:title")}</CatalogTitle>
          <BoltOutlinedIcon aria-hidden="true" color="primary" />
        </CatalogTitleContainer>
        <ToggleButtonGroup
          value={viewMode}
          exclusive
          onChange={(_, value: ViewMode | null) => {
            if (!value) return;
            handleCloseActionMenu();
            handleCloseBusinessActionMenu();
            setViewMode(value);
          }}
          size="small"
          aria-label={t("actions:view_mode_label")}
          sx={{
            ...segmentation,
            mt: 1,
            width: "100%",
            maxWidth: { sm: "max-content" },
            "& button": { flex: { xs: "1 1 0", sm: "0 1 auto" } },
          }}
        >
          {[
            {
              value: "split",
              icon: <ViewAgendaOutlinedIcon fontSize="small" />,
            },
            { value: "system", icon: <BoltOutlinedIcon fontSize="small" /> },
            {
              value: "business",
              icon: <StorefrontOutlinedIcon fontSize="small" />,
            },
          ].map(({ value, icon }) => (
            <ToggleButton
              key={value}
              value={value}
              aria-label={t("actions:view_mode_" + value)}
            >
              <Box
                component="span"
                aria-hidden="true"
                sx={{ display: { xs: "none", sm: "inline-flex" } }}
              >
                {icon}
              </Box>
              <Box
                component="span"
                sx={{ display: { xs: "inline", sm: "none" } }}
              >
                {t("actions:view_mode_short." + value)}
              </Box>
              <Box
                component="span"
                sx={{ display: { xs: "none", sm: "inline" } }}
              >
                {t("actions:view_mode_" + value)}
              </Box>
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      </Box>

      {showBusiness && (
        <Box
          component="section"
          aria-labelledby="actions-heading-business"
          sx={{ mb: showSystem ? 3 : 0 }}
        >
          <Box
            component="header"
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "minmax(0, 1fr) auto",
                sm: "minmax(0, 1fr) auto auto",
              },
              alignItems: "center",
              gap: 1,
              mb: businessExpanded ? 0 : 1.5,
            }}
          >
            <ActionSectionTitle id="actions-heading-business" tabIndex={-1}>
              {t("actions:business_actions_title")}
            </ActionSectionTitle>
            {viewMode === "split" && (
              <IconButton
                onClick={() => setIsBusinessExpanded((expanded) => !expanded)}
                aria-label={t(
                  isBusinessExpanded
                    ? "actions:collapse_business"
                    : "actions:expand_business",
                )}
                aria-expanded={isBusinessExpanded}
                aria-controls="actions-business-content"
                sx={{ width: 44, height: 44 }}
              >
                {isBusinessExpanded ? <ExpandLessIcon /> : <ExpandMoreIcon />}
              </IconButton>
            )}
            {!businessExpanded && businessCreateButton}
          </Box>
          <Collapse in={businessExpanded} id="actions-business-content">
            <CatalogToolbar
              sx={{
                gridTemplateColumns: { sm: "minmax(0, 20rem) 1fr auto" },
                "& > :nth-child(2)": {
                  gridColumn: { xs: "1 / -1", sm: "1 / 3", md: 2 },
                },
                "& > :last-child": { gridColumn: { xs: "1 / -1", sm: 3 } },
                "& > :first-child": { gridColumn: { xs: "1 / -1", md: 1 } },
              }}
            >
              <InputSearch
                value={searchTermBusiness}
                onChange={(value) => {
                  setSearchTermBusiness(value);
                  setPageBusiness(0);
                }}
                placeholder={t("actions:search_business_actions_placeholder")}
                variant="outlined"
                fullWidth
                disabled={isBusyBusiness}
              />
              <ToggleButtonGroup
                value={
                  appliedBusinessActive === null
                    ? "all"
                    : appliedBusinessActive
                      ? "active"
                      : "inactive"
                }
                exclusive
                disabled={isBusyBusiness}
                aria-label={t("actions:business_status_filter")}
                onChange={(_, value: string | null) => {
                  if (!value) return;
                  setAppliedBusinessActive(
                    value === "all" ? null : value === "active",
                  );
                  setPageBusiness(0);
                }}
                sx={{
                  ...segmentation,
                  justifySelf: { md: "end" },
                  "& button": { flex: "1 1 0" },
                }}
              >
                <ToggleButton value="active">
                  {t("actions:status_filter.active")}
                </ToggleButton>
                <ToggleButton value="inactive">
                  {t("actions:status_filter.inactive")}
                </ToggleButton>
                <ToggleButton value="all">
                  {t("actions:status_filter.all")}
                </ToggleButton>
              </ToggleButtonGroup>
              {businessExpanded && businessCreateButton}
            </CatalogToolbar>
            <ActionCatalog
              scope="business"
              headingId="actions-heading-business"
              mobile={isMobile}
              rows={businessActionsList.map((action) => ({
                id: action.id,
                key: action.key,
                name: getBusinessActionDisplayName(action),
                description: getBusinessActionDescription(action),
                isActive: action.is_active ?? true,
                value: action,
              }))}
              busy={isBusyBusiness}
              loading={isLoadingBusiness}
              fetching={isFetchingBusiness}
              errorMessage={getReadError(isErrorBusiness, errorBusiness)}
              total={businessActionsResponse ? totalBusinessItems : undefined}
              page={pageBusiness}
              pageSize={rowsPerPageBusiness}
              onRetry={() => {
                void refetchBusiness();
              }}
              onPageChange={handleChangePageBusiness}
              onPageSizeChange={handleChangeRowsPerPageBusiness}
              menuAnchor={businessActionMenuAnchor}
              onCreate={handleOpenCreateBusinessModal}
              onEdit={handleOpenEditBusinessModal}
              onToggle={handleRequestToggleActiveBusiness}
              onDelete={handleRequestDeleteBusiness}
              onCopy={handleCopyId}
              onMenu={handleOpenBusinessActionMenu}
            />
          </Collapse>
        </Box>
      )}

      {renderSystemSection && (
        <Box component="section" aria-labelledby="actions-heading-system">
          <Box component="header">
            <ActionSectionTitle id="actions-heading-system" tabIndex={-1}>
              {t("actions:view_mode_system")}
            </ActionSectionTitle>
          </Box>
          <CatalogToolbar>
            <InputSearch
              value={searchTerm}
              onChange={(value) => {
                setSearchTerm(value);
                setPage(0);
              }}
              placeholder={t("actions:search_placeholder")}
              variant="outlined"
              fullWidth
              disabled={isBusySystem}
            />
            <Filter
              disabled={isBusySystem}
              applyDisabled={isBusySystem}
              onOpen={() => {
                setDraftFilterActive(appliedFilterActive);
                setDraftFilterActionKeys(appliedFilterActionKeys);
              }}
              onFilter={handleApplyFilters}
              onClear={handleClearFilters}
              activeCount={activeFiltersCount}
              title={t("actions:filter_modal_title")}
              subtitle={t("actions:filter_modal_subtitle")}
            >
              <SelectMultipleInput
                label={t("actions:table.key")}
                options={actionFilterOptions}
                value={draftFilterActionKeys}
                onChange={setDraftFilterActionKeys}
                placeholder={t("actions:form.key_placeholder")}
                disabled={
                  isLoadingAllActions || isFetchingAllActions || isBusySystem
                }
              />
              <ActiveStatusSelect
                value={
                  draftFilterActive === null
                    ? "all"
                    : draftFilterActive
                      ? "active"
                      : "inactive"
                }
                onChange={(value) =>
                  setDraftFilterActive(
                    value === "all" ? null : value === "active",
                  )
                }
                disabled={isBusySystem}
              />
            </Filter>
            <Button
              id="actions-create-system"
              variant="contained"
              startIcon={<AddCircleOutlinedIcon />}
              onClick={handleOpenCreateModal}
              disabled={isBusySystem}
            >
              {t("actions:new_action")}
            </Button>
          </CatalogToolbar>
          {activeFiltersCount > 0 && (
            <CatalogFilters>
              {appliedFilterActionKeys.map((actionKey) => (
                <FilterChips
                  disabled={isBusySystem}
                  key={actionKey}
                  label={t("actions:filter_chips.action", {
                    value:
                      actionFilterOptions.find(
                        (option) => option.value === actionKey,
                      )?.label ?? actionKey,
                  })}
                  onAction={() => {
                    setAppliedFilterActionKeys((keys) =>
                      keys.filter((key) => key !== actionKey),
                    );
                    setPage(0);
                  }}
                />
              ))}
              {appliedFilterActive !== null && (
                <FilterChips
                  disabled={isBusySystem}
                  label={t(
                    appliedFilterActive
                      ? "actions:filter_chips.active_only"
                      : "actions:status_filter.inactive",
                  )}
                  onAction={() => {
                    setAppliedFilterActive(null);
                    setPage(0);
                  }}
                />
              )}
            </CatalogFilters>
          )}
          <ActionCatalog
            scope="system"
            headingId="actions-heading-system"
            mobile={isMobile}
            rows={actions.map((action) => ({
              id: action.id,
              key: action.key,
              name: action.name || action.key,
              description: action.description ?? null,
              isActive: action.isActive,
              value: action,
            }))}
            busy={isBusySystem}
            loading={isLoading}
            fetching={isFetching}
            errorMessage={getReadError(isError, error)}
            total={actionsResponse ? totalItems : undefined}
            page={page}
            pageSize={rowsPerPage}
            onRetry={() => {
              void refetch();
            }}
            onPageChange={handleChangePage}
            onPageSizeChange={handleChangeRowsPerPage}
            menuAnchor={actionMenuAnchor}
            onCreate={handleOpenCreateModal}
            onEdit={handleOpenEditModal}
            onToggle={handleRequestToggleActive}
            onDelete={handleRequestDeleteAction}
            onCopy={handleCopyId}
            onMenu={handleOpenActionMenu}
          />
        </Box>
      )}

      <ActionMenu
        scope="system"
        anchor={actionMenuAnchor}
        row={targetAction}
        active={targetAction?.isActive ?? true}
        busy={isBusySystem}
        isMobile={isMobile}
        onClose={handleCloseActionMenu}
        onEdit={handleOpenEditModal}
        onToggle={handleRequestToggleActive}
        onDelete={handleRequestDeleteAction}
      />
      <ActionMenu
        scope="business"
        anchor={businessActionMenuAnchor}
        row={targetBusinessAction}
        active={targetBusinessAction?.is_active ?? true}
        busy={isBusyBusiness}
        isMobile={isMobile}
        onClose={handleCloseBusinessActionMenu}
        onEdit={handleOpenEditBusinessModal}
        onToggle={handleRequestToggleActiveBusiness}
        onDelete={handleRequestDeleteBusiness}
      />

      <ConfirmDialog
        {...confirmations}
        open={isConfirmToggleOpen}
        onClose={handleCloseConfirmToggle}
        onConfirm={handleConfirmToggleActive}
        isLoading={isMutatingSystem}
        confirmDisabled={isBusySystem}
        title={t(
          actionToToggle?.isActive
            ? "actions:confirm_deactivate_title"
            : "actions:confirm_activate_title",
        )}
        message={t(
          actionToToggle?.isActive
            ? "actions:confirm_deactivate_message"
            : "actions:confirm_activate_message",
          {
            name: actionToToggle?.key,
            catalog: t("actions:view_mode_system"),
          },
        )}
        confirmText={t(
          actionToToggle?.isActive ? "actions:deactivate" : "actions:activate",
        )}
      />
      <ConfirmDialog
        {...confirmations}
        open={isConfirmToggleBusinessOpen}
        onClose={handleCloseConfirmToggleBusiness}
        onConfirm={handleConfirmToggleActiveBusiness}
        isLoading={isMutatingBusiness}
        confirmDisabled={isBusyBusiness}
        title={t(
          businessActionToToggle?.is_active
            ? "actions:confirm_deactivate_title"
            : "actions:confirm_activate_title",
        )}
        message={t(
          businessActionToToggle?.is_active
            ? "actions:confirm_deactivate_message"
            : "actions:confirm_activate_message",
          {
            name: businessActionToToggle?.key,
            catalog: t("actions:view_mode_business"),
          },
        )}
        confirmText={t(
          businessActionToToggle?.is_active
            ? "actions:deactivate"
            : "actions:activate",
        )}
      />
      <ConfirmDialog
        {...confirmations}
        open={isConfirmDeleteBusinessOpen}
        onClose={handleCloseConfirmDeleteBusiness}
        onConfirm={handleConfirmDeleteBusiness}
        isLoading={deleteBusinessActionMutation.isPending}
        confirmDisabled={isBusyBusiness}
        title={t("actions:confirm_delete_title")}
        message={t("actions:confirm_delete_message", {
          name: businessActionToDelete?.key,
        })}
        confirmText={t("actions:delete")}
      />
      <ConfirmDialog
        {...confirmations}
        open={isConfirmDeleteOpen}
        onClose={() => setIsConfirmDeleteOpen(false)}
        onConfirm={handleConfirmDeleteAction}
        isLoading={deleteActionMutation.isPending}
        confirmDisabled={isBusySystem}
        title={t("actions:confirm_delete_general_title")}
        message={t("actions:confirm_delete_general_message", {
          name:
            actionToDelete?.name && actionToDelete.name !== actionToDelete.key
              ? actionToDelete.name + " (" + actionToDelete.key + ")"
              : actionToDelete?.key,
        })}
        confirmText={t("actions:delete")}
      />
      <ActionModal
        open={isActionModalOpen}
        onClose={() => setIsActionModalOpen(false)}
        onExited={restoreFocus}
        onSubmit={handleSaveAction}
        initialData={selectedActionForEdit}
        isSubmitting={isMutatingSystem}
      />
      <BusinessActionModal
        open={isBusinessModalOpen}
        onClose={() => setIsBusinessModalOpen(false)}
        onExited={restoreFocus}
        onSubmit={handleSaveBusinessAction}
        initialData={selectedBusinessActionForEdit}
        isSubmitting={isMutatingBusiness}
      />
    </CatalogSurface>
  );
};

export default function Actions() {
  return (
    <EditorialThemeProvider>
      <ActionsPage />
    </EditorialThemeProvider>
  );
}
