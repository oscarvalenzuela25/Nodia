import AddOutlined from "@mui/icons-material/AddOutlined";
import ArchiveOutlined from "@mui/icons-material/ArchiveOutlined";
import EditOutlined from "@mui/icons-material/EditOutlined";
import UnarchiveOutlined from "@mui/icons-material/UnarchiveOutlined";
import { Alert, Box, Button, Chip, IconButton, LinearProgress, Skeleton as Placeholder, Stack, Tooltip, Typography } from "@mui/material";
import { useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "boneyard-js/react";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import Filter from "../../../../../../components/Filter";
import ActiveStatusSelect, { type ActiveFilterStatus } from "../../../../../../components/Filter/components/ActiveStatusSelect";
import FilterChips from "../../../../../../components/Filter/components/FilterChips";
import InputSearch from "../../../../../../components/inputs/InputSearch";
import QueryErrorAlert from "../../../../../../components/QueryErrorAlert";
import { TableToolbar } from "../../../../../../components/TableToolbar";
import { CategoryDialog, type CategoryAction } from "./CategoryDialog";
import { isEcommerceAccessError, type EcommerceCategory } from "./infrastructure/services";
import { ecommerceKeys, useActiveEcommerce, useEcommerceCategories } from "./infrastructure/useServices";
import { maxCategorySearch } from "./schemas";
import { CategoryCard } from "./styles";
import type { StoreScope } from "./types";

export function CategoriesView({ scope }: { scope: StoreScope }) {
  const { t } = useTranslation(["business", "core"]);
  const client = useQueryClient();
  const active = useActiveEcommerce(scope);
  const add = useRef<HTMLButtonElement>(null);
  const source = useRef<HTMLElement | null>(null);
  const [status, setStatus] = useState<ActiveFilterStatus>("active");
  const [draftStatus, setDraftStatus] = useState<ActiveFilterStatus>("active");
  const [search, setSearch] = useState("");
  const [cursors, setCursors] = useState<string[]>([]);
  const [action, setAction] = useState<CategoryAction>();
  const query = useEcommerceCategories(scope, { status, search: search.trim(), cursor: cursors.at(-1) });
  const denied = isEcommerceAccessError(query.error);
  const items = denied ? undefined : query.data?.items;
  const busy = !active || query.isFetching;
  const disabled = busy || denied || (query.isError && !query.data);
  const applyStatus = (next: ActiveFilterStatus) => {
    setStatus(next);
    setCursors([]);
  };
  const show = (next: CategoryAction, origin: HTMLElement) => {
    source.current = origin;
    setAction(next);
  };
  const close = () => {
    setAction(undefined);
    requestAnimationFrame(() => {
      if (source.current?.isConnected) source.current.focus();
      else add.current?.focus();
    });
  };

  const saved = (category: EcommerceCategory) => {
    client.setQueryData<EcommerceCategory>(ecommerceKeys.category(scope, category.id), previous =>
      previous && BigInt(previous.version) > BigInt(category.version) ? previous : category);
    void client.invalidateQueries({ queryKey: ecommerceKeys.categories(scope) });
    void client.invalidateQueries({
      queryKey: ["ecommerce", scope.actorId, scope.sessionVersion, scope.businessId, "category-assignment"],
    });
    setCursors([]);
    close();
  };

  return (
    <Stack spacing={2} aria-busy={query.isFetching}>
      <TableToolbar
        title={<Typography component="h3" variant="h6">{t("business:ecommerce.categories")}</Typography>}
        filter={<Filter disabled={disabled} activeCount={status === "all" ? 0 : 1}
          onOpen={() => setDraftStatus(status)} onFilter={() => applyStatus(draftStatus)}
          onClear={() => { setSearch(""); applyStatus("active"); }}>
          <ActiveStatusSelect value={draftStatus} disabled={disabled} onChange={setDraftStatus} />
        </Filter>}
        selectedFilters={status !== "all" && <Box>
          <FilterChips label={t("business:filter_chips_status", { value: t(`core:active_filter.${status}`) })}
            onAction={() => applyStatus("all")} disabled={disabled} />
        </Box>}
        search={<InputSearch value={search} fullWidth ariaLabel={t("business:ecommerce.search_categories")}
          placeholder={t("business:ecommerce.search_categories")} disabled={disabled}
          onChange={value => { setSearch(value.slice(0, maxCategorySearch)); setCursors([]); }} />}
        actions={<Button ref={add} variant="contained" startIcon={<AddOutlined />}
          disabled={disabled} onClick={event => show({ kind: "create" }, event.currentTarget)}>
          {t("business:ecommerce.create_category")}
        </Button>}
      />

      {query.isFetching && !query.isPending && <LinearProgress aria-label={t("business:ecommerce.loading")} />}
      {denied
        ? <Alert severity="error">{t("business:ecommerce.access_denied")}</Alert>
        : <QueryErrorAlert isError={query.isError} isFetching={busy} onRetry={query.refetch} />}
      {query.isLoading && <Skeleton loading fallback={<Placeholder variant="rounded" height={82} />}>
        <Box component="div" sx={{ minHeight: 82 }} />
      </Skeleton>}
      {items?.length === 0 && <Typography variant="body2" color="text.secondary">
        {t("business:ecommerce.no_categories")}
      </Typography>}
      {items?.map(item => (
        <CategoryCard key={item.id} variant="outlined">
          <Box sx={{ minWidth: 0 }}>
            <Stack direction="row" useFlexGap spacing={0.75} sx={{ flexWrap: "wrap", alignItems: "center" }}>
              <Typography component="h4" variant="subtitle1" sx={{ fontWeight: 600 }}>{item.name}</Typography>
              <Chip
                size="small" variant="outlined" color={item.isActive ? "success" : "default"}
                label={t(item.isActive ? "core:active_filter.active" : "core:active_filter.inactive")}
              />
            </Stack>
            <Typography variant="body2" color="text.secondary">{item.slug}</Typography>
          </Box>
          <Stack direction="row" spacing={1}>
            <CategoryActionButton item={item} disabled={disabled} kind="edit" onSelect={show} />
            <CategoryActionButton item={item} disabled={disabled} kind="activity" onSelect={show} />
          </Stack>
        </CategoryCard>
      ))}
      {(cursors.length > 0 || query.data?.nextCursor) && !denied && (
        <Stack direction="row" spacing={1} useFlexGap sx={{ justifyContent: "flex-end", flexWrap: "wrap" }}>
          <Button variant="outlined" disabled={disabled || cursors.length === 0}
            onClick={() => setCursors(previous => previous.slice(0, -1))}>{t("business:ecommerce.previous")}</Button>
          <Button variant="outlined" disabled={disabled || !query.data?.nextCursor} onClick={() => {
            const next = query.data?.nextCursor;
            if (next) setCursors(previous => [...previous, next]);
          }}>{t("business:ecommerce.next")}</Button>
        </Stack>
      )}
      {action && <CategoryDialog scope={scope} action={action} onClose={close} onSaved={saved} />}
    </Stack>
  );
}

function CategoryActionButton({ item, disabled, kind, onSelect }: {
  item: EcommerceCategory;
  disabled: boolean;
  kind: "edit" | "activity";
  onSelect: (action: CategoryAction, element: HTMLElement) => void;
}) {
  const { t } = useTranslation("business");
  const name = t(kind === "edit" ? "business:ecommerce.edit_category"
    : item.isActive ? "business:ecommerce.archive" : "business:ecommerce.reactivate");
  const label = t("business:ecommerce.named_action", { action: name, name: item.name });
  return <Tooltip title={name}>
    <span><IconButton aria-label={label} disabled={disabled} sx={{ width: 44, height: 44 }}
      onClick={event => onSelect({ kind, category: item }, event.currentTarget)}>
      {kind === "edit" ? <EditOutlined /> : item.isActive ? <ArchiveOutlined /> : <UnarchiveOutlined />}
    </IconButton></span>
  </Tooltip>;
}
