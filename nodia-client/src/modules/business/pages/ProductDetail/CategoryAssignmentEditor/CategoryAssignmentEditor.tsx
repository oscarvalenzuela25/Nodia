import { Alert, Box, Button, LinearProgress, Skeleton as Placeholder, Stack, Typography } from "@mui/material";
import { Skeleton } from "boneyard-js/react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import BaseModal from "../../../../../components/BaseModal";
import QueryErrorAlert from "../../../../../components/QueryErrorAlert";
import SelectMultipleInput from "../../../../../components/inputs/SelectMultipleInput";
import { BUSINESS_ROUTE } from "../../../constants/routes";
import type { ProductDetailScope } from "../infrastructure/useServices";
import { categoryAssignmentIssue, maxProductCategories, type CategoryAssignmentPage, type CategoryOption } from "./infrastructure/services";
import { useCategoryAssignment } from "./infrastructure/useServices";
import { Comparison } from "./styles";

export default function CategoryAssignmentEditor({ scope, onClose }: { scope: ProductDetailScope; onClose: () => void }) {
  const { t } = useTranslation(["product", "core"]);
  const [term, setTerm] = useState("");
  const [search, setSearch] = useState("");
  const [baseline, setBaseline] = useState<CategoryAssignmentPage | null>(null);
  const [edited, setEdited] = useState<CategoryOption[] | null>(null);
  const [comparison, setComparison] = useState<CategoryAssignmentPage | null>(null);
  const [overLimit, setOverLimit] = useState(false);
  const assignment = useCategoryAssignment(scope, search);
  const { query, issue, pending } = assignment;
  const first = query.data?.pages[0];

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(term), 350);
    return () => window.clearTimeout(timer);
  }, [term]);

  if (first && !baseline) setBaseline(first);
  const current = baseline ?? first;
  const selected = edited ?? current?.selected ?? [];
  const hasStore = Boolean(current?.storeId);
  const unavailable = issue === "unavailable" || categoryAssignmentIssue(query.error) === "unavailable";
  const unconfirmed = issue === "unconfirmed";
  const conflict = issue === "conflict";
  const loading = !current && query.isLoading;
  const saveBlocked = pending || query.isFetching || !assignment.canRead;
  const busy = saveBlocked || term !== search;

  const options = new Map<string, CategoryOption>();
  query.data?.pages.forEach(page => page.items.forEach(option => options.set(option.id, option)));
  current?.selected.forEach(option => {
    if (!option.isActive &&
        (!search || [option.name, option.slug].some(value => value.toLowerCase().includes(search.toLowerCase())))) {
      options.set(option.id, option);
    }
  });
  const selectorOption = (option: CategoryOption) => ({
    value: option.id,
    label: option.isActive ? option.name : t("product:category_assignment.archived_option", { name: option.name }),
  });

  const changeSelection = (ids: string[]) => {
    if (ids.length > maxProductCategories) {
      setOverLimit(true);
      return;
    }
    const known = new Map([...selected.map(option => [option.id, option] as const), ...options]);
    setOverLimit(false);
    setEdited(ids.flatMap(id => {
      const option = known.get(id);
      return option ? [option] : [];
    }));
    if (issue === "rejected") assignment.clearIssue();
  };

  const submit = async () => {
    if (saveBlocked || !current?.storeId || unavailable || conflict) return;
    const saved = await assignment.submit(unconfirmed ? undefined : {
      storeId: current.storeId,
      expectedVersion: current.version,
      categoryIds: selected.map(option => option.id).sort(),
    });
    if (saved) onClose();
  };

  const review = async () => {
    const latest = await query.refetch();
    if (latest.isSuccess) setComparison(latest.data.pages[0]);
  };
  const applyReview = (keepSelection: boolean) => {
    if (!comparison) return;
    setBaseline(comparison);
    if (keepSelection) {
      const latest = new Map([...comparison.items, ...comparison.selected].map(option => [option.id, option]));
      setEdited(selected.map(option => latest.get(option.id) ?? option));
    } else {
      setEdited(null);
    }
    setComparison(null);
    setOverLimit(false);
    assignment.clearIssue();
  };

  const selectedIds = new Set(selected.map(option => option.id));
  const changed = current?.selected.length !== selectedIds.size ||
    current?.selected.some(option => !selectedIds.has(option.id));
  const canSave = hasStore && !saveBlocked && !unavailable && !conflict && (unconfirmed || (!query.isError && !overLimit && changed));
  const close = () => { if (!pending) onClose(); };

  return (
    <BaseModal
      open
      title={t("product:category_assignment.action")}
      onClose={close}
      disableEscapeKeyDown={pending}
      showCloseButton={!pending}
      actions={<>
        <Button disabled={pending} onClick={close}>{t("core:cancel")}</Button>
        {hasStore && !unavailable && <Button variant="contained" disabled={!canSave} loading={pending} onClick={() => void submit()}>
          {t(unconfirmed ? "product:category_assignment.retry_save" : "core:save")}
        </Button>}
      </>}
    >
      <Stack spacing={2} aria-busy={busy}>
        {unavailable ? (
          <Alert severity="warning">{t("product:category_assignment.unavailable")}</Alert>
        ) : (
          <>
            <QueryErrorAlert isError={query.isError} isFetching={query.isFetching} onRetry={query.refetch} />
            {query.isFetching && !loading && <LinearProgress aria-label={t("product:category_assignment.loading")} />}
            <Skeleton loading={loading} fallback={<Placeholder height={56} />}>
              {current && !hasStore && (
                <Alert severity="info">
                  <Stack spacing={1} sx={{ alignItems: "flex-start" }}>
                    <Typography>{t("product:category_assignment.store_missing")}</Typography>
                    <Button component={Link} to={`${BUSINESS_ROUTE}/${scope.businessId}?section=ecommerce`}>
                      {t("product:category_assignment.configure_store")}
                    </Button>
                  </Stack>
                </Alert>
              )}
              {hasStore && (
                <SelectMultipleInput
                  label={t("product:category_assignment.categories")}
                  options={[...options.values()].map(selectorOption)}
                  selectedOptions={selected.map(selectorOption)}
                  value={selected.map(option => option.id)}
                  onChange={changeSelection}
                  onSearchChange={value => setTerm(value.trim().slice(0, 120))}
                  onLoadMore={() => { void query.fetchNextPage({ cancelRefetch: false }); }}
                  hasMore={query.hasNextPage}
                  loadingOptions={query.isFetching || term !== search}
                  searchWhileLoading
                  disabled={pending || conflict || unconfirmed || !assignment.canRead || query.isError}
                  error={overLimit}
                  helperText={overLimit ? t("product:category_assignment.limit", { count: maxProductCategories }) : undefined}
                />
              )}
              {hasStore && !busy && !query.isError && options.size === 0 && selected.length === 0 && !search &&
                <Typography color="text.secondary">{t("product:category_assignment.no_categories")}</Typography>}
            </Skeleton>
            {unconfirmed && <Alert severity="warning">{t("product:category_assignment.unconfirmed")}</Alert>}
            {issue === "rejected" && <Alert severity="error">{t("product:category_assignment.rejected")}</Alert>}
            {conflict && !comparison && <Alert severity="warning" action={
              <Button color="inherit" disabled={busy} onClick={() => void review()}>
                {t("product:category_assignment.review")}
              </Button>
            }>{t("product:category_assignment.conflict")}</Alert>}
            {comparison && <Comparison>
              <Box>
                <Typography component="h3" variant="subtitle2">{t("product:category_assignment.stored_selection")}</Typography>
                <Typography>{comparison.selected.map(option => selectorOption(option).label).join(", ") ||
                  t("product:category_assignment.none")}</Typography>
              </Box>
              <Box>
                <Typography component="h3" variant="subtitle2">{t("product:category_assignment.your_selection")}</Typography>
                <Typography>{selected.map(option => selectorOption(option).label).join(", ") ||
                  t("product:category_assignment.none")}</Typography>
              </Box>
              <Stack direction={{ xs: "column", sm: "row" }} spacing={1} useFlexGap>
                <Button variant="outlined" disabled={busy} onClick={() => applyReview(false)}>
                  {t("product:category_assignment.use_saved")}
                </Button>
                <Button variant="outlined" disabled={busy || !comparison.storeId} onClick={() => applyReview(true)}>
                  {t("product:category_assignment.keep_selection")}
                </Button>
              </Stack>
            </Comparison>}
          </>
        )}
      </Stack>
    </BaseModal>
  );
}
