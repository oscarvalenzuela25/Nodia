import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, Button, Stack, Typography } from "@mui/material";
import { useEffect, useId, useState } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import BaseModal from "../../../../../../components/BaseModal";
import InputSearch from "../../../../../../components/inputs/InputSearch";
import { EcommerceField } from "./EcommerceField";
import { OrderActions } from "./ListingOptionFields";
import { StoreReadFeedback } from "./StoreReadFeedback";
import { StoreWriteFeedback } from "./StoreWriteFeedback";
import { collectionFormData, mergeCollectionDraft } from "./collectionDraft";
import { applyEcommerceErrors, focusEcommerceError } from "./formErrors";
import { useEcommerceWrite } from "./hooks/useEcommerceWrite";
import { saveCollectionCommand } from "./infrastructure/organizationServices";
import { isEcommerceAccessError } from "./infrastructure/services";
import { useEcommerceListings } from "./infrastructure/useListingServices";
import { useCollection } from "./infrastructure/useOrganizationServices";
import { maxCatalogSearch } from "./listingSchemas";
import { collectionForm, maxCollectionMembers } from "./organizationSchemas";
import type { CollectionDetail, CollectionForm } from "./organizationSchemas";
import { CardActions, CategoryCard, FieldGrid } from "./styles";
import type { StoreScope } from "./types";

type Props = {
  scope: StoreScope;
  disabled: boolean;
  onClose: () => void;
  onSaved: (item: CollectionDetail) => void;
};

export function CollectionEditor({ id, ...props }: Props & { id?: string }) {
  return id ? <ExistingCollectionEditor {...props} id={id} /> : <CollectionDraftEditor {...props} />;
}

function ExistingCollectionEditor({ id, ...props }: Props & { id: string }) {
  const { t } = useTranslation("business");
  const query = useCollection(props.scope, id);
  const current = query.data;
  if (current && !isEcommerceAccessError(query.error)) {
    return <CollectionDraftEditor {...props} current={current} refreshing={query.isFetching}
      readError={query.error} onReview={async () => {
        const result = await query.refetch();
        return !result.isError ? result.data : undefined;
      }} />;
  }
  return (
    <BaseModal open title={t("business:ecommerce.collection_edit")} onClose={props.onClose}>
      <StoreReadFeedback error={query.error} loading={query.isLoading} fetching={query.isFetching} retry={query.refetch} />
    </BaseModal>
  );
}

function CollectionDraftEditor({
  scope, disabled, current, refreshing, readError, onReview, onClose, onSaved,
}: Props & {
  current?: CollectionDetail;
  refreshing?: boolean;
  readError?: unknown;
  onReview?: () => Promise<CollectionDetail | undefined>;
}) {
  const { t } = useTranslation(["business", "core"]);
  const formId = useId();
  const [baseline, setBaseline] = useState(current);
  const [comparison, setComparison] = useState<CollectionDetail>();
  const [reviewing, setReviewing] = useState(false);
  const [reviewFailed, setReviewFailed] = useState(false);
  const [picking, setPicking] = useState(false);
  const write = useEcommerceWrite<CollectionDetail>(scope, "business:ecommerce.collection_saved");
  const form = useForm<CollectionForm>({
    resolver: zodResolver(collectionForm), mode: "onTouched", defaultValues: collectionFormData(current),
  });
  const members = useFieldArray({ control: form.control, name: "members" });
  const conflict = write.error.code === "VERSION_CONFLICT" || Boolean(current && current.version !== baseline?.version);
  const busy = write.pending || refreshing || reviewing;
  const blocked = disabled || busy || write.disabled || Boolean(readError) || current?.state === "archived";
  const editDisabled = blocked || write.uncertain || Boolean(comparison);

  useEffect(() => {
    applyEcommerceErrors(form, write.error.fields, formId);
  }, [form, write.error.fields, formId]);

  const review = async () => {
    if (!onReview) return;
    setReviewing(true);
    try {
      const result = await onReview();
      setComparison(result);
      setReviewFailed(!result);
    } finally {
      setReviewing(false);
    }
  };
  const accept = (keepEdits: boolean) => {
    if (!comparison) return;
    form.reset(keepEdits && baseline
      ? mergeCollectionDraft(baseline, form.getValues(), comparison)
      : collectionFormData(comparison));
    setBaseline(comparison);
    setComparison(undefined);
    write.clearError();
  };
  const save = async (values?: CollectionForm) => {
    if (blocked || (conflict && !write.uncertain)) return;
    const result = write.uncertain ? await write.retry()
      : values ? await write.save(saveCollectionCommand(scope, values, baseline)) : undefined;
    if (result) onSaved(result);
  };
  const submit = () => {
    if (write.uncertain) void save();
    else void form.handleSubmit(save, () => focusEcommerceError(formId))();
  };
  const close = () => { if (!busy) onClose(); };
  const selected = new Set(members.fields.map(member => member.listingId));
  return (
    <BaseModal open title={t(current ? "business:ecommerce.collection_edit" : "business:ecommerce.collection_create")}
      size="lg" onClose={close} showCloseButton={!busy} disableEscapeKeyDown={busy}
      actions={<CardActions>
        <Button variant="outlined" onClick={close} disabled={busy}>{t("core:cancel")}</Button>
        <Button variant="contained" type="submit" form={formId} loading={write.pending}
          disabled={blocked || Boolean(comparison) || (conflict && !write.uncertain)}>
          {t(write.uncertain ? "business:ecommerce.recover_save" : "core:save")}
        </Button>
      </CardActions>}>
      <Stack component="form" id={formId} noValidate spacing={2} onSubmit={event => { event.preventDefault(); submit(); }}>
        <StoreWriteFeedback message={write.message} uncertain={write.uncertain} />
        {(readError || reviewFailed) && <Alert severity="error" action={onReview &&
          <Button type="button" variant="outlined" disabled={busy}
            onClick={() => { void review(); }}>{t("business:ecommerce.review_current")}</Button>}>
          {t("business:ecommerce.current_unavailable")}
        </Alert>}
        {conflict && !comparison && !readError && !write.uncertain &&
          <Alert severity="warning" action={<Button type="button" variant="outlined" disabled={busy}
            onClick={() => { void review(); }}>{t("business:ecommerce.review_current")}</Button>}>
            {t("business:ecommerce.collection_conflict")}
          </Alert>}
        {comparison && <Alert severity="warning">
          <Typography sx={{ overflowWrap: "anywhere" }}>{t("business:ecommerce.collection_compare", {
            title: comparison.title, version: comparison.version, count: comparison.members.length,
          })}</Typography>
          {comparison.members.length > 0 && <Stack component="ol" sx={{ pl: 3 }}>
            {comparison.members.map(member => <li key={member.listingId}>{member.title}</li>)}
          </Stack>}
          <CardActions sx={{ mt: 1 }}>
            <Button type="button" variant="outlined" onClick={() => accept(false)}>{t("business:ecommerce.use_current")}</Button>
            <Button type="button" variant="contained" onClick={() => accept(true)}>{t("business:ecommerce.keep_my_changes")}</Button>
          </CardActions>
        </Alert>}
        <FieldGrid>
          <EcommerceField control={form.control} name="title" label={t("business:ecommerce.collection_title")}
            disabled={editDisabled} required autoFocus />
          <EcommerceField control={form.control} name="slug" label={t("business:ecommerce.collection_slug")}
            helperText={t("business:ecommerce.slug_example")} disabled={editDisabled} required />
        </FieldGrid>
        <EcommerceField control={form.control} name="description" label={t("business:ecommerce.collection_description")}
          multiline minRows={2} disabled={editDisabled} />
        <Typography component="h3" variant="subtitle1">{t("business:ecommerce.collection_members")}</Typography>
        {members.fields.length === 0 && <Alert severity="info">{t("business:ecommerce.collection_no_members")}</Alert>}
        {members.fields.map((member, index) => (
          <CategoryCard key={member.id} variant="outlined">
            <Stack spacing={0.75} sx={{ alignItems: "flex-start" }}>
              <Typography>{member.title}</Typography>
              {member.eligible === false && <Typography variant="body2" color="text.secondary">
                {t("business:ecommerce.collection_member_excluded")}
              </Typography>}
            </Stack>
            <OrderActions label={member.title} disabled={editDisabled} canMoveUp={index > 0}
              canMoveDown={index < members.fields.length - 1} up={() => members.move(index, index - 1)}
              down={() => members.move(index, index + 1)} remove={() => members.remove(index)} />
          </CategoryCard>
        ))}
        <CardActions><Button type="button" variant="outlined" onClick={() => setPicking(true)}
          disabled={editDisabled || members.fields.length >= maxCollectionMembers}>
          {t("business:ecommerce.collection_pick_members")}
        </Button></CardActions>
      </Stack>
      {picking && <CollectionMemberPicker scope={scope} selected={selected}
        disabled={editDisabled || members.fields.length >= maxCollectionMembers} onClose={() => setPicking(false)}
        onAdd={member => {
          if (!form.getValues("members").some(currentMember => currentMember.listingId === member.listingId)) {
            members.append(member, { shouldFocus: false });
          }
        }} />}
    </BaseModal>
  );
}

function CollectionMemberPicker({ scope, selected, disabled, onClose, onAdd }: {
  scope: StoreScope;
  selected: ReadonlySet<string>;
  disabled: boolean;
  onClose: () => void;
  onAdd: (member: CollectionForm["members"][number]) => void;
}) {
  const { t } = useTranslation(["business", "core"]);
  const [search, setSearch] = useState("");
  const [cursors, setCursors] = useState<string[]>([]);
  const query = useEcommerceListings(scope, { status: "draft", q: search.trim(), cursor: cursors.at(-1) });
  const denied = isEcommerceAccessError(query.error);
  const data = denied ? undefined : query.data;
  const busy = query.isFetching || denied;
  const label = t("business:ecommerce.collection_add_member");
  return (
    <BaseModal open title={t("business:ecommerce.collection_pick_members")} onClose={onClose}
      actions={<Button variant="outlined" onClick={onClose}>{t("core:close")}</Button>}>
      <Stack spacing={2}>
        <InputSearch value={search} disabled={busy} fullWidth
          ariaLabel={t("business:ecommerce.search_listings")} placeholder={t("business:ecommerce.search_listings")}
          onChange={value => { setSearch(Array.from(value).slice(0, maxCatalogSearch).join("")); setCursors([]); }} />
        <StoreReadFeedback error={query.error} loading={query.isLoading} fetching={query.isFetching} retry={query.refetch} />
        {data?.items.length === 0 && <Alert severity="info">{t("business:ecommerce.no_matching_listings")}</Alert>}
        {data?.items.map(item => (
          <CategoryCard key={item.id} variant="outlined">
            <Stack spacing={0.5}>
              <Typography sx={{ fontWeight: 600 }}>{item.title}</Typography>
              <Typography variant="body2" color="text.secondary">{item.slug}</Typography>
            </Stack>
            <Button type="button" variant="outlined" disabled={busy || disabled || selected.has(item.id)}
              aria-label={t("business:ecommerce.named_action", { action: label, name: item.title })}
              onClick={() => onAdd({ listingId: item.id, title: item.title, eligible: null })}>
              {selected.has(item.id) ? t("business:ecommerce.collection_member_added") : label}
            </Button>
          </CategoryCard>
        ))}
        {data && (cursors.length > 0 || data.nextCursor) && <CardActions sx={{ justifyContent: "flex-end" }}>
          <Button variant="outlined" disabled={busy || cursors.length === 0}
            onClick={() => setCursors(previous => previous.slice(0, -1))}>{t("business:ecommerce.previous")}</Button>
          <Button variant="outlined" disabled={busy || !data.nextCursor} onClick={() => {
            const next = data.nextCursor;
            if (next) setCursors(previous => [...previous, next]);
          }}>{t("business:ecommerce.next")}</Button>
        </CardActions>}
      </Stack>
    </BaseModal>
  );
}
