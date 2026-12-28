import type { MouseEvent, ReactNode } from "react";
import { useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Alert, AlertTitle, Box, Button, Chip, Divider, IconButton, LinearProgress,
  ListItemIcon, ListItemText, Menu, MenuItem, TableBody, TableCell, TableHead,
  TableRow, Tooltip, Typography, useMediaQuery, useTheme,
} from "@mui/material";
import MoreVertIcon from "@mui/icons-material/MoreVert";
import SecurityOutlinedIcon from "@mui/icons-material/SecurityOutlined";
import AddModeratorOutlinedIcon from "@mui/icons-material/AddModeratorOutlined";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import BlockOutlinedIcon from "@mui/icons-material/BlockOutlined";
import CheckCircleOutlineOutlinedIcon from "@mui/icons-material/CheckCircleOutlineOutlined";
import { Skeleton } from "boneyard-js/react";
import CatalogLoading from "../../CatalogLoading";
import { sileo } from "sileo";

import Filter from "../../../../components/Filter";
import ActiveStatusSelect from "../../../../components/Filter/components/ActiveStatusSelect";
import FilterChips from "../../../../components/Filter/components/FilterChips";
import InputSearch from "../../../../components/inputs/InputSearch";
import SelectMultipleInput from "../../../../components/inputs/SelectMultipleInput";
import ConfirmDialog from "../../../../components/ConfirmDialog";
import MobileRecordCard from "../../../../components/MobileRecordCard";
import { getHttpErrorMessage } from "../../../../config/httpFeedback";
import EditorialThemeProvider from "../../../../providers/EditorialThemeProvider";
import {
  CatalogSurface, CatalogTitleContainer, CatalogTitle, CatalogToolbar, CatalogFilters,
  CatalogTablePanel, CatalogTableScroll, CatalogPagination,
} from "../../catalogStyles";
import { PageSubtitle } from "../../styles";
import { useActions } from "../Actions";
import RoleModal from "./components/RoleModal";
import { useRoles, useCreateRole, useUpdateRole, useDeleteRole } from "./infrastructure/useServices";
import { actionName, nameWithKey, roleName, roleTranslations } from "./labels";
import type { RoleFormData, Role } from "./types";
import { AssignmentList, PageHeader, RoleTable } from "./styles";

type RoleFilters = {
  keys: string[];
  actions: string[];
  active: boolean | null;
};

const initialFilters: RoleFilters = { keys: [], actions: [], active: true };
const catalogParameters = { all: true, includes: false };
const isProtected = (role: Role) => role.key === "super_admin";
const actionKey = (action: NonNullable<Role["actions"]>[number]) => typeof action === "string" ? action : action.key;

function ActionSummary({ keys, labels }: { keys: string[]; labels: ReadonlyMap<string, string> }) {
  const { t } = useTranslation("roles");
  const [expanded, setExpanded] = useState(false);
  const itemsId = useId();
  const overflow = keys.length - 2;

  if (!keys.length) return <Typography variant="body2" color="text.secondary">{t("no_actions")}</Typography>;

  return (
    <Box>
      <AssignmentList id={itemsId} aria-label={t("all_actions_title", { count: keys.length })} role="group">
        {(expanded ? keys : keys.slice(0, 2)).map((key) => (
          <Chip key={key} size="small" variant="outlined" label={nameWithKey(labels.get(key) ?? key, key)} />
        ))}
      </AssignmentList>
      {overflow > 0 && (
        <Button
          type="button"
          variant="text"
          size="small"
          aria-expanded={expanded}
          aria-controls={itemsId}
          aria-label={t(expanded ? "hide_actions" : "show_actions", { count: keys.length })}
          onClick={() => setExpanded(!expanded)}
          sx={{ minHeight: 44, minWidth: "auto", mt: 0.5 }}
        >
          {t(expanded ? "hide_actions" : "more_actions", { count: overflow })}
        </Button>
      )}
    </Box>
  );
}

function RolesCatalogue() {
  const { t, i18n } = useTranslation(["roles", "actions", "core"]);
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const catalogId = useId();
  const menuId = catalogId + "-menu";
  const headingRef = useRef<HTMLHeadingElement>(null);
  const focusOrigin = useRef<{ element?: HTMLElement; row?: string }>(undefined);
  const rowActionId = (id: string) => catalogId + "-actions-" + id;

  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [draftFilters, setDraftFilters] = useState(initialFilters);
  const [filters, setFilters] = useState(initialFilters);
  const [selectedRoleForEdit, setSelectedRoleForEdit] = useState<RoleFormData | null>(null);
  const [isRoleModalOpen, setIsRoleModalOpen] = useState(false);
  const [menu, setMenu] = useState<{ anchor: HTMLElement; role: Role } | null>(null);
  const [roleToChange, setRoleToChange] = useState<{ kind: "toggle" | "delete"; role: Role } | null>(null);

  const createRole = useCreateRole();
  const updateRole = useUpdateRole();
  const deleteRole = useDeleteRole();
  const isSaving = createRole.isPending || updateRole.isPending;
  const isMutating = isSaving || deleteRole.isPending;

  const query: Record<string, unknown> = {};
  if (searchTerm.trim()) query.key_cont = searchTerm.trim();
  if (filters.active !== null) query.is_active_eq = filters.active;
  if (filters.keys.length) query.key_in = filters.keys;
  if (filters.actions.length) query.actions_key_in = filters.actions;

  const rolesQuery = useRoles({
    page: page + 1,
    size: rowsPerPage,
    includes: true,
    q: Object.keys(query).length ? query : undefined,
  });
  const rolesCatalogue = useRoles(catalogParameters);
  const actionsCatalogue = useActions(catalogParameters);
  const roles = rolesQuery.data?.data ?? [];
  const total = rolesQuery.data?.meta?.total_items ?? roles.length;
  const lastPage = Math.max(0, Math.ceil(total / rowsPerPage) - 1);
  if (rolesQuery.data && !rolesQuery.isPlaceholderData && !rolesQuery.isFetching && !rolesQuery.isError && page > lastPage) {
    setPage(lastPage);
  }
  const isBusy = rolesQuery.isLoading || rolesQuery.isFetching || isMutating;

  const roleOptions = (rolesCatalogue.data?.data ?? []).map(role => ({
    value: role.key,
    label: nameWithKey(roleName(role, i18n), role.key),
  }));
  const actionOptions = (actionsCatalogue.data?.data ?? []).map(action => ({
    value: action.key,
    label: nameWithKey(actionName(action, i18n), action.key),
  }));
  const actionLabels = new Map((actionsCatalogue.data?.data ?? []).map(action => [action.key, actionName(action, i18n)]));
  for (const role of roles) {
    for (const action of role.actions ?? []) {
      const key = actionKey(action);
      if (!actionLabels.has(key)) actionLabels.set(key, actionName(action, i18n));
    }
  }
  const activeFiltersCount = filters.keys.length + filters.actions.length + Number(filters.active !== null);

  const rememberFocus = (row?: string, element?: HTMLElement) => {
    const active = headingRef.current?.ownerDocument.activeElement;
    focusOrigin.current = { row, element: element ?? (active instanceof HTMLElement ? active : undefined) };
  };

  const restoreCatalogueFocus = () => {
    const origin = focusOrigin.current;
    focusOrigin.current = undefined;
    const title = headingRef.current;
    if (!title || !origin) return;
    const row = origin.row ? title.ownerDocument.getElementById(origin.row) : null;
    const target = [origin.element, row].find(node =>
      node?.isConnected && !node.matches(":disabled, [role=menuitem]"),
    );
    (target ?? title).focus({ preventScroll: true });
  };

  const openCreate = (event: MouseEvent<HTMLButtonElement>) => {
    rememberFocus(undefined, event.currentTarget);
    setSelectedRoleForEdit(null);
    setIsRoleModalOpen(true);
  };

  const openEdit = (role: Role) => {
    if (isBusy) return;
    rememberFocus(rowActionId(role.id), menu?.anchor);
    setSelectedRoleForEdit({
      id: role.id,
      key: role.key,
      nameTranslations: roleTranslations(role),
      actions: (role.actions ?? []).map(actionKey),
      isActive: role.is_active,
    });
    setIsRoleModalOpen(true);
    setMenu(null);
  };

  const saveRole = async (role: RoleFormData) => {
    if (isSaving) return;
    const payload = {
      key: role.key,
      ...(role.id && role.key === "super_admin" ? {} : { is_active: role.isActive }),
      actions: role.actions,
      translates: role.translates,
    };
    try {
      if (role.id) await updateRole.mutateAsync({ roleId: role.id, payload });
      else await createRole.mutateAsync(payload);
      setIsRoleModalOpen(false);
    } catch {
      // The mutation shows the server error and the editor retains its draft.
    }
  };

  const requestRoleChange = (role: Role, kind: "toggle" | "delete") => {
    if (isBusy || isProtected(role)) return;
    rememberFocus(rowActionId(role.id), menu?.anchor);
    setRoleToChange({ role, kind });
    setMenu(null);
  };

  const confirmRoleChange = async () => {
    if (isBusy || !roleToChange || isProtected(roleToChange.role)) return;
    const { role, kind } = roleToChange;
    try {
      if (kind === "delete") await deleteRole.mutateAsync(role.id);
      else await updateRole.mutateAsync({ roleId: role.id, payload: { is_active: !role.is_active } });
      setRoleToChange(null);
    } catch {
      // Keep the exact target open for review and retry after the mutation toast.
    }
  };

  const copyId = async (id: string) => {
    try {
      await navigator.clipboard.writeText(id);
      sileo.info({ title: t("roles:copy"), description: t("roles:copied") });
    } catch {
      sileo.error({ title: t("roles:copy_error") });
    }
  };

  const applyFilters = (value: RoleFilters) => {
    setFilters(value);
    setPage(0);
  };

  const removeFilter = (value: RoleFilters) => {
    headingRef.current?.focus({ preventScroll: true });
    applyFilters(value);
  };

  const status = (role: Role) => (
    <Chip
      size="small"
      variant="outlined"
      label={t(role.is_active ? "roles:active" : "roles:inactive")}
      icon={role.is_active ? <CheckCircleOutlineOutlinedIcon /> : <BlockOutlinedIcon />}
      sx={{
        borderRadius: 0,
        color: "text.primary",
        width: "max-content",
        maxWidth: "none",
        "& .MuiChip-icon": { fontSize: 14, color: "inherit" },
        "& .MuiChip-label": { px: 0.75 },
      }}
    />
  );
  const toggleLabel = (role: Role) => t(role.is_active ? "roles:deactivate" : "roles:activate");
  const toggleIcon = (role: Role) => role.is_active
    ? <BlockOutlinedIcon fontSize="small" />
    : <CheckCircleOutlineOutlinedIcon fontSize="small" />;
  const summary = (role: Role) => <ActionSummary keys={(role.actions ?? []).map(actionKey)} labels={actionLabels} />;

  const empty = !rolesQuery.isLoading && roles.length === 0;
  const baseEmpty = !searchTerm.trim() && !filters.keys.length && !filters.actions.length && filters.active === true;
  const emptyFeedback = (
    <Box sx={{ px: 2, py: 5, textAlign: "center", display: "grid", justifyItems: "center", gap: 1 }}>
      <Typography component="h2" variant="h6">
        {t(baseEmpty ? "roles:empty_state.title" : "roles:no_matches.title")}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {t(baseEmpty ? "roles:empty_state.description" : "roles:no_matches.description")}
      </Typography>
      {baseEmpty && (
        <Button variant="contained" startIcon={<AddModeratorOutlinedIcon />} disabled={isBusy} onClick={openCreate}>
          {t("roles:empty_state.cta")}
        </Button>
      )}
    </Box>
  );

  const retryAlert = (message: string, restart: () => Promise<unknown>, disabled: boolean) => (
    <Alert severity="error" action={<Button color="inherit" size="small" disabled={disabled} onClick={() => void restart()}>{t("core:retry")}</Button>}>
      {message}
    </Alert>
  );

  const changing = roleToChange?.role;
  const changeKind = roleToChange?.kind;
  const deactivating = changing?.is_active;
  let changeMessage: ReactNode;
  if (changing) {
    const displayName = roleName(changing, i18n);
    changeMessage = t(
      changeKind === "delete" ? "roles:confirm_delete_message"
        : deactivating ? "roles:confirm_deactivate_message" : "roles:confirm_activate_message",
      { name: nameWithKey(displayName, changing.key) },
    );
  }

  return (
    <CatalogSurface aria-labelledby={catalogId}>
      <PageHeader>
        <CatalogTitleContainer>
          <CatalogTitle id={catalogId} ref={headingRef} tabIndex={-1}>{t("roles:title")}</CatalogTitle>
          <SecurityOutlinedIcon color="primary" />
        </CatalogTitleContainer>
        <PageSubtitle>{t("roles:subtitle")}</PageSubtitle>
      </PageHeader>

      <CatalogToolbar
        filter={(
          <Filter
            disabled={isBusy}
            applyDisabled={rolesCatalogue.isFetching || actionsCatalogue.isFetching}
            onOpen={() => setDraftFilters(filters)}
            onFilter={() => applyFilters(draftFilters)}
            onClear={() => { setDraftFilters(initialFilters); applyFilters(initialFilters); }}
            activeCount={activeFiltersCount}
            title={t("roles:filter_modal_title")}
            subtitle={t("roles:filter_modal_subtitle")}
          >
            <SelectMultipleInput
              label={t("roles:table.key")}
              options={roleOptions}
              value={draftFilters.keys}
              onChange={(keys) => setDraftFilters(current => ({ ...current, keys }))}
              placeholder={t("roles:form.key_placeholder")}
              disabled={isBusy || rolesCatalogue.isFetching || rolesCatalogue.isError}
            />
            {rolesCatalogue.isError && retryAlert(t("roles:catalogue_error"), rolesCatalogue.refetch, rolesCatalogue.isFetching)}
            <SelectMultipleInput
              label={t("roles:form.actions")}
              options={actionOptions}
              value={draftFilters.actions}
              onChange={(actions) => setDraftFilters(current => ({ ...current, actions }))}
              placeholder={t("roles:form.actions_placeholder")}
              disabled={isBusy || actionsCatalogue.isFetching || actionsCatalogue.isError}
            />
            {actionsCatalogue.isError && retryAlert(t("roles:form.actions_error"), actionsCatalogue.refetch, actionsCatalogue.isFetching)}
            <ActiveStatusSelect
              value={draftFilters.active === null ? "all" : draftFilters.active ? "active" : "inactive"}
              onChange={(value) => setDraftFilters(current => ({ ...current, active: value === "all" ? null : value === "active" }))}
              disabled={isBusy}
            />
          </Filter>
        )}
        selectedFilters={activeFiltersCount > 0 && (
          <CatalogFilters>
            {filters.keys.map(key => (
              <FilterChips
                key={"role-" + key}
                label={t("roles:filter_chips.role", { value: roleOptions.find(option => option.value === key)?.label ?? key })}
                onAction={() => removeFilter({ ...filters, keys: filters.keys.filter(item => item !== key) })}
                disabled={isBusy}
              />
            ))}
            {filters.actions.map(key => (
              <FilterChips
                key={"action-" + key}
                label={t("roles:filter_chips.action", { value: nameWithKey(actionLabels.get(key) ?? key, key) })}
                onAction={() => removeFilter({ ...filters, actions: filters.actions.filter(item => item !== key) })}
                disabled={isBusy}
              />
            ))}
            {filters.active !== null && (
              <FilterChips
                label={t(filters.active ? "roles:filter_chips.active_only" : "roles:filter_chips.inactive_only")}
                onAction={() => removeFilter({ ...filters, active: null })}
                disabled={isBusy}
              />
            )}
          </CatalogFilters>
        )}
        search={(
          <InputSearch
            value={searchTerm}
            onChange={(value) => { setSearchTerm(value); setPage(0); }}
            placeholder={t("roles:search_placeholder")}
            fullWidth
            disabled={isBusy}
          />
        )}
        actions={(
          <Button variant="contained" startIcon={<AddModeratorOutlinedIcon />} onClick={openCreate} disabled={isBusy}>
            {t("roles:new_role")}
          </Button>
        )}
      />

      <CatalogTablePanel aria-busy={isBusy}>
        {rolesQuery.isFetching && !rolesQuery.isLoading && (
          <LinearProgress
            aria-label={t("roles:refreshing")}
            sx={{ position: "absolute", insetInline: 0, top: 0, height: 2, zIndex: 1 }}
          />
        )}
        {rolesQuery.isError && (
          <Alert
            severity="error"
            sx={{ my: 2 }}
            action={
              <Button color="inherit" size="small" disabled={isBusy} onClick={() => {
                void rolesQuery.refetch().then(result => {
                  const title = headingRef.current;
                  if (!result.isError && title?.ownerDocument.activeElement === title?.ownerDocument.body) title?.focus();
                });
              }}>
                {t("core:retry")}
              </Button>
            }
          >
            <AlertTitle>{t("roles:error_state.title")}</AlertTitle>
            {getHttpErrorMessage(rolesQuery.error)}
          </Alert>
        )}

        {(!rolesQuery.isError || roles.length > 0) && (
          <Skeleton loading={rolesQuery.isLoading} fallback={<CatalogLoading mobile={isMobile} columns={6} minTableWidth={940} />}>
            {empty ? emptyFeedback : isMobile ? (
              <Box aria-label={t("roles:title")}>
                {roles.map(role => {
                  const name = roleName(role, i18n);
                  return (
                    <MobileRecordCard
                      key={role.id}
                      title={name}
                      titleComponent="h2"
                      subtitle={name !== role.key ? role.key : undefined}
                      status={status(role)}
                      disabled={isBusy}
                      actionsTriggerId={rowActionId(role.id)}
                      fields={[
                        { key: "id", label: t("roles:table.id"), value: role.id, fullWidth: true },
                        { key: "actions", label: t("roles:table.actions"), value: summary(role), fullWidth: true },
                      ]}
                      primaryAction={{
                        key: "edit",
                        label: t("roles:actions_menu.update"),
                        icon: <EditOutlinedIcon />,
                        onClick: () => openEdit(role),
                      }}
                      actions={[
                        { key: "copy", label: t("roles:copy"), icon: <ContentCopyIcon />, onClick: () => void copyId(role.id) },
                        ...(isProtected(role) ? [] : [
                          { key: "toggle", label: toggleLabel(role), icon: toggleIcon(role), onClick: () => requestRoleChange(role, "toggle") },
                          { key: "delete", label: t("roles:delete"), icon: <DeleteOutlinedIcon />, color: "error" as const, onClick: () => requestRoleChange(role, "delete") },
                        ]),
                      ]}
                    />
                  );
                })}
              </Box>
            ) : (
              <CatalogTableScroll role="region" aria-label={t("roles:table.region")} tabIndex={0}>
                <RoleTable aria-labelledby={catalogId}>
                  <colgroup>
                    <col style={{ width: 196 }} />
                    <col />
                    <col />
                    <col style={{ width: "31%" }} />
                    <col style={{ width: 104 }} />
                    <col style={{ width: 76 }} />
                  </colgroup>
                  <TableHead>
                    <TableRow>
                      <TableCell scope="col">{t("roles:table.id")}</TableCell>
                      <TableCell scope="col">{t("roles:table.name")}</TableCell>
                      <TableCell scope="col">{t("roles:table.key")}</TableCell>
                      <TableCell scope="col">{t("roles:table.actions")}</TableCell>
                      <TableCell scope="col">{t("roles:table.active")}</TableCell>
                      <TableCell scope="col" align="center">{t("roles:table.row_actions")}</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {roles.map(role => (
                      <TableRow key={role.id} hover>
                        <TableCell sx={{ color: "text.secondary" }}>
                          <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
                            <Box component="span" sx={{ fontFamily: "monospace", fontSize: "0.75rem", minWidth: 0 }}>
                              {role.id}
                            </Box>
                            <Tooltip title={t("roles:copy")}>
                              <span>
                                <IconButton
                                  disabled={isBusy}
                                  onClick={() => void copyId(role.id)}
                                  aria-label={t("roles:copy")}
                                  sx={{ width: 44, height: 44 }}
                                >
                                  <ContentCopyIcon fontSize="small" />
                                </IconButton>
                              </span>
                            </Tooltip>
                          </Box>
                        </TableCell>
                        <TableCell component="th" scope="row" id={rowActionId(role.id) + "-name"}>
                          {roleName(role, i18n)}
                        </TableCell>
                        <TableCell id={rowActionId(role.id) + "-key"}>
                          <Box component="span" sx={{ fontFamily: "monospace", fontSize: "0.8125rem" }}>{role.key}</Box>
                        </TableCell>
                        <TableCell>{summary(role)}</TableCell>
                        <TableCell>{status(role)}</TableCell>
                        <TableCell align="center">
                          <IconButton
                            id={rowActionId(role.id)}
                            aria-label={t("roles:table.row_actions")}
                            aria-describedby={rowActionId(role.id) + "-name " + rowActionId(role.id) + "-key"}
                            aria-haspopup="menu"
                            aria-controls={menu?.role.id === role.id ? menuId : undefined}
                            aria-expanded={menu?.role.id === role.id}
                            disabled={isBusy}
                            onClick={event => setMenu({ anchor: event.currentTarget, role })}
                            sx={{ width: 44, height: 44 }}
                          >
                            <MoreVertIcon fontSize="small" />
                          </IconButton>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </RoleTable>
              </CatalogTableScroll>
            )}
          </Skeleton>
        )}

        {rolesQuery.data && (!rolesQuery.isError || roles.length > 0) && (
          <CatalogPagination
            getItemAriaLabel={(type) => t("roles:pagination." + type)}
            component="div"
            count={total}
            page={Math.min(page, lastPage)}
            onPageChange={(_, next) => setPage(next)}
            rowsPerPage={rowsPerPage}
            onRowsPerPageChange={event => { setRowsPerPage(Number(event.target.value)); setPage(0); }}
            rowsPerPageOptions={[5, 10, 25, 50]}
            disabled={isBusy}
            labelRowsPerPage={t("core:pagination.rows_per_page")}
            labelDisplayedRows={({ from, to, count }) => from + "–" + to + " " + t("core:pagination.of") + " " + count}
          />
        )}
      </CatalogTablePanel>

      <Menu
        anchorEl={menu?.anchor}
        open={!isMobile && Boolean(menu?.anchor.isConnected)}
        onClose={() => setMenu(null)}
        transformOrigin={{ horizontal: "right", vertical: "top" }}
        anchorOrigin={{ horizontal: "right", vertical: "bottom" }}
        slotProps={{ paper: { sx: { minWidth: 184 } }, list: { id: menuId } }}
      >
        {menu && [
          <MenuItem key="edit" disabled={isBusy} onClick={() => openEdit(menu.role)} sx={{ minHeight: 44 }}>
            <ListItemIcon><EditOutlinedIcon fontSize="small" /></ListItemIcon>
            <ListItemText primary={t("roles:actions_menu.update")} />
          </MenuItem>,
          ...(!isProtected(menu.role) ? [
            <MenuItem key="activity" disabled={isBusy} onClick={() => requestRoleChange(menu.role, "toggle")} sx={{ minHeight: 44 }}>
              <ListItemIcon>{toggleIcon(menu.role)}</ListItemIcon>
              <ListItemText primary={toggleLabel(menu.role)} />
            </MenuItem>,
            <Divider key="separator" />,
            <MenuItem key="delete" disabled={isBusy} onClick={() => requestRoleChange(menu.role, "delete")} sx={{ minHeight: 44, color: "error.main" }}>
              <ListItemIcon sx={{ color: "inherit" }}><DeleteOutlinedIcon fontSize="small" /></ListItemIcon>
              <ListItemText primary={t("roles:delete")} />
            </MenuItem>,
          ] : []),
        ]}
      </Menu>

      <RoleModal
        open={isRoleModalOpen}
        onClose={() => setIsRoleModalOpen(false)}
        onExited={restoreCatalogueFocus}
        onSubmit={saveRole}
        initialData={selectedRoleForEdit}
        availableActions={Array.from(actionLabels, ([value, label]) => ({ value, label: nameWithKey(label, value) }))}
        isSubmitting={isSaving}
      />

      <ConfirmDialog
        open={Boolean(changing)}
        onClose={() => setRoleToChange(null)}
        onExited={restoreCatalogueFocus}
        onConfirm={confirmRoleChange}
        autoFocusCancel
        closeOnEscape
        title={t(changeKind === "delete" ? "roles:confirm_delete_title" : deactivating ? "roles:confirm_deactivate_title" : "roles:confirm_activate_title")}
        message={changeMessage}
        confirmText={changeKind === "delete" ? t("roles:delete") : undefined}
        isLoading={isMutating}
        confirmDisabled={isBusy}
      />
    </CatalogSurface>
  );
}

export default function Roles() {
  return <EditorialThemeProvider><RolesCatalogue /></EditorialThemeProvider>;
}
