import AddOutlined from "@mui/icons-material/AddOutlined";
import {
  Alert, Button, Chip, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography, useMediaQuery,
} from "@mui/material";
import type { Theme } from "@mui/material";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import BaseModal from "../../../../../../components/BaseModal";
import MobileRecordCard from "../../../../../../components/MobileRecordCard";
import InputSearch from "../../../../../../components/inputs/InputSearch";
import { StoreActionDialog } from "./StoreActionDialog";
import { StoreReadFeedback, StoreLoading } from "./StoreReadFeedback";
import { maxCatalogSearch } from "./listingSchemas";
import { changeCollectionPublicationCommand } from "./infrastructure/organizationServices";
import { isEcommerceAccessError } from "./infrastructure/services";
import { useCollection, useCollections } from "./infrastructure/useOrganizationServices";
import { ecommerceKeys } from "./infrastructure/useServices";
import type { CollectionAction, CollectionDetail, CollectionSummary } from "./organizationSchemas";
import type { OrganizationPanelProps } from "./OrganizationView";
import { CardActions, TableResults } from "./styles";

type Target = { kind: "create" } | { kind: "edit" | "preview"; id: string };

export function CollectionsPanel({ scope, busy, writable, publishWritable }: OrganizationPanelProps) {
  const { t } = useTranslation(["business", "core"]);
  const client = useQueryClient();
  const mobile = useMediaQuery((theme: Theme) => theme.breakpoints.down("sm"));
  const [search, setSearch] = useState("");
  const [cursors, setCursors] = useState<string[]>([]);
  const [target, setTarget] = useState<Target>();
  const listing = useCollections(scope, search.trim(), cursors.at(-1));
  const denied = isEcommerceAccessError(listing.error);
  const items = denied ? undefined : listing.data?.items;
  const disabled = busy || listing.isFetching || denied;
  const stateLabel = (item: CollectionSummary) => t("business:ecommerce.collection_state." + item.state);
  const edit = t("business:ecommerce.collection_edit");
  const preview = t("business:ecommerce.collection_preview");
  const close = () => setTarget(undefined);
  const saved = (item: CollectionDetail) => {
    void client.invalidateQueries({ queryKey: ecommerceKeys.collectionList(scope) });
    client.setQueryData<CollectionDetail>([...ecommerceKeys.collection(scope, item.id), "draft"], previous =>
      previous && BigInt(previous.version) > BigInt(item.version) ? previous : item);
    void client.invalidateQueries({ queryKey: [...ecommerceKeys.collection(scope, item.id), "preview"] });
    if (target?.kind === "create") setCursors([]);
    close();
  };
  const openEdit = (item: CollectionSummary) => setTarget({ kind: "edit", id: item.id });
  const openPreview = (item: CollectionSummary) => setTarget({ kind: "preview", id: item.id });

  return (
    <Stack spacing={2} aria-busy={listing.isFetching}>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}
        sx={{ alignItems: { sm: "center" }, justifyContent: "space-between" }}>
        <Typography variant="h6" component="h3">{t("business:ecommerce.collections")}</Typography>
        {writable && <Button variant="contained" startIcon={<AddOutlined />} disabled={disabled}
          onClick={() => setTarget({ kind: "create" })}>{t("business:ecommerce.collection_create")}</Button>}
      </Stack>
      <InputSearch value={search} fullWidth disabled={disabled} ariaLabel={t("business:ecommerce.collection_search")}
        placeholder={t("business:ecommerce.collection_search")}
        onChange={value => { setSearch(Array.from(value).slice(0, maxCatalogSearch).join("")); setCursors([]); }} />
      <StoreReadFeedback error={listing.error} loading={listing.isLoading} fetching={listing.isFetching} retry={listing.refetch} />
      {items?.length === 0 && <Alert severity="info">{t(search.trim()
        ? "business:ecommerce.collection_no_matches" : "business:ecommerce.collection_no_items")}</Alert>}
      <TableResults>
        {Boolean(items?.length) && (mobile ? items?.map(item => (
          <MobileRecordCard key={item.id} title={item.title} status={<Chip size="small" label={stateLabel(item)} />}
            fields={[
              { key: "slug", label: t("business:ecommerce.collection_slug"), value: item.slug, fullWidth: true },
            ]}
            primaryAction={{ key: "preview", label: preview, onClick: () => openPreview(item) }}
            actions={writable && item.state !== "archived"
              ? [{ key: "edit", label: edit, onClick: () => openEdit(item) }] : []} disabled={disabled} />
        )) : (
          <TableContainer>
            <Table size="small" aria-label={t("business:ecommerce.collections")}>
              <TableHead><TableRow>
                <TableCell>{t("business:ecommerce.collection_title")}</TableCell>
                <TableCell>{t("business:ecommerce.listing_state")}</TableCell>
                <TableCell align="right">{t("business:market_lists.actions")}</TableCell>
              </TableRow></TableHead>
              <TableBody>{items?.map(item => (
                <TableRow key={item.id}>
                  <TableCell component="th" scope="row" sx={{ overflowWrap: "anywhere" }}>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>{item.title}</Typography>
                    <Typography variant="body2" color="text.secondary">{item.slug}</Typography>
                  </TableCell>
                  <TableCell><Chip size="small" label={stateLabel(item)} /></TableCell>
                  <TableCell align="right">
                    <CardActions sx={{ justifyContent: "flex-end" }}>
                      <Button variant="outlined" disabled={disabled} onClick={() => openPreview(item)}
                        aria-label={t("business:ecommerce.named_action", { action: preview, name: item.title })}>{preview}</Button>
                      {writable && item.state !== "archived" && <Button variant="outlined" disabled={disabled}
                        onClick={() => openEdit(item)}
                        aria-label={t("business:ecommerce.named_action", { action: edit, name: item.title })}>{edit}</Button>}
                    </CardActions>
                  </TableCell>
                </TableRow>
              ))}</TableBody>
            </Table>
          </TableContainer>
        ))}
        {!denied && (cursors.length > 0 || listing.data?.nextCursor) && (
          <CardActions sx={{ justifyContent: "flex-end" }}>
            <Button variant="outlined" disabled={disabled || cursors.length === 0}
              onClick={() => setCursors(previous => previous.slice(0, -1))}>{t("business:ecommerce.previous")}</Button>
            <Button variant="outlined" disabled={disabled || !listing.data?.nextCursor} onClick={() => {
              const next = listing.data?.nextCursor;
              if (next) setCursors(previous => [...previous, next]);
            }}>{t("business:ecommerce.next")}</Button>
          </CardActions>
        )}
      </TableResults>
      {!denied && target && (target.kind === "preview"
        ? <CollectionPreview scope={scope} id={target.id} busy={busy} publishWritable={publishWritable}
          onClose={close} onSaved={saved} />
        : <CollectionEditorEntry scope={scope} id={target.kind === "edit" ? target.id : undefined}
          disabled={busy || !writable} onClose={close} onSaved={saved} />)}
    </Stack>
  );
}

function CollectionEditorEntry(props: {
  scope: OrganizationPanelProps["scope"];
  disabled: boolean;
  id?: string;
  onClose: () => void;
  onSaved: (item: CollectionDetail) => void;
}) {
  const { t } = useTranslation("business");
  const entry = useQuery({
    queryKey: ["business-ecommerce-view-code", "collection-editor"],
    queryFn: async ({ signal }) => {
      const { CollectionEditor } = await import("./CollectionEditor");
      signal.throwIfAborted();
      return CollectionEditor;
    },
    staleTime: Infinity, gcTime: Infinity, retry: false, networkMode: "always",
  });
  const Editor = entry.data;
  return Editor ? <Editor {...props} /> : (
    <BaseModal open title={t(props.id ? "business:ecommerce.collection_edit" : "business:ecommerce.collection_create")}
      onClose={props.onClose}>
      {entry.error ? <StoreReadFeedback error={entry.error} loading={false} fetching={entry.isFetching} retry={entry.refetch} />
        : <StoreLoading />}
    </BaseModal>
  );
}

function CollectionPreview({ scope, id, busy, publishWritable, onClose, onSaved }: Pick<OrganizationPanelProps,
  "scope" | "busy" | "publishWritable"> & {
  id: string;
  onClose: () => void;
  onSaved: (item: CollectionDetail) => void;
}) {
  const { t } = useTranslation(["business", "core"]);
  const query = useCollection(scope, id, true);
  const item = isEcommerceAccessError(query.error) ? undefined : query.data;
  const [confirmation, setConfirmation] = useState<{ action: CollectionAction; item: CollectionDetail }>();
  const disabled = busy || query.isFetching || query.isError;
  const actions: CollectionAction[] = item?.publication ? ["publish", "withdraw", "archive"] : ["publish", "archive"];
  const actionText = (action: CollectionAction) => t("business:ecommerce.collection_action." + action);
  return (
    <BaseModal open title={t("business:ecommerce.collection_preview")} subtitle={item?.title} onClose={onClose}
      actions={<CardActions>
        <Button variant="outlined" onClick={onClose}>{t("core:close")}</Button>
        {publishWritable && item && item.state !== "archived" && actions.map(action => (
          <Button key={action} variant={action === "publish" ? "contained" : "outlined"}
            disabled={disabled || (action === "publish" && !item.members.some(member => member.eligible))}
            onClick={() => setConfirmation({ action, item })}>{actionText(action)}</Button>
        ))}
      </CardActions>}>
      <StoreReadFeedback error={query.error} loading={query.isLoading} fetching={query.isFetching} retry={query.refetch} />
      {item && <>
        <Typography variant="body2">{t("business:ecommerce.collection_preview_revision", { version: item.version })}</Typography>
        {item.description && <Typography sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{item.description}</Typography>}
        {item.members.length === 0 && <Alert severity="info">{t("business:ecommerce.collection_no_members")}</Alert>}
        {item.members.length > 0 && <Stack component="ol" spacing={1} sx={{ mt: 0, pl: 3 }}>
          {item.members.map(member => (
            <li key={member.listingId}>
              <Stack direction={{ xs: "column", sm: "row" }} useFlexGap spacing={1}
                sx={{ alignItems: { sm: "center" }, overflowWrap: "anywhere" }}>
                <Typography variant="body2">{member.title}</Typography>
                {member.eligible
                  ? <Chip size="small" color="success" sx={{ alignSelf: "flex-start" }}
                    label={t("business:ecommerce.collection_member_public")} />
                  : <Typography variant="body2" color="text.secondary">
                    {t("business:ecommerce.collection_member_excluded")}
                  </Typography>}
              </Stack>
            </li>
          ))}
        </Stack>}
        {confirmation && <StoreActionDialog scope={scope} disabled={disabled}
          title={actionText(confirmation.action)} confirmText={actionText(confirmation.action)}
          message={t("business:ecommerce.collection_action_confirmation." + confirmation.action, { title: confirmation.item.title })}
          successMessage={"business:ecommerce.collection_action_done." + confirmation.action}
          command={() => changeCollectionPublicationCommand(scope, confirmation.item, confirmation.action)}
          onSaved={onSaved} onClose={() => setConfirmation(undefined)} onReviewCurrent={() => { void query.refetch(); }} />}
      </>}
    </BaseModal>
  );
}
