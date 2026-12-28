import { useQueryClient } from "@tanstack/react-query";
import {
  Box, Button, Chip, LinearProgress, ListItemIcon, ListItemText, Menu, MenuItem, Stack, Table,
  TableBody, TableCell, TableHead, TableRow, TextField, Typography, useMediaQuery, useTheme,
} from "@mui/material";
import AddOutlinedIcon from "@mui/icons-material/AddOutlined";
import BlockOutlinedIcon from "@mui/icons-material/BlockOutlined";
import CheckCircleOutlineOutlinedIcon from "@mui/icons-material/CheckCircleOutlineOutlined";
import ChecklistOutlinedIcon from "@mui/icons-material/ChecklistOutlined";
import ContentCopyOutlinedIcon from "@mui/icons-material/ContentCopyOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import MoreVertOutlinedIcon from "@mui/icons-material/MoreVertOutlined";
import { Skeleton } from "boneyard-js/react";
import MuiSkeleton from "@mui/material/Skeleton";
import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { sileo } from "sileo";
import BaseModal from "../../../../../../components/BaseModal";
import InputSearch from "../../../../../../components/inputs/InputSearch";
import QueryErrorAlert from "../../../../../../components/QueryErrorAlert";
import { TableToolbar } from "../../../../../../components/TableToolbar";
import { TableSkeleton } from "../../../../../../components/skeletons";
import EditorialThemeProvider from "../../../../../../providers/EditorialThemeProvider";
import { clientEditorialTypography } from "../../../../../../theme/editorialTypography";
import { compactTableFrame } from "@nodia/ui-preferences/theme";
import { CatalogResults, CatalogSurface } from "../../../../../generalSettings/catalogStyles";
import BusinessPagination from "../../../../components/BusinessPagination";
import { isShoppingListScopeError } from "./infrastructure/services";
import type { ShoppingListSummary } from "./infrastructure/services";
import {
  notifyShoppingListError, shoppingListDetailOptions, shoppingListKeys,
  useHasListScope, useListScopeGuard, useOwnsListScope, useShoppingLists,
} from "./infrastructure/useServices";
import type { ShoppingListScope } from "./infrastructure/useServices";
import ListActivityDialog from "./ListActivityDialog";
import ListChecklist from "./ListChecklist";
import ListEditor from "./ListEditor";
import { listClipboardText } from "./listDraft";
import { ListMobileCard, ListName, ListTableScroll, TouchIconButton } from "./styles";

type ListOverlay =
  | { kind: "new" }
  | { kind: "edit" | "checklist" | "activity"; selected: ShoppingListSummary }
  | { kind: "copy"; text: string };
type ListMenu = { anchor: HTMLButtonElement; selected: ShoppingListSummary; mobile: boolean };

const rowsPerPageOptions = [10, 20, 50, 100];

export default function ListsTab(scope: ShoppingListScope) {
  return <EditorialThemeProvider><ListCatalog {...scope} /></EditorialThemeProvider>;
}

function ListCatalog(scope: ShoppingListScope) {
  const { t, i18n } = useTranslation(["business", "core"]);
  const mobile = useMediaQuery(useTheme().breakpoints.down("sm"));
  const id = useId();
  const client = useQueryClient();
  const active = useHasListScope(scope);
  const ownsScope = useOwnsListScope(scope);
  const canUseResult = useListScopeGuard(scope);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [limit, setLimit] = useState(20);
  const [overlay, setOverlay] = useState<ListOverlay>();
  const [menu, setMenu] = useState<ListMenu>();
  const [copying, setCopying] = useState(false);
  const [copyBlocked, setCopyBlocked] = useState(false);
  const copyBusy = useRef(false);
  const surface = useRef<HTMLElement>(null);
  const opener = useRef("");
  const copyInput = useRef<HTMLTextAreaElement>(null);
  const result = useShoppingLists(scope, page + 1, limit, search.trim());
  const accessLost = !ownsScope || isShoppingListScopeError(result.error);
  const data = accessLost ? undefined : result.data;
  const busy = !active || result.isFetching || copying;
  const disabled = busy || accessLost;
  const visibleMenu = menu && !accessLost && menu.mobile === mobile ? menu : undefined;
  const ActivityIcon = visibleMenu?.selected.is_active ? BlockOutlinedIcon : CheckCircleOutlineOutlinedIcon;
  const activityAction = visibleMenu?.selected.is_active ? "business:market_lists.deactivate" : "business:market_lists.activate";
  const locale = i18n.resolvedLanguage ?? i18n.language;
  const title = t("business:market_lists.title");
  const titleId = `${id}-title`;
  const createId = `${id}-create`;
  const menuId = `${id}-actions`;
  const emptyMessage = t(search.trim() ? "business:market_lists.no_results" : "business:market_lists.empty");
  const columns = [
    { header: t("business:market_lists.name") },
    { header: t("business:tab_products"), align: "right" as const },
    { header: t("business:market_lists.status"), align: "left" as const },
    { header: t("business:market_lists.actions"), align: "center" as const },
  ];

  useEffect(() => {
    if (!menu || menu.mobile === mobile || accessLost) return;
    const frame = requestAnimationFrame(() => {
      opener.current = menu.anchor.id;
      setMenu(undefined);
    });
    return () => cancelAnimationFrame(frame);
  }, [accessLost, menu, mobile]);

  useEffect(() => {
    if (!accessLost || (!menu && !overlay)) return;
    const frame = requestAnimationFrame(() => {
      setMenu(undefined);
      setOverlay(undefined);
    });
    return () => cancelAnimationFrame(frame);
  }, [accessLost, menu, overlay]);

  useEffect(() => {
    if (busy || overlay || menu || !opener.current) return;
    const frame = requestAnimationFrame(() => {
      const root = surface.current;
      const targetId = opener.current;
      opener.current = "";
      if (!root || !canUseResult()) return;
      const { activeElement, body } = root.ownerDocument;
      if (activeElement && activeElement !== body && !root.contains(activeElement) &&
        !activeElement.closest('[role="dialog"], [role="menu"]')) return;
      const target = root.ownerDocument.getElementById(targetId);
      if (target && root.contains(target) && !target.matches(':disabled, [aria-disabled="true"]')) {
        target.focus({ preventScroll: true });
      } else {
        root.focus();
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [busy, overlay, menu, canUseResult]);

  const close = () => setOverlay(undefined);

  const open = (next: ListOverlay, origin: string) => {
    opener.current = origin;
    setOverlay(next);
  };

  const writeClipboard = async (text: string) => {
    if (!navigator.clipboard?.writeText) return false;
    try {
      await navigator.clipboard.writeText(text);
      if (canUseResult()) sileo.success({ title: t("business:market_lists.copied") });
      return true;
    } catch {
      return false;
    }
  };

  const copy = async (selected: ShoppingListSummary, origin: string) => {
    if (copyBusy.current || !canUseResult()) return;
    copyBusy.current = true;
    opener.current = origin;
    setCopying(true);
    try {
      const detail = await client.fetchQuery(shoppingListDetailOptions(scope, selected.id));
      if (!canUseResult()) return;
      const text = listClipboardText(detail, locale);
      if (!text) {
        sileo.info({ title: t("business:market_lists.empty_items") });
      } else if (!(await writeClipboard(text)) && canUseResult()) {
        setCopyBlocked(false);
        setOverlay({ kind: "copy", text });
      }
    } catch (error) {
      if (!canUseResult()) return;
      notifyShoppingListError(scope, error);
      if (isShoppingListScopeError(error)) void client.invalidateQueries({ queryKey: shoppingListKeys.list(scope) });
    } finally {
      copyBusy.current = false;
      if (canUseResult()) setCopying(false);
    }
  };

  const retryCopy = async (text: string) => {
    if (copyBusy.current) return;
    copyBusy.current = true;
    setCopying(true);
    const copied = await writeClipboard(text);
    copyBusy.current = false;
    if (!canUseResult()) return;
    setCopying(false);
    if (copied) close();
    else {
      setCopyBlocked(true);
      copyInput.current?.focus();
      copyInput.current?.select();
    }
  };

  const renderActions = (selected: ShoppingListSummary) => {
    const checkId = `${id}-check-${selected.id}`;
    const actionsId = `${id}-actions-${selected.id}`;
    const expanded = visibleMenu?.selected.id === selected.id;
    return <Stack direction="row" spacing={0.5} sx={{ justifyContent: { xs: "flex-start", sm: "flex-end" }, alignItems: "center" }}>
      <Button id={checkId} variant="outlined" startIcon={<ChecklistOutlinedIcon />} disabled={disabled}
        aria-label={t("business:market_lists.named_action", { action: t("business:market_lists.checklist"), name: selected.name })}
        onClick={() => open({ kind: "checklist", selected }, checkId)} sx={{ minHeight: 44 }}>
        {t("business:market_lists.checklist")}
      </Button>
      <TouchIconButton id={actionsId} disabled={disabled}
        aria-label={t("business:market_lists.named_action", { action: t("business:market_lists.actions"), name: selected.name })}
        aria-haspopup="menu" aria-expanded={expanded} aria-controls={expanded ? menuId : undefined}
        onClick={event => setMenu({ anchor: event.currentTarget, selected, mobile })}>
        <MoreVertOutlinedIcon fontSize="small" />
      </TouchIconButton>
    </Stack>;
  };

  return <CatalogSurface ref={surface} role="group" aria-labelledby={titleId} tabIndex={-1}
    sx={{ display: "grid", gap: { xs: 1.5, sm: 2 }, "&:focus-visible": { outline: "2px solid CanvasText", outlineOffset: 2 } }}>
    <TableToolbar
      title={<Typography id={titleId} component="h2" variant="h5">{title}</Typography>}
      search={(
        <InputSearch value={search} onChange={value => { setSearch(value); setPage(0); }}
          placeholder={t("business:market_lists.search")} disabled={disabled} />
      )}
      actions={(
        <Button id={createId} variant="contained" startIcon={<AddOutlinedIcon />} disabled={disabled}
          onClick={() => open({ kind: "new" }, createId)}>
          {t("business:market_lists.create")}
        </Button>
      )}
    />
    <QueryErrorAlert isError={result.isError} isFetching={result.isFetching} onRetry={result.refetch} />
    <CatalogResults aria-busy={result.isFetching || copying}
      sx={(theme) => ({ [theme.breakpoints.up("sm")]: compactTableFrame(theme) })}>
      {result.isFetching && !result.isLoading && <LinearProgress aria-label={t("business:market_lists.loading")}
        sx={{ position: "absolute", inset: "0 0 auto", height: 2 }} />}
      <Skeleton loading={result.isLoading} fallback={mobile ? (
        <Box component="ul" aria-hidden="true" sx={{ p: 0, m: 0 }}>
          {[0, 1, 2].map((index) => (
            <ListMobileCard key={index}>
              <MuiSkeleton width="58%" height={26} animation={false} />
              <MuiSkeleton width="36%" height={20} animation={false} />
            </ListMobileCard>
          ))}
        </Box>
      ) : <TableSkeleton columns={columns} paperSx={{ border: 0, borderRadius: 0 }} />}>
        {data && (mobile ? (
          data.items.length > 0 ? <Box component="ul" sx={{ p: 0, m: 0 }}>
            {data.items.map(selected => <ListMobileCard key={selected.id}>
              <Stack direction="row" sx={{ alignItems: "baseline", flexWrap: "wrap", gap: 1, justifyContent: "space-between" }}>
                <ListName component="h3" sx={{ flex: "1 1 10rem", minWidth: 0 }}>{selected.name}</ListName>
                <ListStatus active={selected.is_active} />
              </Stack>
              <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: "tabular-nums" }}>
                {t("business:market_lists.product_count", { count: selected.item_count })}
              </Typography>
              {renderActions(selected)}
            </ListMobileCard>)}
          </Box> : !result.isError && <Typography sx={{ py: 3 }} role="status">{emptyMessage}</Typography>
        ) : (
          <ListTableScroll tabIndex={0} role="region" aria-label={t("business:market_lists.table_region")}>
            <Table aria-label={title}>
              <TableHead>
                <TableRow>
                  {columns.map(({ header, align }, index) => <TableCell key={header} scope="col" align={align}
                    data-list-actions={index === columns.length - 1 ? "" : undefined}>{header}</TableCell>)}
                </TableRow>
              </TableHead>
              <TableBody>
                {!result.isError && data.items.length === 0 && <TableRow>
                  <TableCell colSpan={columns.length} sx={{ py: 3 }}>
                    <Typography variant="body2" role="status">{emptyMessage}</Typography>
                  </TableCell>
                </TableRow>}
                {data.items.map(selected => <TableRow key={selected.id} hover>
                  <TableCell component="th" scope="row" sx={{ width: "55%" }}>
                    <ListName component="span">{selected.name}</ListName>
                  </TableCell>
                  <TableCell align="right">{selected.item_count}</TableCell>
                  <TableCell align="left"><ListStatus active={selected.is_active} /></TableCell>
                  <TableCell align="right" data-list-actions>{renderActions(selected)}</TableCell>
                </TableRow>)}
              </TableBody>
            </Table>
          </ListTableScroll>
        ))}
      </Skeleton>
      {data && <BusinessPagination component="div" count={data.pagination.total}
        page={Math.min(data.pagination.page - 1, Math.max(0, data.pagination.total_pages - 1))}
        rowsPerPage={data.pagination.limit}
        onPageChange={(_, next) => setPage(next)}
        onRowsPerPageChange={event => { setLimit(Number(event.target.value)); setPage(0); }}
        rowsPerPageOptions={rowsPerPageOptions} disabled={disabled}
        sx={{ fontVariantNumeric: "tabular-nums",
          "& .MuiTablePagination-toolbar": { px: 0 },
          "& .MuiTablePagination-actions button": { width: 44, height: 44 } }}
        labelRowsPerPage={t("core:pagination.rows_per_page")}
        labelDisplayedRows={({ from, to, count }) => t("core:displayed_rows", { from, to, count })}
      />}
    </CatalogResults>
    {visibleMenu && <Menu anchorEl={visibleMenu.anchor} open onClose={() => setMenu(undefined)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{ list: { id: menuId, "aria-labelledby": visibleMenu.anchor.id }, paper: { sx: clientEditorialTypography } }}>
        <MenuItem disabled={disabled} onClick={() => {
          setMenu(undefined);
          open({ kind: "edit", selected: visibleMenu.selected }, visibleMenu.anchor.id);
        }}>
          <ListItemIcon><EditOutlinedIcon fontSize="small" /></ListItemIcon>
          <ListItemText>{t("business:market_lists.edit")}</ListItemText>
        </MenuItem>
        <MenuItem disabled={disabled} onClick={() => { setMenu(undefined); void copy(visibleMenu.selected, visibleMenu.anchor.id); }}>
          <ListItemIcon><ContentCopyOutlinedIcon fontSize="small" /></ListItemIcon>
          <ListItemText>{t("business:market_lists.copy")}</ListItemText>
        </MenuItem>
        <MenuItem disabled={disabled} onClick={() => {
          setMenu(undefined);
          open({ kind: "activity", selected: visibleMenu.selected }, visibleMenu.anchor.id);
        }}>
          <ListItemIcon><ActivityIcon fontSize="small" /></ListItemIcon>
          <ListItemText>{t(activityAction)}</ListItemText>
        </MenuItem>
    </Menu>}
    {!accessLost && (overlay?.kind === "new" || overlay?.kind === "edit") && <ListEditor
      scope={scope} selected={overlay.kind === "edit" ? overlay.selected : undefined} onClose={close}
    />}
    {!accessLost && overlay?.kind === "checklist" && <ListChecklist scope={scope} selected={overlay.selected} onClose={close} />}
    {!accessLost && overlay?.kind === "activity" && <ListActivityDialog scope={scope} selected={overlay.selected} onClose={close} />}
    {!accessLost && overlay?.kind === "copy" && <BaseModal open
      title={t("business:market_lists.copy_text_title")}
      subtitle={t("business:market_lists.copy_fallback")}
      onClose={close} closeDisabled={copying}
      actions={<Button variant="contained" startIcon={<ContentCopyOutlinedIcon />} disabled={copying}
        onClick={() => void retryCopy(overlay.text)} sx={{ minHeight: 44 }}>{t("business:market_lists.copy_text")}</Button>}>
      <TextField label={t("business:market_lists.items_and_quantities")} value={overlay.text}
        inputRef={copyInput} multiline minRows={3} maxRows={10} autoFocus fullWidth
        onFocus={event => event.target.select()} slotProps={{ input: { readOnly: true } }} />
      {copyBlocked && <Typography variant="body2" color="text.secondary" role="status" sx={{ mt: 1 }}>
        {t("business:market_lists.copy_blocked")}
      </Typography>}
    </BaseModal>}
  </CatalogSurface>;
}

function ListStatus({ active }: { active: boolean }) {
  const { t } = useTranslation("business");
  return <Chip label={t(active ? "status_active" : "status_inactive")}
    color={active ? "success" : "default"} variant="outlined" size="small" sx={{ color: "text.primary" }} />;
}
