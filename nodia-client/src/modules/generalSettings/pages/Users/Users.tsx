import type { FC, MouseEvent } from "react";
import { useState, useMemo, useCallback, useId, useRef } from "react";
import { useTranslation } from "react-i18next";
import {
  Box,
  Chip,
  Button,
  IconButton,
  Avatar,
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
  LinearProgress,
  Alert,
  AlertTitle,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import AddReactionOutlinedIcon from "@mui/icons-material/AddReactionOutlined";
import PersonAddAlt1OutlinedIcon from "@mui/icons-material/PersonAddAlt1Outlined";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import BlockOutlinedIcon from "@mui/icons-material/BlockOutlined";
import CheckCircleOutlineOutlinedIcon from "@mui/icons-material/CheckCircleOutlineOutlined";
import { Skeleton } from "boneyard-js/react";
import CatalogLoading from "../../CatalogLoading";
import { sileo } from "sileo";
import { readableColor } from "@nodia/ui-preferences/contrast";

import Filter from "../../../../components/Filter";
import ActiveStatusSelect from "../../../../components/Filter/components/ActiveStatusSelect";
import FilterChips from "../../../../components/Filter/components/FilterChips";
import InputSearch from "../../../../components/inputs/InputSearch";
import SelectMultipleInput from "../../../../components/inputs/SelectMultipleInput";
import BaseModal from "../../../../components/BaseModal";
import ConfirmDialog from "../../../../components/ConfirmDialog";
import MobileRecordCard from "../../../../components/MobileRecordCard";
import EditorialThemeProvider from "../../../../providers/EditorialThemeProvider";
import UserModal from "./components/UserModal";
import type { UserFormData } from "./components/UserModal";
import {
  useUsers,
  useCreateUser,
  useUpdateUser,
} from "./infrastructure/useServices";
import { useRoles } from "../Roles";
import { useModules } from "../Modules";
import { formatEntityLabel, type EntityWithTranslates } from "./utils";
import type { User } from "./types";
import {
  CatalogSurface,
  CatalogTitleContainer,
  CatalogTitle,
  CatalogFilters,
  CatalogToolbar,
  CatalogTablePanel,
  CatalogTableScroll,
  CatalogPagination,
} from "../../catalogStyles";
import { PageSubtitle } from "../../styles";
import {
  PageHeader,
  UserTable,
  UserInfo,
  AssignmentButton,
  AssignmentList,
} from "./styles";

type AssignmentScope = "roles" | "modules";

const Users: FC = () => {
  const { t, i18n } = useTranslation(["users", "modules", "roles", "core"]);

  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const catalogId = useId();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const focusOrigin = useRef<{ element?: HTMLElement; row?: string }>(undefined);
  const menuId = `${catalogId}-menu`;
  const rowActionId = (id: string) => `${catalogId}-actions-${id}`;
  const assignmentId = (id: string, scope: AssignmentScope) => `${catalogId}-${scope}-${id}`;

  const [searchTerm, setSearchTerm] = useState<string>("");
  const [page, setPage] = useState<number>(0);
  const [rowsPerPage, setRowsPerPage] = useState<number>(10);

  // Filter modal draft state
  const [draftFilterNames, setDraftFilterNames] = useState<string[]>([]);
  const [draftFilterEmails, setDraftFilterEmails] = useState<string[]>([]);
  const [draftFilterRoles, setDraftFilterRoles] = useState<string[]>([]);
  const [draftFilterModules, setDraftFilterModules] = useState<string[]>([]);
  const [draftFilterActive, setDraftFilterActive] = useState<boolean | null>(true);

  // Applied filter state
  const [appliedFilterNames, setAppliedFilterNames] = useState<string[]>([]);
  const [appliedFilterEmails, setAppliedFilterEmails] = useState<string[]>([]);
  const [appliedFilterRoles, setAppliedFilterRoles] = useState<string[]>([]);
  const [appliedFilterModules, setAppliedFilterModules] = useState<string[]>(
    [],
  );
  const [appliedFilterActive, setAppliedFilterActive] = useState<
    boolean | null
  >(true);

  // User Create / Edit Modal state
  const [isUserModalOpen, setIsUserModalOpen] = useState<boolean>(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [assignmentDialog, setAssignmentDialog] = useState<{
    user: User;
    scope: AssignmentScope;
    open: boolean;
  } | null>(null);
  const initialData = useMemo<UserFormData | null>(() => selectedUser && ({
    id: selectedUser.id,
    name: selectedUser.name,
    email: selectedUser.email,
    roles: selectedUser.roles.map((role) => typeof role === "string" ? role : role.id),
    modules: (selectedUser.modules ?? []).map((module) => typeof module === "string" ? module : module.id),
    isActive: selectedUser.is_active,
    imageUrl: selectedUser.image_url ?? null,
  }), [selectedUser]);

  // Table row actions menu
  const [actionMenuAnchor, setActionMenuAnchor] =
    useState<HTMLButtonElement | null>(null);
  const [actionUser, setActionUser] = useState<User | null>(null);

  // Confirm Active / Inactive Dialog state
  const [userToToggle, setUserToToggle] = useState<User | null>(null);
  const [isConfirmToggleOpen, setIsConfirmToggleOpen] =
    useState<boolean>(false);

  // Build Ransack query
  const ransackQuery = useMemo(() => {
    const q: Record<string, unknown> = {};
    if (searchTerm.trim()) {
      q.name_cont = searchTerm.trim();
    }
    if (appliedFilterNames.length > 0) {
      q.name_in = appliedFilterNames;
    }
    if (appliedFilterEmails.length > 0) {
      q.email_in = appliedFilterEmails;
    }
    if (appliedFilterRoles.length > 0) {
      q.roles_id_in = appliedFilterRoles;
    }
    if (appliedFilterModules.length > 0) {
      q.modules_id_in = appliedFilterModules;
    }
    if (appliedFilterActive !== null) {
      q.is_active_eq = appliedFilterActive;
    }
    return q;
  }, [
    searchTerm,
    appliedFilterNames,
    appliedFilterEmails,
    appliedFilterRoles,
    appliedFilterModules,
    appliedFilterActive,
  ]);

  // Table users fetch (Endpoint 1: paginated with relations)
  const {
    data: usersResponse,
    isLoading,
    isFetching,
    isPlaceholderData,
    isError,
    refetch,
  } = useUsers({
    page: page + 1,
    size: rowsPerPage,
    q: Object.keys(ransackQuery).length > 0 ? ransackQuery : undefined,
  });

  // Filter users fetch (Endpoint 1 with all=true and includes=false)
  const {
    data: filterUsersResponse,
    isLoading: isLoadingFilterUsers,
    isFetching: isFetchingFilterUsers,
  } = useUsers({
    all: true,
    includes: false,
  });

  // Filter roles fetch (all=true and includes=false)
  const {
    data: filterRolesResponse,
    isLoading: isLoadingFilterRoles,
    isFetching: isFetchingFilterRoles,
  } = useRoles({
    all: true,
    includes: false,
  });

  // Filter modules fetch (all=true and includes=false)
  const {
    data: filterModulesResponse,
    isLoading: isLoadingFilterModules,
    isFetching: isFetchingFilterModules,
  } = useModules({
    all: true,
    includes: false,
  });

  const createUserMutation = useCreateUser();
  const updateUserMutation = useUpdateUser();

  const isMutating =
    createUserMutation.isPending || updateUserMutation.isPending;

  const isBusy = isLoading || isFetching || isMutating;

  const users = usersResponse?.data ?? [];
  const total = usersResponse?.meta.total_items ?? 0;
  const lastPage = Math.max(0, Math.ceil(total / rowsPerPage) - 1);
  if (usersResponse && !isPlaceholderData && !isFetching && !isError && page > lastPage) {
    setPage(lastPage);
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

  const handleOpenActionMenu = (
    e: MouseEvent<HTMLButtonElement>,
    user: User,
  ) => {
    setActionMenuAnchor(e.currentTarget);
    setActionUser(user);
  };

  const handleCloseActionMenu = () => {
    setActionMenuAnchor(null);
    setActionUser(null);
  };

  const handleOpenCreateModal = (event: MouseEvent<HTMLButtonElement>) => {
    focusOrigin.current = { element: event.currentTarget };
    setSelectedUser(null);
    setIsUserModalOpen(true);
  };

  const rememberRow = (user: User) => {
    const active = titleRef.current?.ownerDocument.activeElement;
    const trigger = actionMenuAnchor ?? (active instanceof HTMLElement ? active : undefined);
    focusOrigin.current = { row: rowActionId(user.id), element: trigger };
  };

  const restoreCatalogueFocus = () => {
    const origin = focusOrigin.current;
    focusOrigin.current = undefined;
    const title = titleRef.current;
    if (!origin || !title) return;
    const row = origin.row ? title.ownerDocument.getElementById(origin.row) : null;
    const target = [origin.element, row].find(element => element?.isConnected && !element.matches(":disabled"));
    (target ?? title).focus({ preventScroll: true });
  };

  const handleOpenEditModal = (user: User | null = actionUser) => {
    if (user) {
      rememberRow(user);
      setSelectedUser(user);
      setIsUserModalOpen(true);
    }
    handleCloseActionMenu();
  };

  const handleSaveUser = async (data: UserFormData) => {
    try {
      if (data.id) {
        await updateUserMutation.mutateAsync({
          userId: data.id,
          payload: {
            name: data.name ?? null,
            email: data.email,
            roles: data.roles,
            modules: data.modules,
            is_active: data.isActive,
            image_url: data.imageUrl ?? null,
          },
        });
      } else {
        await createUserMutation.mutateAsync({
          name: data.name ?? null,
          email: data.email,
          roles: data.roles,
          modules: data.modules,
          is_active: data.isActive,
          image_url: data.imageUrl ?? null,
        });
      }
      setIsUserModalOpen(false);
    } catch {
      // Handled by onError sileo toast; modal stays open
    }
  };

  const handleRequestToggleActive = (user: User) => {
    rememberRow(user);
    setUserToToggle(user);
    setIsConfirmToggleOpen(true);
    handleCloseActionMenu();
  };

  const handleCloseConfirmToggle = () => {
    if (isMutating) return;
    setIsConfirmToggleOpen(false);
    setUserToToggle(null);
  };

  const handleConfirmToggleActive = async () => {
    if (!userToToggle || isBusy) return;
    try {
      await updateUserMutation.mutateAsync({
        userId: userToToggle.id,
        payload: {
          is_active: !userToToggle.is_active,
        },
      });
      setIsConfirmToggleOpen(false);
      setUserToToggle(null);
    } catch {
      // Error is handled by mutation onError sileo notification
    }
  };

  const handleCopyId = (id: string) => {
    navigator.clipboard.writeText(id);
    sileo.info({
      title: t("users:copy"),
      description: t("users:copied"),
    });
  };

  // Filter application
  const handleOpenFilters = () => {
    setDraftFilterNames(appliedFilterNames);
    setDraftFilterEmails(appliedFilterEmails);
    setDraftFilterRoles(appliedFilterRoles);
    setDraftFilterModules(appliedFilterModules);
    setDraftFilterActive(appliedFilterActive);
  };

  const handleApplyFilters = () => {
    setAppliedFilterNames(draftFilterNames);
    setAppliedFilterEmails(draftFilterEmails);
    setAppliedFilterRoles(draftFilterRoles);
    setAppliedFilterModules(draftFilterModules);
    setAppliedFilterActive(draftFilterActive);
    setPage(0);
  };

  const handleClearFilters = () => {
    setDraftFilterNames([]);
    setDraftFilterEmails([]);
    setDraftFilterRoles([]);
    setDraftFilterModules([]);
    setDraftFilterActive(true);
    setAppliedFilterNames([]);
    setAppliedFilterEmails([]);
    setAppliedFilterRoles([]);
    setAppliedFilterModules([]);
    setAppliedFilterActive(true);
    setPage(0);
  };

  // Filter options derived from all users (without relations)
  const userNameOptions = useMemo(() => {
    return Array.from(
      new Set(
        (filterUsersResponse?.data ?? [])
          .map((u) => u.name)
          .filter(Boolean) as string[],
      ),
    );
  }, [filterUsersResponse]);

  const userEmailOptions = useMemo(() => {
    return Array.from(
      new Set(
        (filterUsersResponse?.data ?? [])
          .map((u) => u.email)
          .filter(Boolean) as string[],
      ),
    );
  }, [filterUsersResponse]);

  // Helper to format role display name with translation as Translate (key)
  const getRoleFilterLabel = useCallback(
    (role: EntityWithTranslates | string): string => {
      return formatEntityLabel(role, i18n.language, (key) =>
        i18n.exists(`roles:role_names.${key}`)
          ? t(`roles:role_names.${key}`)
          : null,
      );
    },
    [i18n, t],
  );

  // Helper to format module display name with translation as Translate (key)
  const getModuleFilterLabel = useCallback(
    (mod: EntityWithTranslates | string): string => {
      return formatEntityLabel(mod, i18n.language, (key) =>
        i18n.exists(`modules:module_names.${key}`)
          ? t(`modules:module_names.${key}`)
          : null,
      );
    },
    [i18n, t],
  );

  // Filter options derived from all roles (without relations)
  const roleFilterOptions = useMemo(() => {
    return (filterRolesResponse?.data ?? []).map((role) => ({
      value: role.id,
      label: getRoleFilterLabel(role),
    }));
  }, [filterRolesResponse, getRoleFilterLabel]);

  // Filter options derived from all modules (without relations)
  const moduleFilterOptions = useMemo(() => {
    return (filterModulesResponse?.data ?? []).map((module) => ({
      value: module.id,
      label: getModuleFilterLabel(module),
    }));
  }, [filterModulesResponse, getModuleFilterLabel]);

  // Active filter count calculation
  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (appliedFilterNames.length > 0) count += appliedFilterNames.length;
    if (appliedFilterEmails.length > 0) count += appliedFilterEmails.length;
    if (appliedFilterRoles.length > 0) count += appliedFilterRoles.length;
    if (appliedFilterModules.length > 0) count += appliedFilterModules.length;
    if (appliedFilterActive !== null) count += 1;
    return count;
  }, [
    appliedFilterNames,
    appliedFilterEmails,
    appliedFilterRoles,
    appliedFilterModules,
    appliedFilterActive,
  ]);

  const removeFilter = (apply: () => void) => {
    titleRef.current?.focus({ preventScroll: true });
    apply();
    setPage(0);
  };

  const renderAssignments = (user: User, scope: AssignmentScope) => {
    const count = user[scope]?.length ?? 0;
    if (!count) return t("users:empty_value");

    const id = assignmentId(user.id, scope);
    const action = t(scope === "roles" ? "users:assignments.view_roles" : "users:assignments.view_modules", { count });
    return (
      <AssignmentButton
        id={id}
        variant="outlined"
        size="small"
        disabled={isBusy}
        aria-haspopup="dialog"
        aria-label={t("users:assignments.view_for_user", { action, name: user.name?.trim() || user.email })}
        onClick={(event) => {
          focusOrigin.current = { element: event.currentTarget, row: id };
          setAssignmentDialog({ user, scope, open: true });
        }}
      >
        {action}
      </AssignmentButton>
    );
  };

  const renderAssignmentList = (user: User, scope: AssignmentScope) => {
    const options = scope === "roles" ? filterRolesResponse?.data : filterModulesResponse?.data;
    const label = scope === "roles" ? getRoleFilterLabel : getModuleFilterLabel;
    return (
      <AssignmentList tabIndex={0}>
        {user[scope]?.map((value) => {
          const id = typeof value === "string" ? value : value.id;
          const resolved = typeof value === "string"
            ? options?.find((item) => item.id === value || item.key === value) ?? value
            : value;
          return <li key={id}>{label(resolved)}</li>;
        })}
      </AssignmentList>
    );
  };

  const renderStatus = (user: User) => {
    const tone = user.is_active ? "success" : "error";
    return (
      <Chip
        size="small"
        label={t(user.is_active ? "users:status.active" : "users:status.inactive")}
        variant="outlined"
        color={tone}
        icon={user.is_active ? <CheckCircleOutlineOutlinedIcon /> : <BlockOutlinedIcon />}
        sx={({ palette }) => ({
          borderRadius: 0,
          color: readableColor(palette[tone].main, [palette.background.paper], 4.8),
          width: "max-content",
          maxWidth: "none",
          "& .MuiChip-icon": { fontSize: 14, color: "inherit" },
          "& .MuiChip-label": { px: 0.75 },
        })}
      />
    );
  };

  const hasSearchFilters = Boolean(searchTerm.trim()) ||
    activeFiltersCount > (appliedFilterActive !== null ? 1 : 0) || appliedFilterActive !== true;
  const emptyState = (
    <Box sx={{ px: 2, py: 5, textAlign: "center", display: "grid", justifyItems: "center", gap: 1 }}>
      <Typography component="h2" variant="h6">{t(hasSearchFilters ? "users:no_matches.title" : "users:empty_state.title")}</Typography>
      <Typography variant="body2" color="text.secondary">
        {t(hasSearchFilters ? "users:no_matches.description" : "users:empty_state.description")}
      </Typography>
      {!hasSearchFilters && (
        <Button
          variant="contained"
          startIcon={<PersonAddAlt1OutlinedIcon />}
          onClick={handleOpenCreateModal}
          disabled={isBusy}
          sx={{ minHeight: 44, mt: 1 }}
        >
          {t("users:empty_state.cta")}
        </Button>
      )}
    </Box>
  );

  return (
    <CatalogSurface aria-labelledby={catalogId}>
      <PageHeader>
        <CatalogTitleContainer>
          <CatalogTitle id={catalogId} ref={titleRef} tabIndex={-1}>{t("users:title")}</CatalogTitle>
          <AddReactionOutlinedIcon color="primary" />
        </CatalogTitleContainer>
        <PageSubtitle>{t("users:subtitle")}</PageSubtitle>
      </PageHeader>

      <CatalogToolbar
        filter={(
          <Filter
            disabled={isBusy}
            applyDisabled={isBusy}
            onOpen={handleOpenFilters}
            onFilter={handleApplyFilters}
            onClear={handleClearFilters}
            activeCount={activeFiltersCount}
            title={t("users:filter_modal_title")}
            subtitle={t("users:filter_modal_subtitle")}
          >
            <SelectMultipleInput
              label={t("users:form.name")}
              options={userNameOptions}
              value={draftFilterNames}
              onChange={setDraftFilterNames}
              placeholder={t("users:form.name_placeholder")}
              disabled={isBusy || isLoadingFilterUsers || isFetchingFilterUsers}
            />
            <SelectMultipleInput
              label={t("users:form.email")}
              options={userEmailOptions}
              value={draftFilterEmails}
              onChange={setDraftFilterEmails}
              placeholder={t("users:form.email_placeholder")}
              disabled={isBusy || isLoadingFilterUsers || isFetchingFilterUsers}
            />
            <SelectMultipleInput
              label={t("users:form.roles")}
              options={roleFilterOptions}
              value={draftFilterRoles}
              onChange={setDraftFilterRoles}
              placeholder={t("users:form.roles_placeholder")}
              disabled={isBusy || isLoadingFilterRoles || isFetchingFilterRoles}
            />
            <SelectMultipleInput
              label={t("users:form.modules")}
              options={moduleFilterOptions}
              value={draftFilterModules}
              onChange={setDraftFilterModules}
              placeholder={t("users:form.modules_placeholder")}
              disabled={isBusy || isLoadingFilterModules || isFetchingFilterModules}
            />
            <ActiveStatusSelect
              value={draftFilterActive === null ? "all" : draftFilterActive ? "active" : "inactive"}
              onChange={(value) => setDraftFilterActive(value === "all" ? null : value === "active")}
              disabled={isBusy}
            />
          </Filter>
        )}
        selectedFilters={activeFiltersCount > 0 && (
          <CatalogFilters>
            {appliedFilterNames.map((name) => (
              <FilterChips
                disabled={isBusy}
                key={`name-${name}`}
                label={t("users:filter_chips.name", { value: name })}
                onAction={() => removeFilter(() => setAppliedFilterNames((prev) => prev.filter((item) => item !== name)))}
              />
            ))}
            {appliedFilterEmails.map((email) => (
              <FilterChips
                disabled={isBusy}
                key={`email-${email}`}
                label={t("users:filter_chips.email", { value: email })}
                onAction={() => removeFilter(() => setAppliedFilterEmails((prev) => prev.filter((item) => item !== email)))}
              />
            ))}
            {appliedFilterRoles.map((roleId) => (
              <FilterChips
                disabled={isBusy}
                key={`role-${roleId}`}
                label={t("users:filter_chips.role", {
                  value: roleFilterOptions.find((role) => role.value === roleId)?.label ?? roleId,
                })}
                onAction={() => removeFilter(() => setAppliedFilterRoles((prev) => prev.filter((item) => item !== roleId)))}
              />
            ))}
            {appliedFilterModules.map((moduleId) => (
              <FilterChips
                disabled={isBusy}
                key={`module-${moduleId}`}
                label={t("users:filter_chips.module", {
                  value: moduleFilterOptions.find((module) => module.value === moduleId)?.label ?? moduleId,
                })}
                onAction={() => removeFilter(() => setAppliedFilterModules((prev) => prev.filter((item) => item !== moduleId)))}
              />
            ))}
            {appliedFilterActive !== null && (
              <FilterChips
                disabled={isBusy}
                label={t(appliedFilterActive ? "users:filter_chips.active_only" : "users:filter_chips.inactive_only")}
                onAction={() => removeFilter(() => setAppliedFilterActive(null))}
              />
            )}
          </CatalogFilters>
        )}
        search={(
          <InputSearch
            value={searchTerm}
            onChange={(value) => {
              setSearchTerm(value);
              setPage(0);
            }}
            placeholder={t("users:search_placeholder")}
            fullWidth
            disabled={isBusy}
          />
        )}
        actions={(
          <Button
            variant="contained"
            startIcon={<PersonAddAlt1OutlinedIcon />}
            onClick={handleOpenCreateModal}
            disabled={isBusy}
          >
            {t("users:new_user")}
          </Button>
        )}
      />

      <CatalogTablePanel aria-busy={isBusy}>
        {isFetching && !isLoading && (
          <LinearProgress
            aria-label={t("users:refreshing")}
            sx={{ position: "absolute", insetInline: 0, top: 0, height: 2, zIndex: 1 }}
          />
        )}
        {isError && (
          <Alert
            severity="error"
            sx={{ my: 2 }}
            action={
              <Button
                color="inherit"
                size="small"
                disabled={isBusy}
                onClick={() => {
                  void refetch().then(result => {
                    const title = titleRef.current;
                    if (!result.isError && title?.ownerDocument.activeElement === title?.ownerDocument.body) title?.focus();
                  });
                }}
              >
                {t("core:retry")}
              </Button>
            }
          >
            <AlertTitle>{t("users:error_state.title")}</AlertTitle>
            {t("users:error_state.description")}
          </Alert>
        )}
        {(!isError || users.length > 0) && (
          <Skeleton loading={isLoading} fallback={<CatalogLoading mobile={isMobile} columns={7} minTableWidth={780} />}>
            {!isLoading && users.length === 0 ? emptyState : isMobile ? (
              <Box aria-label={t("users:title")}>
                {users.map((user) => (
                  <MobileRecordCard
                    key={user.id}
                    title={user.name?.trim() || user.email}
                    titleComponent="h2"
                    subtitle={user.name?.trim() ? user.email : undefined}
                    disabled={isBusy}
                    actionsTriggerId={rowActionId(user.id)}
                    leadingAction={
                      <Avatar src={user.image_url ?? undefined} aria-hidden="true" sx={{ width: 32, height: 32, fontSize: "0.875rem" }}>
                        {(user.name?.trim() || user.email).charAt(0)}
                      </Avatar>
                    }
                    status={renderStatus(user)}
                    fields={[
                      { key: "id", label: t("users:table.id"), value: user.id, fullWidth: true },
                      { key: "roles", label: t("users:table.roles"), value: renderAssignments(user, "roles") },
                      { key: "modules", label: t("users:table.modules"), value: renderAssignments(user, "modules") },
                    ]}
                    primaryAction={{
                      key: "update",
                      label: t("users:actions.update"),
                      icon: <EditOutlinedIcon />,
                      onClick: () => handleOpenEditModal(user),
                    }}
                    actions={[
                      {
                        key: "toggle",
                        label: t(user.is_active ? "users:deactivate" : "users:activate"),
                        icon: user.is_active ? <BlockOutlinedIcon color="error" /> : <CheckCircleOutlineOutlinedIcon color="success" />,
                        onClick: () => handleRequestToggleActive(user),
                      },
                      { key: "copy", label: t("users:copy"), icon: <ContentCopyIcon />, onClick: () => handleCopyId(user.id) },
                    ]}
                  />
                ))}
              </Box>
            ) : (
              <CatalogTableScroll role="region" aria-label={t("users:table.region")} tabIndex={0}>
                <UserTable aria-labelledby={catalogId}>
                  <colgroup>
                    <col style={{ width: 196 }} />
                    <col />
                    <col style={{ width: "24%" }} />
                    <col />
                    <col />
                    <col style={{ width: 104 }} />
                    <col style={{ width: 76 }} />
                  </colgroup>
                  <TableHead>
                    <TableRow>
                      <TableCell scope="col">{t("users:table.id")}</TableCell>
                      <TableCell scope="col">{t("users:table.name")}</TableCell>
                      <TableCell scope="col">{t("users:table.email")}</TableCell>
                      <TableCell scope="col">{t("users:table.roles")}</TableCell>
                      <TableCell scope="col">{t("users:table.modules")}</TableCell>
                      <TableCell scope="col">{t("users:table.active")}</TableCell>
                      <TableCell scope="col" align="center">{t("users:table.actions")}</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {users.map((user) => (
                      <TableRow key={user.id} hover>
                        <TableCell sx={{ color: "text.secondary" }}>
                          <UserInfo>
                            <Box component="span" sx={{ fontFamily: "monospace", fontSize: "0.75rem", minWidth: 0 }}>{user.id}</Box>
                            <Tooltip title={t("users:copy")} arrow>
                              <IconButton
                                onClick={() => handleCopyId(user.id)}
                                disabled={isBusy}
                                aria-label={t("users:copy")}
                                sx={{ width: 44, height: 44, flexShrink: 0 }}
                              >
                                <ContentCopyIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          </UserInfo>
                        </TableCell>
                        <TableCell component="th" scope="row" id={`${rowActionId(user.id)}-name`}>
                          <UserInfo>
                            {user.name?.trim() && (
                              <Avatar src={user.image_url ?? undefined} aria-hidden="true" sx={{ width: 32, height: 32, flexShrink: 0, fontSize: "0.875rem" }}>
                                {user.name.charAt(0)}
                              </Avatar>
                            )}
                            <Box component="span" sx={{ fontWeight: 600, minWidth: 0 }}>
                              {user.name?.trim() || t("users:empty_value")}
                            </Box>
                          </UserInfo>
                        </TableCell>
                        <TableCell id={`${rowActionId(user.id)}-email`}>{user.email}</TableCell>
                        <TableCell>{renderAssignments(user, "roles")}</TableCell>
                        <TableCell>{renderAssignments(user, "modules")}</TableCell>
                        <TableCell>{renderStatus(user)}</TableCell>
                        <TableCell align="center">
                          <IconButton
                            id={rowActionId(user.id)}
                            aria-label={t("users:table.actions")}
                            aria-describedby={user.name?.trim()
                              ? `${rowActionId(user.id)}-name ${rowActionId(user.id)}-email`
                              : `${rowActionId(user.id)}-email`}
                            aria-haspopup="menu"
                            aria-controls={actionUser?.id === user.id ? menuId : undefined}
                            aria-expanded={actionUser?.id === user.id}
                            disabled={isBusy}
                            onClick={(event) => handleOpenActionMenu(event, user)}
                            sx={{ width: 44, height: 44 }}
                          >
                            <MoreVertIcon fontSize="small" />
                          </IconButton>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </UserTable>
              </CatalogTableScroll>
            )}
          </Skeleton>
        )}
        {usersResponse && (!isError || users.length > 0) && (
          <CatalogPagination
            getItemAriaLabel={(type) => t(`users:pagination.${type}`)}
            component="div"
            count={total}
            page={Math.min(page, lastPage)}
            onPageChange={handleChangePage}
            rowsPerPage={rowsPerPage}
            onRowsPerPageChange={handleChangeRowsPerPage}
            rowsPerPageOptions={[5, 10, 25, 50]}
            disabled={isBusy}
            labelRowsPerPage={t("core:pagination.rows_per_page")}
            labelDisplayedRows={({ from, to, count }) =>
              `${from}–${to} ${t("core:pagination.of")} ${count}`
            }
          />
        )}
      </CatalogTablePanel>

      <Menu
        anchorEl={actionMenuAnchor}
        open={Boolean(actionMenuAnchor?.isConnected)}
        onClose={handleCloseActionMenu}
        transformOrigin={{ horizontal: "right", vertical: "top" }}
        anchorOrigin={{ horizontal: "right", vertical: "bottom" }}
        slotProps={{
          paper: { sx: { minWidth: 184 } },
          list: { id: menuId },
        }}
      >
        <MenuItem onClick={() => handleOpenEditModal()} disabled={isBusy} sx={{ minHeight: 44 }}>
          <ListItemIcon><EditOutlinedIcon fontSize="small" /></ListItemIcon>
          <ListItemText primary={t("users:actions.update")} />
        </MenuItem>
        {actionUser && (
          <MenuItem disabled={isBusy} onClick={() => handleRequestToggleActive(actionUser)} sx={{ minHeight: 44 }}>
            <ListItemIcon>
              {actionUser.is_active
                ? <BlockOutlinedIcon fontSize="small" color="error" />
                : <CheckCircleOutlineOutlinedIcon fontSize="small" color="success" />}
            </ListItemIcon>
            <ListItemText primary={t(actionUser.is_active ? "users:deactivate" : "users:activate")} />
          </MenuItem>
        )}
      </Menu>

      {assignmentDialog && (
        <BaseModal
          open={assignmentDialog.open}
          onClose={() => setAssignmentDialog({ ...assignmentDialog, open: false })}
          onExited={() => {
            setAssignmentDialog(null);
            restoreCatalogueFocus();
          }}
          title={t(assignmentDialog.scope === "roles" ? "users:assignments.roles_title" : "users:assignments.modules_title")}
          subtitle={assignmentDialog.user.name?.trim() || assignmentDialog.user.email}
        >
          {renderAssignmentList(assignmentDialog.user, assignmentDialog.scope)}
        </BaseModal>
      )}

      <UserModal
        open={isUserModalOpen}
        onClose={() => setIsUserModalOpen(false)}
        onExited={restoreCatalogueFocus}
        onSubmit={handleSaveUser}
        initialData={initialData}
        assignmentLabels={selectedUser ? { roles: selectedUser.roles, modules: selectedUser.modules ?? [] } : undefined}
        isSubmitting={isMutating}
      />

      <ConfirmDialog
        open={isConfirmToggleOpen}
        onClose={handleCloseConfirmToggle}
        onExited={restoreCatalogueFocus}
        onConfirm={handleConfirmToggleActive}
        isLoading={isMutating}
        confirmDisabled={isBusy}
        autoFocusCancel
        closeOnEscape
        title={t(userToToggle?.is_active ? "users:confirm_deactivate_title" : "users:confirm_activate_title")}
        message={t(userToToggle?.is_active ? "users:confirm_deactivate_message" : "users:confirm_activate_message", {
          name: userToToggle?.name || userToToggle?.email,
        })}
      />
    </CatalogSurface>
  );
};

export default function EditorialUsers() {
  return <EditorialThemeProvider><Users /></EditorialThemeProvider>;
}
