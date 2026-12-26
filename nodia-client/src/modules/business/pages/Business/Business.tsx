import type { MouseEvent } from "react";
import { useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import {
  Alert, Box, Button, Chip, FormControlLabel, IconButton, LinearProgress,
  ListItemIcon, ListItemText, Menu, MenuItem, Switch, ToggleButton, ToggleButtonGroup, Tooltip, Typography,
} from "@mui/material";
import AddCircleOutlined from "@mui/icons-material/AddCircleOutlined";
import BlockOutlined from "@mui/icons-material/BlockOutlined";
import CheckCircleOutlineOutlined from "@mui/icons-material/CheckCircleOutlineOutlined";
import EditOutlined from "@mui/icons-material/EditOutlined";
import MoreVert from "@mui/icons-material/MoreVert";
import PersonAddOutlined from "@mui/icons-material/PersonAddOutlined";
import VisibilityOutlined from "@mui/icons-material/VisibilityOutlined";
import { useIsMutating } from "@tanstack/react-query";
import { Skeleton } from "boneyard-js/react";
import ConfirmDialog from "../../../../components/ConfirmDialog";
import InputSearch from "../../../../components/inputs/InputSearch";
import { CardsGridSkeleton } from "../../../../components/skeletons";
import useAuthStore from "../../../../store/authStore";
import { useHasRole } from "../../../../store/generalSettings";
import {
  BusinessDirectoryCard, BusinessDirectorySurface, DirectoryCards, DirectoryEmpty, DirectoryFilters, DirectoryPagination,
} from "../../components/BusinessDirectory";
import { BUSINESS_ROUTE } from "../../constants/routes";
import { getBusinessDescription } from "../../infrastructure/businessDescription";
import type { BusinessEntity, BusinessFormData, GetBusinessesParams } from "../../infrastructure/types";
import { useBusinesses, useCreateBusiness, useUpdateBusiness } from "../../infrastructure/useServices";
import BusinessCollaboratorModal from "./components/BusinessCollaboratorModal";
import BusinessModal from "./components/BusinessModal";

type ActivityFilter = "active" | "inactive" | "all";
type RowDialogKind = "edit" | "collaborator" | "activity";
type DirectoryDialog = { kind: "create" } | { kind: RowDialogKind; business: BusinessEntity };
type RowMenu = { anchor: HTMLButtonElement; business: BusinessEntity };

export default function Business() {
  const { t } = useTranslation();
  const currentUserId = useAuthStore((state) => state.user?.id);
  const isSuperAdmin = useHasRole("super_admin");
  const [showAllBusinesses, setShowAllBusinesses] = useState(false);
  const [page, setPage] = useState(0);
  const [limit, setLimit] = useState(10);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<ActivityFilter>("active");
  const [dialog, setDialog] = useState<DirectoryDialog>();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [menu, setMenu] = useState<RowMenu>();

  const headingRef = useRef<HTMLHeadingElement>(null);
  const dialogOrigin = useRef<HTMLButtonElement | null>(null);
  const pendingFocus = useRef<HTMLButtonElement | null>(null);
  const activityInFlight = useRef(false);
  const activityFocus = useRef<HTMLButtonElement | null>(null);

  const createMutation = useCreateBusiness();
  const updateMutation = useUpdateBusiness();
  const isMutating = useIsMutating() > 0;
  const term = searchTerm.trim();
  const params: GetBusinessesParams = {
    page: page + 1,
    limit,
    all_businesses: isSuperAdmin && showAllBusinesses,
    q: {
      ...(term && { name_cont: term }),
      ...(statusFilter !== "all" && { is_active_eq: statusFilter === "active" }),
    },
  };
  const query = useBusinesses(params);
  const businesses = query.data?.data ?? [];
  const total = query.data?.meta?.total_items ?? businesses.length;
  const lastPage = Math.max(0, Math.ceil(total / limit) - 1);
  const visiblePage = Math.min(page, lastPage);
  const busy = query.isLoading || query.isFetching || isMutating;
  if (query.data && !query.isPlaceholderData && !query.isFetching && visiblePage !== page) {
    setPage(visiblePage);
  }

  useLayoutEffect(() => {
    const previous = pendingFocus.current;
    if (busy || !previous) return;
    pendingFocus.current = null;
    if (previous.ownerDocument.activeElement !== previous.ownerDocument.body) return;
    (previous.isConnected && !previous.disabled ? previous : headingRef.current)?.focus({ preventScroll: true });
  }, [busy, query.dataUpdatedAt, query.errorUpdatedAt]);

  useLayoutEffect(() => {
    const previous = activityFocus.current;
    if (updateMutation.isPending || !previous) return;
    activityFocus.current = null;
    const { activeElement, body } = previous.ownerDocument;
    if (dialogOpen && previous.isConnected &&
      (activeElement === body || activeElement === previous.closest('[role="dialog"]'))) {
      previous.focus({ preventScroll: true });
    }
  }, [dialogOpen, updateMutation.isPending]);

  function rememberControl(element: HTMLButtonElement | null | undefined) {
    if (element && element.ownerDocument.activeElement === element) pendingFocus.current = element;
  }

  function openCreate(event: MouseEvent<HTMLButtonElement>) {
    dialogOrigin.current = event.currentTarget;
    setDialog({ kind: "create" });
    setDialogOpen(true);
  }

  function openRowDialog(kind: RowDialogKind) {
    if (!menu) return;
    dialogOrigin.current = menu.anchor;
    setDialog({ kind, business: menu.business });
    setMenu(undefined);
    setDialogOpen(true);
  }

  function finishDialog() {
    const origin = dialogOrigin.current;
    dialogOrigin.current = null;
    setDialog(undefined);
    (origin?.isConnected && !origin.disabled ? origin : headingRef.current)?.focus({ preventScroll: true });
  }

  async function submitBusiness(data: BusinessFormData) {
    try {
      const payload = { name: data.name, translates: data.translates };
      if (dialog?.kind === "edit") {
        await updateMutation.mutateAsync({ id: dialog.business.id, payload });
      } else {
        await createMutation.mutateAsync({ ...payload, is_active: data.is_active ?? true });
      }
      setDialogOpen(false);
    } catch {
      // The mutation reports the error. The editor stays open with the current values.
    }
  }

  async function submitActivity() {
    if (dialog?.kind !== "activity" || activityInFlight.current) return;
    activityInFlight.current = true;
    const active = headingRef.current?.ownerDocument.activeElement;
    activityFocus.current = active instanceof HTMLButtonElement ? active : null;
    try {
      await updateMutation.mutateAsync({
        id: dialog.business.id,
        payload: { is_active: !dialog.business.is_active },
      });
      setDialogOpen(false);
    } catch {
      // Keep the confirmation and its business selected for retry.
    } finally {
      activityInFlight.current = false;
    }
  }

  const clearFilters = (event: MouseEvent<HTMLButtonElement>) => {
    rememberControl(event.currentTarget);
    setSearchTerm("");
    setStatusFilter("active");
    setPage(0);
  };

  const hasFilter = term !== "" || statusFilter !== "active";
  const activityBusiness = dialog?.kind === "activity" ? dialog.business : undefined;

  return (
    <BusinessDirectorySurface onCreate={openCreate} busy={busy} titleRef={headingRef}>
      <DirectoryFilters>
        <InputSearch
          value={searchTerm}
          onChange={(value) => { setSearchTerm(value); setPage(0); }}
          ariaLabel={t("business:search_placeholder")}
          placeholder={t("business:search_placeholder")}
          variant="outlined"
          disabled={busy}
        />
        <ToggleButtonGroup
          value={statusFilter}
          exclusive
          onChange={(event, next: ActivityFilter | null) => {
            if (!next) return;
            rememberControl(event.currentTarget instanceof HTMLButtonElement ? event.currentTarget : null);
            setStatusFilter(next);
            setPage(0);
          }}
          size="small"
          disabled={busy}
          aria-label={t("business:cash.activity")}
          sx={{ "& .MuiToggleButton-root": { borderRadius: 0 } }}
        >
          <ToggleButton value="active">{t("business:status_active")}</ToggleButton>
          <ToggleButton value="inactive">{t("business:status_inactive")}</ToggleButton>
          <ToggleButton value="all">{t("business:all")}</ToggleButton>
        </ToggleButtonGroup>
        {isSuperAdmin && (
          <FormControlLabel
            labelPlacement="start"
            label={t("business:all_system_businesses")}
            sx={{ m: 0, gap: 0.5, minHeight: 44, justifyContent: "space-between" }}
            control={<Switch
              checked={showAllBusinesses}
              onChange={(_event, checked) => { setShowAllBusinesses(checked); setPage(0); }}
              disabled={busy}
              color="success"
            />}
          />
        )}
      </DirectoryFilters>

      {query.isError && (
        <Alert severity="error" action={<Button
          color="inherit"
          sx={{ minHeight: 44 }}
          disabled={busy}
          onClick={(event) => {
            rememberControl(event.currentTarget);
            void query.refetch({ cancelRefetch: false });
          }}
        >{t("core:retry")}</Button>}>
          {t("core:server_error_alert")}
        </Alert>
      )}

      <Box sx={{ position: "relative", minWidth: 0 }} aria-busy={busy}>
        {busy && !query.isLoading && <LinearProgress aria-label={t("core:loading_route")}
          sx={{ position: "absolute", insetInline: 0, top: 0, zIndex: 2 }} />}
        <Skeleton loading={query.isLoading} fallback={<CardsGridSkeleton count={6} />}>
          {businesses.length > 0 ? <DirectoryCards>
            {businesses.map((business) => {
              const isOwner = business.user_role === "owner" ||
                (Boolean(currentUserId) && String(business.owner_id) === String(currentUserId));
              const isMenuOpen = business.id === menu?.business.id;
              return (
                <BusinessDirectoryCard
                  key={business.id}
                  to={`${BUSINESS_ROUTE}/${business.id}`}
                  name={business.name}
                  active={business.is_active}
                  description={getBusinessDescription(business)}
                  productsCount={business.products_count ?? 0}
                  collaboratorsCount={business.collaborators_count ?? 0}
                  blocked={busy}
                  actions={isOwner && <IconButton
                    id={`business-directory-actions-${business.id}`}
                    disabled={busy}
                    aria-label={t("business:actions_menu")}
                    aria-haspopup="menu"
                    aria-expanded={isMenuOpen}
                    aria-controls={isMenuOpen ? "business-directory-row-menu" : undefined}
                    onClick={(event) => setMenu({ anchor: event.currentTarget, business })}
                  ><MoreVert fontSize="small" /></IconButton>}
                  providers={Boolean(business.top_providers?.length) && <>
                    {business.top_providers?.map((provider) => <Tooltip key={provider.id}
                      title={t("business:provider_products_tooltip", { name: provider.name, count: provider.products_count ?? 0 })}>
                      <Chip variant="outlined" label={provider.name} sx={{ height: "auto" }} />
                    </Tooltip>)}
                    {business.has_more_providers && <Tooltip title={t("business:more_providers")}>
                      <Chip label="..." size="small" variant="outlined" />
                    </Tooltip>}
                  </>}
                />
              );
            })}
          </DirectoryCards> : !query.isError && !query.isLoading && <DirectoryEmpty>
            <Typography component="h2" variant="h6">{t("business:empty_title")}</Typography>
            <Typography color="text.secondary">{t("business:empty_description")}</Typography>
            {hasFilter ? <Button variant="outlined" disabled={busy} onClick={clearFilters}>
              {t("core:clear_filters")}
            </Button> : <Button variant="contained" startIcon={<AddCircleOutlined />} disabled={busy} onClick={openCreate}>
              {t("business:create_first_business")}
            </Button>}
          </DirectoryEmpty>}
        </Skeleton>
      </Box>

      {total > 0 && (
        <DirectoryPagination
          component="div"
          count={total}
          page={visiblePage}
          onPageChange={(event, next) => { rememberControl(event?.currentTarget); setPage(next); }}
          rowsPerPage={limit}
          onRowsPerPageChange={(event) => { setLimit(Number(event.target.value)); setPage(0); }}
          rowsPerPageOptions={[10, 15, 20, 25]}
          disabled={busy}
          labelRowsPerPage={t("core:pagination.rows_per_page")}
          labelDisplayedRows={({ from, to, count }) => t("core:displayed_rows", { from, to, count })}
        />
      )}

      <Menu
        anchorEl={menu?.anchor}
        open={Boolean(menu)}
        onClose={() => setMenu(undefined)}
        anchorOrigin={{ horizontal: "right", vertical: "bottom" }}
        transformOrigin={{ horizontal: "right", vertical: "top" }}
        slotProps={{
          list: { id: "business-directory-row-menu", "aria-labelledby": menu?.anchor.id },
          paper: { sx: { minWidth: 200, "& .MuiMenuItem-root": { minHeight: 44 } } },
        }}
      >
        {menu && <MenuItem component={Link} to={`${BUSINESS_ROUTE}/${menu.business.id}`} onClick={() => setMenu(undefined)}>
          <ListItemIcon><VisibilityOutlined fontSize="small" /></ListItemIcon>
          <ListItemText>{t("business:action_view_detail")}</ListItemText>
        </MenuItem>}
        <MenuItem onClick={() => openRowDialog("edit")}>
          <ListItemIcon><EditOutlined fontSize="small" /></ListItemIcon>
          <ListItemText>{t("business:action_update")}</ListItemText>
        </MenuItem>
        <MenuItem onClick={() => openRowDialog("collaborator")}>
          <ListItemIcon><PersonAddOutlined fontSize="small" /></ListItemIcon>
          <ListItemText>{t("business:action_add_collaborator")}</ListItemText>
        </MenuItem>
        <MenuItem onClick={() => openRowDialog("activity")}>
          <ListItemIcon>{menu?.business.is_active ? <BlockOutlined fontSize="small" color="error" /> :
            <CheckCircleOutlineOutlined fontSize="small" color="success" />}</ListItemIcon>
          <ListItemText>{t(menu?.business.is_active ? "business:action_deactivate" : "business:action_activate")}</ListItemText>
        </MenuItem>
      </Menu>

      {(dialog?.kind === "create" || dialog?.kind === "edit") && (
        <BusinessModal
          open={dialogOpen}
          onClose={() => setDialogOpen(false)}
          onExited={finishDialog}
          onSubmit={submitBusiness}
          initialData={dialog.kind === "edit" ? dialog.business : undefined}
          editActivity={dialog.kind === "create"}
          isSubmitting={createMutation.isPending || updateMutation.isPending}
        />
      )}
      {dialog?.kind === "collaborator" && (
        <BusinessCollaboratorModal
          open={dialogOpen}
          onClose={() => setDialogOpen(false)}
          onExited={finishDialog}
          businessId={dialog.business.id}
          businessName={dialog.business.name}
        />
      )}
      {activityBusiness && (
        <ConfirmDialog
          open={dialogOpen}
          onClose={() => setDialogOpen(false)}
          onExited={finishDialog}
          closeOnEscape
          autoFocusCancel
          isLoading={updateMutation.isPending}
          title={t(activityBusiness.is_active ? "business:confirm_deactivate_title" : "business:confirm_activate_title")}
          message={t(activityBusiness.is_active ? "business:confirm_deactivate_message" : "business:confirm_activate_message", {
            name: activityBusiness.name,
          })}
          onConfirm={submitActivity}
          confirmText={t(activityBusiness.is_active ? "business:action_deactivate" : "business:action_activate")}
        />
      )}
    </BusinessDirectorySurface>
  );
}
