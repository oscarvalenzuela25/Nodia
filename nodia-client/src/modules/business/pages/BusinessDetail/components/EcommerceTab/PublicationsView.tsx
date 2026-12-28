import AddOutlined from "@mui/icons-material/AddOutlined";
import {
  Alert, Box, Button, Chip, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  Typography, useMediaQuery,
} from "@mui/material";
import type { Theme } from "@mui/material";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import Filter from "../../../../../../components/Filter";
import FilterChips from "../../../../../../components/Filter/components/FilterChips";
import BaseModal from "../../../../../../components/BaseModal";
import InputSearch from "../../../../../../components/inputs/InputSearch";
import SelectSingleInput from "../../../../../../components/inputs/SelectSingleInput";
import { TableToolbar } from "../../../../../../components/TableToolbar";
import MobileRecordCard from "../../../../../../components/MobileRecordCard";
import { CatalogReasons } from "./CatalogReasons";
import { storefrontHref } from "./contentSchemas";
import type { ListingDetail, ListingStatus, ListingSummary } from "./listingSchemas";
import { listingStatus, maxCatalogSearch } from "./listingSchemas";
import { StoreReadFeedback } from "./StoreReadFeedback";
import { useStoreDetail } from "./infrastructure/useAdminServices";
import { useEcommerceListings } from "./infrastructure/useListingServices";
import type { ListingScope } from "./infrastructure/editorialServices";
import { isEcommerceAccessError } from "./infrastructure/services";
import { ecommerceKeys } from "./infrastructure/useServices";
import { CardActions, TableResults } from "./styles";
import type { StoreScope } from "./types";

type ListingTarget = { kind: "new" } | { kind: "existing"; id: string };
type EditorialTarget = { kind: "editorial"; id: string };

export function PublicationsView({ scope, busy }: { scope: StoreScope; busy: boolean }) {
  const { t } = useTranslation("business");
  const store = useStoreDetail(scope);
  const denied = isEcommerceAccessError(store.error);
  const capabilities = store.data?.capabilities ?? [];
  const canEdit = capabilities.includes("catalog:write");
  const canPublish = capabilities.includes("catalog:publish");
  const canRead = !denied && capabilities.includes("store:read") && (canEdit || canPublish);
  return (
    <Stack spacing={2} aria-busy={store.isFetching}>
      <StoreReadFeedback error={store.error} loading={store.isLoading} fetching={store.isFetching} retry={store.refetch} />
      {store.data && !denied && !canRead && <Alert severity="error">{t("business:ecommerce.catalog_access_required")}</Alert>}
      {canRead && <ListingWorkspace scope={scope} busy={busy || store.isFetching || store.isError}
        writable={canEdit && store.data?.state !== "retired"} publishWritable={canPublish}
        publicUrl={store.data ? storefrontHref(store.data) : undefined} />}
    </Stack>
  );
}

function ListingWorkspace({ scope, busy, writable, publishWritable, publicUrl }: {
  scope: StoreScope;
  busy: boolean;
  writable: boolean;
  publishWritable: boolean;
  publicUrl?: string;
}) {
  const { t } = useTranslation("business");
  const client = useQueryClient();
  const mobile = useMediaQuery((theme: Theme) => theme.breakpoints.down("sm"));
  const add = useRef<HTMLButtonElement>(null);
  const origin = useRef<HTMLElement | null>(null);
  const [status, setStatus] = useState<ListingStatus>("draft");
  const [draftStatus, setDraftStatus] = useState<ListingStatus>("draft");
  const [search, setSearch] = useState("");
  const [cursors, setCursors] = useState<string[]>([]);
  const [target, setTarget] = useState<ListingTarget | EditorialTarget>();
  const listings = useEcommerceListings(scope, { status, q: search.trim(), cursor: cursors.at(-1) });
  const denied = isEcommerceAccessError(listings.error);
  const items = denied ? undefined : listings.data?.items;
  const disabled = busy || listings.isFetching || denied;
  const applyStatus = (next: ListingStatus) => {
    setStatus(next);
    setCursors([]);
  };

  const open = (next: ListingTarget | EditorialTarget) => {
    origin.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setTarget(next);
  };
  const close = () => {
    setTarget(undefined);
    requestAnimationFrame(() => {
      if (origin.current?.isConnected) origin.current.focus();
      else add.current?.focus();
    });
  };
  const save = (listing: ListingDetail) => {
    client.setQueryData<ListingDetail>(ecommerceKeys.listing(scope, listing.id), previous =>
      previous && BigInt(previous.version) > BigInt(listing.version) ? previous : listing);
    void client.invalidateQueries({ queryKey: ecommerceKeys.listings(scope) });
    void client.invalidateQueries({ queryKey: ecommerceKeys.skuCandidates(scope) });
    close();
  };
  const statusLabel = (value: ListingStatus) => t(`business:ecommerce.listing_status.${value}`);
  const actionLabel = (item: ListingSummary) => t(item.state === "draft" && writable
    ? "business:ecommerce.edit_listing" : "business:ecommerce.read_listing");
  const openListing = (item: ListingSummary) => open({ kind: "existing", id: item.id });
  const openEditorial = (item: ListingSummary) => open({ kind: "editorial", id: item.id });
  const editorialLabel = t("business:ecommerce.editorial_open");

  return (
    <Stack spacing={2} aria-busy={listings.isFetching}>
      <TableToolbar
        title={<Typography variant="h6" component="h3">{t("business:ecommerce.web_listings")}</Typography>}
        filter={<Filter disabled={disabled} activeCount={1}
          onOpen={() => setDraftStatus(status)} onFilter={() => applyStatus(draftStatus)} onClear={() => applyStatus("draft")}>
          <SelectSingleInput label={t("business:ecommerce.listing_state")} searchable={false} clearable={false}
            value={draftStatus} disabled={disabled}
            options={listingStatus.options.map(value => ({ value, label: statusLabel(value) }))}
            onChange={value => {
              const parsed = listingStatus.safeParse(value);
              if (parsed.success) setDraftStatus(parsed.data);
            }} />
        </Filter>}
        selectedFilters={<Box>
          <FilterChips label={t("business:filter_chips_status", { value: statusLabel(status) })}
            onAction={status === "archived" ? () => applyStatus("draft") : undefined} disabled={disabled} />
        </Box>}
        search={<InputSearch value={search} fullWidth disabled={disabled}
          ariaLabel={t("business:ecommerce.search_listings")} placeholder={t("business:ecommerce.search_listings")}
          onChange={value => { setSearch(Array.from(value).slice(0, maxCatalogSearch).join("")); setCursors([]); }} />}
        actions={writable && <Button ref={add} variant="contained" startIcon={<AddOutlined />}
          disabled={disabled} onClick={() => open({ kind: "new" })}>
          {t("business:ecommerce.create_listing")}
        </Button>}
      />

      <StoreReadFeedback error={listings.error} loading={listings.isLoading}
        fetching={listings.isFetching} retry={listings.refetch} />
      {items?.length === 0 && <Alert severity="info">
        {t(search.trim() || status === "archived" ? "business:ecommerce.no_matching_listings" : "business:ecommerce.no_listings")}
      </Alert>}
      <TableResults>
        {Boolean(items?.length) && (mobile ? items?.map(item => (
          <MobileRecordCard key={item.id} title={item.title} status={<Chip size="small" label={statusLabel(item.state)} />}
            fields={[
              { key: "slug", label: t("business:ecommerce.listing_slug"), value: item.slug, fullWidth: true },
              { key: "variants", label: t("business:ecommerce.listing_variants"), value: item.variantCount },
              ...(item.reasonCodes.length ? [{
                key: "eligibility", label: t("business:ecommerce.catalog_eligibility"), fullWidth: true,
                value: <CatalogReasons codes={item.reasonCodes} />,
              }] : []),
            ]}
            primaryAction={{ key: "read", label: actionLabel(item), onClick: () => openListing(item) }}
            actions={[{ key: "editorial", label: editorialLabel, onClick: () => openEditorial(item) }]}
            disabled={disabled} />
        )) : (
          <TableContainer>
            <Table size="small" aria-label={t("business:ecommerce.web_listings")}>
              <TableHead><TableRow>
                <TableCell>{t("business:ecommerce.listing_title")}</TableCell>
                <TableCell>{t("business:ecommerce.listing_state")}</TableCell>
                <TableCell align="right">{t("business:ecommerce.listing_variants")}</TableCell>
                <TableCell>{t("business:ecommerce.catalog_eligibility")}</TableCell>
                <TableCell align="right">{t("business:market_lists.actions")}</TableCell>
              </TableRow></TableHead>
              <TableBody>
                {items?.map(item => (
                  <TableRow key={item.id}>
                    <TableCell component="th" scope="row" sx={{ overflowWrap: "anywhere" }}>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>{item.title}</Typography>
                      <Typography variant="body2" color="text.secondary">{item.slug}</Typography>
                    </TableCell>
                    <TableCell><Chip size="small" label={statusLabel(item.state)} /></TableCell>
                    <TableCell align="right">{item.variantCount}</TableCell>
                    <TableCell><CatalogReasons codes={item.reasonCodes} /></TableCell>
                    <TableCell align="right">
                      <Stack direction="row" useFlexGap spacing={0.75} sx={{ flexWrap: "wrap", justifyContent: "flex-end" }}>
                        <Button variant="outlined" disabled={disabled} onClick={() => openListing(item)}
                          aria-label={t("business:ecommerce.named_action", { action: actionLabel(item), name: item.title })}>
                          {actionLabel(item)}
                        </Button>
                        <Button variant="outlined" disabled={disabled} onClick={() => openEditorial(item)}
                          aria-label={t("business:ecommerce.named_action", { action: editorialLabel, name: item.title })}>
                          {editorialLabel}
                        </Button>
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        ))}
        {!denied && (cursors.length > 0 || listings.data?.nextCursor) && (
          <CardActions sx={{ justifyContent: "flex-end" }}>
            <Button variant="outlined" disabled={disabled || !cursors.length}
              onClick={() => setCursors(previous => previous.slice(0, -1))}>{t("business:ecommerce.previous")}</Button>
            <Button variant="outlined" disabled={disabled || !listings.data?.nextCursor} onClick={() => {
              const next = listings.data?.nextCursor;
              if (next) setCursors(previous => [...previous, next]);
            }}>{t("business:ecommerce.next")}</Button>
          </CardActions>
        )}
      </TableResults>
      {!denied && target && (target.kind === "editorial"
        ? <EditorialDialogEntry scope={{ ...scope, listingId: target.id }} busy={busy} mediaWritable={writable}
          publishWritable={publishWritable} publicUrl={publicUrl} onClose={close} />
        : <ListingDialogEntry scope={scope} target={target} busy={busy} writable={writable}
          onClose={close} onSaved={save} />)}
    </Stack>
  );
}

function EditorialDialogEntry({ scope, busy, mediaWritable, publishWritable, publicUrl, onClose }: {
  scope: ListingScope;
  busy: boolean;
  mediaWritable: boolean;
  publishWritable: boolean;
  publicUrl?: string;
  onClose: () => void;
}) {
  const { t } = useTranslation("business");
  const entry = useQuery({
    queryKey: ["business-ecommerce-view-code", "listing-editorial"],
    queryFn: async ({ signal }) => {
      const { ListingEditorialEntry } = await import("./ListingEditorial");
      signal.throwIfAborted();
      return ListingEditorialEntry;
    },
    retry: false,
    staleTime: Infinity,
    gcTime: Infinity,
    networkMode: "always",
  });
  const Editorial = entry.data;
  return Editorial ? <Editorial scope={scope} busy={busy} mediaWritable={mediaWritable}
    publishWritable={publishWritable} publicUrl={publicUrl} onClose={onClose} /> : (
    <BaseModal open title={t("business:ecommerce.editorial_open")} onClose={onClose}>
      <StoreReadFeedback error={entry.error} loading={entry.isLoading} fetching={entry.isFetching} retry={entry.refetch} />
    </BaseModal>
  );
}

function ListingDialogEntry({ scope, target, busy, writable, onClose, onSaved }: {
  scope: StoreScope;
  target: ListingTarget;
  busy: boolean;
  writable: boolean;
  onClose: () => void;
  onSaved: (listing: ListingDetail) => void;
}) {
  const { t } = useTranslation("business");
  const entry = useQuery({
    queryKey: ["business-ecommerce-view-code", "listing-editor"],
    queryFn: async ({ signal }) => {
      const { ListingEditorEntry } = await import("./ListingEditor");
      signal.throwIfAborted();
      return ListingEditorEntry;
    },
    retry: false,
    staleTime: Infinity,
    gcTime: Infinity,
    networkMode: "always",
  });
  const Editor = entry.data;
  return Editor ? <Editor scope={scope} listingId={target.kind === "existing" ? target.id : undefined}
    disabled={busy} writable={writable} onClose={onClose} onSaved={onSaved} /> : (
    <BaseModal open title={t("business:ecommerce.web_listing")} onClose={onClose}>
      <StoreReadFeedback error={entry.error} loading={entry.isLoading} fetching={entry.isFetching} retry={entry.refetch} />
    </BaseModal>
  );
}
