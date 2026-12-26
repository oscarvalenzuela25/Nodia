import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, Box, Button, LinearProgress, Tooltip, Typography } from "@mui/material";
import DeleteOutlineOutlinedIcon from "@mui/icons-material/DeleteOutlineOutlined";
import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import BaseModal from "../../../../../../components/BaseModal";
import ConfirmDialog from "../../../../../../components/ConfirmDialog";
import QueryErrorAlert from "../../../../../../components/QueryErrorAlert";
import SelectSingleInput from "../../../../../../components/inputs/SelectSingleInput";
import TextInput from "../../../../../../components/inputs/TextInput";
import { isShoppingListScopeError, maxListItems } from "./infrastructure/services";
import type { ShoppingListDetail, ShoppingListSummary } from "./infrastructure/services";
import { useHasListScope, useShoppingListCatalog, useShoppingListDetail } from "./infrastructure/useServices";
import type { ShoppingListScope } from "./infrastructure/useServices";
import { editorValues, listCommand, listDraftSchema } from "./listDraft";
import type { ListEditorValues } from "./listDraft";
import { ListEditorFields, ListEditorItem, ListEditorItems, ListEditorNotice } from "./listEditorStyles";
import { TouchIconButton } from "./styles";
import { useListEditor } from "./useListEditor";

type EditorProps = {
  scope: ShoppingListScope;
  selected?: ShoppingListSummary;
  onClose: () => void;
};

function focusEditorField(id: string) {
  requestAnimationFrame(() => document.getElementById(id)?.focus());
}

function revealProduct(input: HTMLElement) {
  const item = input.closest("li");
  if (item?.parentElement && item.offsetHeight <= item.parentElement.clientHeight) {
    item.scrollIntoView?.({ block: "nearest" });
  }
}

export default function ListEditor({ scope, selected, onClose }: EditorProps) {
  const { t } = useTranslation(["business", "core"]);
  const detail = useShoppingListDetail(scope, selected?.id);
  const [initial, setInitial] = useState<ShoppingListDetail>();
  const restricted = isShoppingListScopeError(detail.error);
  if (!initial && detail.data && !detail.isError && !detail.isFetching) setInitial(detail.data);
  if (selected && !initial) {
    return <BaseModal open size="md" onClose={onClose} title={t("business:market_lists.edit")}>
      {detail.isFetching && <LinearProgress aria-label={t("business:market_lists.loading")} />}
      <QueryErrorAlert isError={detail.isError} isFetching={detail.isFetching} onRetry={detail.refetch} />
    </BaseModal>;
  }
  return <EditorForm scope={scope} detail={initial} restricted={restricted} readCurrent={async () => {
    const result = await detail.refetch();
    return result.isError ? undefined : result.data;
  }} onClose={onClose} />;
}

function EditorForm({ scope, detail, readCurrent, onClose, restricted }: Omit<EditorProps, "selected"> & {
  detail?: ShoppingListDetail;
  restricted: boolean;
  readCurrent: () => Promise<ShoppingListDetail | undefined>;
}) {
  const { t } = useTranslation(["business", "core"]);
  const active = useHasListScope(scope);
  const editorId = useId();
  const nameId = `${editorId}-name`;
  const productId = `${editorId}-product`;
  const reviewId = `${editorId}-review`;
  const quantityId = (id: string) => `${editorId}-qty-${id}`;
  const reviewButton = useRef<HTMLButtonElement>(null);
  const receiptButton = useRef<HTMLButtonElement>(null);
  const [step, setStep] = useState(detail ? "items" : "name");
  const [baseline, setBaseline] = useState(detail);
  const [removeProductId, setRemoveProductId] = useState<string>();
  const [confirmReset, setConfirmReset] = useState<ShoppingListDetail>();
  const [confirmClose, setConfirmClose] = useState(false);
  const [checkingCurrent, setCheckingCurrent] = useState(false);
  const [currentReadError, setCurrentReadError] = useState(false);
  const { control, handleSubmit, reset, trigger } = useForm<ListEditorValues>({
    resolver: zodResolver(listDraftSchema),
    defaultValues: editorValues(detail),
  });
  const { fields, append, remove } = useFieldArray({ control, name: "items" });
  const write = useListEditor(scope, onClose);
  const catalog = useShoppingListCatalog(scope, step === "items" && !write.pendingCreate);
  const pending = write.isPending || checkingCurrent;
  const locked = pending || write.pendingCreate || !active || restricted || write.accessLost;
  const removeIndex = fields.findIndex(item => item.product_id === removeProductId);
  const productIds = new Set(fields.map(item => item.product_id));
  const options = catalog.products.filter(product => !productIds.has(product.id))
    .map(product => ({ value: product.id, label: product.name }));

  useEffect(() => {
    if (write.needsCurrent) reviewButton.current?.focus();
    if (write.pendingCreate) receiptButton.current?.focus();
  }, [write.needsCurrent, write.pendingCreate]);

  const chooseProduct = (id: string | null) => {
    const product = catalog.products.find(candidate => candidate.id === id);
    if (!product || locked || productIds.has(product.id) || fields.length >= maxListItems) return;
    append({ product_id: product.id, name: product.name, quantity: "1", available: true }, { shouldFocus: false });
    focusEditorField(quantityId(product.id));
  };

  const close = () => {
    if (pending) return;
    if (write.pendingCreate) setConfirmClose(true);
    else onClose();
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (locked || write.needsCurrent) return;
    if (step === "name") {
      void trigger("name", { shouldFocus: true }).then(valid => {
        if (valid) {
          setStep("items");
          focusEditorField(productId);
        }
      });
      return;
    }
    void handleSubmit(values => write.save(listCommand(values), baseline))(event);
  };

  const loadCurrent = async () => {
    if (pending) return;
    setCheckingCurrent(true);
    setCurrentReadError(false);
    try {
      const current = await readCurrent();
      if (!current) {
        setCurrentReadError(true);
        focusEditorField(reviewId);
      } else if (current.version !== baseline?.version) setConfirmReset(current);
      else {
        write.acceptCurrent();
        focusEditorField(nameId);
      }
    } finally {
      setCheckingCurrent(false);
    }
  };

  return <>
    <BaseModal
      open
      size={step === "items" ? "md" : "sm"}
      title={t(baseline ? "business:market_lists.edit" : "business:market_lists.create")}
      subtitle={step === "items" ? t("business:market_lists.items_and_quantities") : undefined}
      onClose={close}
      showCloseButton={!pending}
      disableEscapeKeyDown={pending}
      actions={<>
        <Button variant="outlined" type="button" disabled={pending} onClick={close}>{t("core:cancel")}</Button>
        {write.pendingCreate ? <>
          <Button ref={receiptButton} variant="outlined" disabled={pending || !active || write.accessLost} onClick={write.verify}>{t("business:market_lists.verify_save")}</Button>
          {write.receiptMissing && <Button variant="contained" disabled={pending || !active || write.accessLost} onClick={write.retryCreate}>
            {t("business:market_lists.retry_save")}
          </Button>}
        </> : <Button variant="contained" type="submit" form={editorId} loading={write.isPending} disabled={locked || write.needsCurrent}>
          {t(step === "name" ? "business:market_lists.continue" : "business:market_lists.save")}
        </Button>}
      </>}
    >
      <ListEditorFields id={editorId} onSubmit={submit} noValidate>
        {write.pendingCreate && <Alert severity="warning">
          {t(write.receiptMissing ? "business:market_lists.receipt_missing" : "business:market_lists.save_uncertain")}
        </Alert>}
        {write.needsCurrent && <ListEditorNotice severity="warning" action={
          <Button id={reviewId} ref={reviewButton} variant="outlined" color="inherit" disabled={pending} onClick={() => void loadCurrent()}>
            {t("business:market_lists.read_current")}
          </Button>
        }>{t("business:market_lists.review_current")}</ListEditorNotice>}
        {(currentReadError || restricted || write.accessLost) && <Alert severity="error">{t("core:server_error_alert")}</Alert>}
        {!restricted && !write.accessLost && <Controller name="name" control={control} render={({ field, fieldState }) => (
          <TextInput
            id={nameId}
            name={field.name}
            value={field.value}
            onChange={field.onChange}
            onBlur={field.onBlur}
            inputElementRef={field.ref}
            label={t("business:market_lists.name")}
            placeholder={t("business:market_lists.name_example")}
            required
            autoFocus
            disabled={locked}
            error={fieldState.invalid}
            helperText={fieldState.invalid ? t("business:market_lists.invalid_name") : undefined}
          />
        )} />}
        {step === "items" && !restricted && !write.accessLost && <>
          <QueryErrorAlert isError={catalog.isError} isFetching={catalog.isFetching} onRetry={catalog.refetch} />
          <SelectSingleInput
            id={productId}
            label={t("business:market_lists.catalog")}
            placeholder={t("business:market_lists.choose_product")}
            searchPlaceholder={t("business:market_lists.search_products")}
            options={catalog.isSearching || isShoppingListScopeError(catalog.error) ? [] : options}
            value={null}
            onChange={chooseProduct}
            onSearchChange={catalog.setSearch}
            onLoadMore={() => { if (!catalog.isSearching && !catalog.isFetching) void catalog.fetchNextPage(); }}
            hasMore={catalog.hasNextPage && !catalog.isSearching}
            loadingOptions={catalog.isFetching}
            disabled={locked || isShoppingListScopeError(catalog.error) || fields.length >= maxListItems}
          />
          {fields.length === maxListItems && <Typography variant="body2" color="text.secondary">
            {t("business:market_lists.item_limit", { count: maxListItems })}
          </Typography>}
          {!fields.length && <Typography variant="body2" color="text.secondary">{t("business:market_lists.empty_items")}</Typography>}
          {!!fields.length && <ListEditorItems role="list" tabIndex={0} aria-label={t("business:market_lists.items_and_quantities")}>
            {fields.map((item, index) => {
              const identityId = `${editorId}-item-${item.product_id}`;
              const inputId = quantityId(item.product_id);
              return <ListEditorItem key={item.id}>
                <Box data-list-item-identity>
                  <Typography id={identityId} variant="body1" sx={{ fontWeight: 600 }}>{item.name}</Typography>
                  {!item.available && <Typography variant="caption" color="text.secondary">{t("business:market_lists.unavailable")}</Typography>}
                </Box>
                <Controller name={`items.${index}.quantity`} control={control} render={({ field, fieldState }) => (
                  <TextInput
                    id={inputId}
                    name={field.name}
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    onFocus={event => revealProduct(event.currentTarget)}
                    inputElementRef={field.ref}
                    inputMode="decimal"
                    label={t("business:market_lists.quantity")}
                    aria-describedby={fieldState.invalid ? `${identityId} ${inputId}-helper-text` : identityId}
                    error={fieldState.invalid}
                    helperText={fieldState.invalid ? t("business:market_lists.invalid_quantity") : undefined}
                    disabled={locked}
                  />
                )} />
                <Tooltip title={t("business:market_lists.remove_product")}>
                  <span data-list-item-remove>
                    <TouchIconButton
                      type="button"
                      color="error"
                      aria-label={t("business:market_lists.remove_named_product", { name: item.name })}
                      disabled={locked}
                      onClick={() => setRemoveProductId(item.product_id)}
                    ><DeleteOutlineOutlinedIcon fontSize="small" /></TouchIconButton>
                  </span>
                </Tooltip>
              </ListEditorItem>;
            })}
          </ListEditorItems>}
        </>}
      </ListEditorFields>
    </BaseModal>
    {removeIndex >= 0 && <ConfirmDialog
      open
      autoFocusCancel
      closeOnEscape
      onClose={() => setRemoveProductId(undefined)}
      title={t("business:market_lists.remove_product")}
      message={t("business:market_lists.remove_product_confirmation", { name: fields[removeIndex].name })}
      confirmText={t("business:market_lists.remove")}
      onConfirm={() => {
        const next = fields[removeIndex + 1] ?? fields[removeIndex - 1];
        remove(removeIndex);
        setRemoveProductId(undefined);
        focusEditorField(next ? quantityId(next.product_id) : productId);
      }}
    />}
    {confirmReset && <ConfirmDialog
      open
      autoFocusCancel
      closeOnEscape
      onClose={() => {
        setConfirmReset(undefined);
        focusEditorField(reviewId);
      }}
      title={t("business:market_lists.replace_draft")}
      message={t("business:market_lists.replace_draft_description")}
      confirmText={t("business:market_lists.read_current")}
      onConfirm={() => {
        reset(editorValues(confirmReset));
        setBaseline(confirmReset);
        setConfirmReset(undefined);
        write.acceptCurrent();
        focusEditorField(nameId);
      }}
    />}
    {confirmClose && <ConfirmDialog
      open
      autoFocusCancel
      closeOnEscape
      onClose={() => setConfirmClose(false)}
      title={t("business:market_lists.close_uncertain")}
      message={t("business:market_lists.close_uncertain_description")}
      confirmText={t("core:close")}
      onConfirm={onClose}
    />}
  </>;
}
