import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent, MouseEvent } from "react";
import { useTranslation } from "react-i18next";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Alert, Box, Button, Chip, IconButton, LinearProgress, TableBody,
  TableCell, TableHead, TableRow, Tooltip, Typography, useMediaQuery,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import { Skeleton } from "boneyard-js/react";
import CatalogLoading from "../../../../CatalogLoading";
import { sileo } from "sileo";
import BaseModal from "../../../../../../components/BaseModal";
import { ConfirmDialog } from "../../../../../../components/ConfirmDialog";
import TextInput from "../../../../../../components/inputs/TextInput";
import { getHttpErrorMessage } from "../../../../../../config/httpFeedback";
import { CatalogPagination, CatalogTablePanel, CatalogTableScroll } from "../../../../catalogStyles";
import { useAiApiKeys, useCreateAiApiKey, useUpdateAiApiKey, useDeleteAiApiKey } from "../../infrastructure/useServices";
import type { AiApiKeyEntity } from "../../infrastructure/types";
import { EmptyBox, Form, KeyCard, KeyHeader, KeySelection, KeySwitch, KeyTable, Mask, Section, SectionHeading, Toolbar } from "./styles";

const schema = z.object({
  label: z.string().trim().min(1).max(100),
  secret: z.string().trim().min(1).max(8192),
});
type Values = z.infer<typeof schema>;
const defaultValues: Values = { label: "", secret: "" };
const pageSize = 10;

type LayerOpener = { element: HTMLElement; keyId?: string };

function focusIfLost(element: HTMLElement | null) {
  if (element?.isConnected && element.ownerDocument.activeElement?.contains(element)) {
    element.focus({ preventScroll: true });
  }
}

export default function ApiKeyManager({ providerId, disabled = false }: { providerId: string; disabled?: boolean }) {
  const { t } = useTranslation(["ai_providers", "core"]);
  const isMobile = useMediaQuery(useTheme().breakpoints.down("sm"));
  const id = useId();
  const formId = id + "-add";
  const title = useRef<HTMLHeadingElement>(null);
  const layerOpener = useRef<LayerOpener>(undefined);
  const focusAfterWrite = useRef<HTMLElement | null>(null);
  const retryHadFocus = useRef(false);
  const lock = useRef(false);
  const mounted = useRef(true);
  const [page, setPage] = useState(0);
  const [addOpen, setAddOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AiApiKeyEntity | null>(null);
  const [writing, setWriting] = useState(false);
  const [saveError, setSaveError] = useState<string>();
  const [deleteError, setDeleteError] = useState<string>();
  const query = useAiApiKeys({ page: page + 1, limit: pageSize, includes: false, q: { provider_id_eq: providerId } });
  const create = useCreateAiApiKey();
  const update = useUpdateAiApiKey();
  const remove = useDeleteAiApiKey();
  const { control, handleSubmit, reset } = useForm<Values>({ resolver: zodResolver(schema), defaultValues });
  const pending = writing;
  const busy = disabled || pending || query.isLoading || query.isFetching || query.isPlaceholderData;
  const rows = query.data?.data ?? [];
  const total = query.data?.meta.total_items ?? 0;
  const lastPage = Math.max(0, Math.ceil(total / pageSize) - 1);
  const onlyKnownActive = total === rows.length && rows.filter(key => key.is_active).length === 1;
  const deleteId = (keyId: string) => id + "-delete-" + keyId;

  if (query.data && !query.isPlaceholderData && !query.isFetching && page > lastPage) setPage(lastPage);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    if (busy || !focusAfterWrite.current) return;
    focusIfLost(focusAfterWrite.current);
    focusAfterWrite.current = null;
  }, [busy]);

  useEffect(() => {
    if (query.isFetching || query.isError || !retryHadFocus.current) return;
    retryHadFocus.current = false;
    focusIfLost(title.current);
  }, [query.isError, query.isFetching]);

  const restoreLayerFocus = () => {
    const opener = layerOpener.current;
    layerOpener.current = undefined;
    if (!opener) return;
    const equivalent = opener.keyId ? opener.element.ownerDocument.getElementById(deleteId(opener.keyId)) : null;
    const target = [opener.element, equivalent].find(element =>
      element?.isConnected && !element.matches(":disabled"),
    );
    (target ?? title.current)?.focus({ preventScroll: true });
  };

  const runWrite = async (work: () => Promise<void>) => {
    if (busy || lock.current) return;
    const current = title.current?.ownerDocument.activeElement;
    focusAfterWrite.current = current instanceof HTMLElement ? current : null;
    lock.current = true;
    setWriting(true);
    try {
      await work();
    } finally {
      lock.current = false;
      if (mounted.current) setWriting(false);
    }
  };

  const fail = (error: unknown, secret?: string) => {
    const fallback = t("core:server_error_toast");
    const message = getHttpErrorMessage(error);
    const safeMessage = secret && message.includes(secret) ? fallback : message;
    if (mounted.current) sileo.error({ title: fallback, description: safeMessage });
    return safeMessage;
  };

  const onAdd = (event: MouseEvent<HTMLButtonElement>) => {
    layerOpener.current = { element: event.currentTarget };
    setSaveError(undefined);
    setAddOpen(true);
  };

  const clearAdd = () => {
    reset();
    setSaveError(undefined);
    setAddOpen(false);
  };

  const closeAdd = () => { if (!lock.current && !pending) clearAdd(); };
  const submitAdd = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy || lock.current || !query.data) return;
    const submitted = handleSubmit(values => runWrite(async () => {
      setSaveError(undefined);
      try {
        await create.mutateAsync({
          provider_id: providerId,
          ...values,
          is_selected: total === 0,
          is_active: true,
        });
        if (!mounted.current) return;
        focusAfterWrite.current = null;
        sileo.success({ title: t("ai_providers:api_keys.created") });
        clearAdd();
      } catch (error) {
        const message = fail(error, values.secret);
        if (mounted.current) setSaveError(message);
      } finally {
        create.reset();
      }
    }));
    void submitted(event);
  };

  const onDelete = (event: MouseEvent<HTMLButtonElement>, key: AiApiKeyEntity) => {
    layerOpener.current = { element: event.currentTarget, keyId: key.id };
    setDeleteError(undefined);
    setDeleteTarget(key);
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    void runWrite(async () => {
      setDeleteError(undefined);
      try {
        await remove.mutateAsync(deleteTarget.id);
        if (!mounted.current) return;
        focusAfterWrite.current = null;
        sileo.success({ title: t("ai_providers:api_keys.deleted") });
        setDeleteTarget(null);
      } catch (error) {
        const message = fail(error);
        if (mounted.current) setDeleteError(message);
      }
    });
  };

  const selectKey = (key: AiApiKeyEntity, checked: boolean) => {
    void runWrite(async () => {
      try {
        await update.mutateAsync({ id: key.id, payload: { is_selected: checked } });
        if (!mounted.current) return;
        sileo.success({ title: t(checked ? "ai_providers:api_keys.selected" : "ai_providers:api_keys.deselected") });
      } catch (error) {
        fail(error);
      }
    });
  };

  const renderStatus = (key: AiApiKeyEntity) => (
    <Chip
      variant="outlined"
      size="small"
      label={t(!key.is_active ? "ai_providers:api_keys.inactive" : key.is_selected ? "ai_providers:api_keys.primary" : "ai_providers:api_keys.stored")}
      sx={{ height: "auto", minHeight: 24, borderRadius: 0, justifySelf: "start", "& .MuiChip-label": { whiteSpace: "normal", py: 0.25 } }}
    />
  );
  const renderSelection = (key: AiApiKeyEntity) => (
    <KeySwitch
      checked={key.is_selected}
      disabled={busy || !key.is_active || (key.is_selected && onlyKnownActive)}
      slotProps={{ input: { "aria-label": t("ai_providers:api_keys.select_named", { label: key.label }) } }}
      onChange={(_event, checked) => selectKey(key, checked)}
    />
  );
  const renderDelete = (key: AiApiKeyEntity) => (
    <Tooltip title={t("ai_providers:api_keys.delete")}>
      <span>
        <IconButton
          id={deleteId(key.id)}
          color="error"
          disabled={busy}
          aria-label={t("ai_providers:api_keys.delete_named", { label: key.label })}
          onClick={event => onDelete(event, key)}
          sx={{ width: 44, height: 44 }}
        >
          <DeleteOutlinedIcon fontSize="small" />
        </IconButton>
      </span>
    </Tooltip>
  );

  return (
    <Section aria-labelledby={id}>
      <Toolbar>
        <SectionHeading id={id} ref={title} tabIndex={-1}>{t("ai_providers:api_keys.title")}</SectionHeading>
        <Button variant="contained" disabled={busy || query.isError || !query.data} onClick={onAdd}>
          {t("ai_providers:api_keys.add")}
        </Button>
      </Toolbar>
      <Alert severity="info">{t("ai_providers:api_keys.description")}</Alert>
      {query.isError && (
        <Alert severity="error" action={
          <Button
            variant="outlined"
            color="inherit"
            size="small"
            disabled={query.isFetching}
            sx={{ minHeight: 44 }}
            onClick={event => {
              retryHadFocus.current = event.currentTarget === event.currentTarget.ownerDocument.activeElement;
              void query.refetch();
            }}
          >
            {t("core:retry")}
          </Button>
        }>
          {t("core:server_error_alert")}
        </Alert>
      )}
      <CatalogTablePanel aria-busy={busy}>
        {query.isFetching && !query.isLoading && (
          <LinearProgress
            aria-label={t("ai_providers:api_keys.refreshing")}
            sx={{ position: "absolute", insetInline: 0, top: 0, height: 2, zIndex: 1 }}
          />
        )}
        {(!query.isError || rows.length > 0) && (
          <Skeleton loading={query.isLoading} fallback={<CatalogLoading mobile={isMobile} columns={5} />}>
            {rows.length === 0 ? (
                <EmptyBox><Typography color="text.secondary">{t("ai_providers:api_keys.empty")}</Typography></EmptyBox>
              ) : isMobile ? (
                rows.map(key => (
                  <KeyCard key={key.id} aria-label={key.label}>
                    <KeyHeader>
                      <Typography component="h4" variant="subtitle2" sx={{ fontWeight: 600 }}>{key.label}</Typography>
                      {renderDelete(key)}
                    </KeyHeader>
                    <Box component="dl" sx={{ m: 0 }}>
                      <Typography component="dt" variant="caption" color="text.secondary">{t("ai_providers:api_keys.mask")}</Typography>
                      <Box component="dd" sx={{ m: 0 }}><Mask>{key.display_hint}</Mask></Box>
                    </Box>
                    {renderStatus(key)}
                    <KeySelection>
                      <Typography variant="body2">{t("ai_providers:api_keys.select")}</Typography>
                      {renderSelection(key)}
                    </KeySelection>
                  </KeyCard>
                ))
              ) : (
                <CatalogTableScroll role="region" aria-label={t("ai_providers:api_keys.list_region")} tabIndex={0}>
                  <KeyTable aria-labelledby={id}>
                    <colgroup><col /><col style={{ width: 128 }} /><col style={{ width: "24%" }} /><col style={{ width: 108 }} /><col style={{ width: 80 }} /></colgroup>
                    <TableHead>
                      <TableRow>
                        {["label", "mask", "state", "select", "actions"].map((name, index) => (
                          <TableCell key={name} scope="col" align={index > 2 ? "center" : "left"}>{t("ai_providers:api_keys." + name)}</TableCell>
                        ))}
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {rows.map(key => (
                        <TableRow key={key.id} hover>
                          <TableCell component="th" scope="row">{key.label}</TableCell>
                          <TableCell><Mask>{key.display_hint}</Mask></TableCell>
                          <TableCell>{renderStatus(key)}</TableCell>
                          <TableCell align="center">{renderSelection(key)}</TableCell>
                          <TableCell align="center">{renderDelete(key)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </KeyTable>
                </CatalogTableScroll>
              )}
          </Skeleton>
        )}
        {query.data && (
          <CatalogPagination
            component="div"
            count={total}
            page={Math.min(page, lastPage)}
            rowsPerPage={pageSize}
            rowsPerPageOptions={[pageSize]}
            disabled={busy}
            labelDisplayedRows={({ from, to, count }) => t("ai_providers:api_keys.rows", { from, to, count })}
            getItemAriaLabel={type => t("ai_providers:api_keys.page_" + type)}
            onPageChange={(_event, next) => { if (!busy) setPage(next); }}
          />
        )}
      </CatalogTablePanel>
      <BaseModal
        open={addOpen}
        onClose={closeAdd}
        onExited={restoreLayerFocus}
        closeDisabled={pending}
        title={t("ai_providers:api_keys.add")}
        actions={(
          <>
            <Button variant="outlined" color="inherit" disabled={pending} onClick={closeAdd} sx={{ minHeight: 44 }}>
              {t("core:cancel")}
            </Button>
            <Button variant="contained" type="submit" form={formId} disabled={busy || !query.data} loading={pending} sx={{ minHeight: 44 }}>
              {t("core:save")}
            </Button>
          </>
        )}
      >
        <Form id={formId} noValidate onSubmit={submitAdd} aria-busy={pending} autoComplete="off">
          {saveError && <Alert severity="error">{saveError}</Alert>}
          <Controller control={control} name="label" render={({ field, fieldState }) => (
            <TextInput
              name={field.name}
              inputElementRef={field.ref}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              label={t("ai_providers:api_keys.label")}
              disabled={busy}
              error={Boolean(fieldState.error)}
              helperText={fieldState.error ? t("ai_providers:api_keys.label_error") : undefined}
              required
              autoFocus
            />
          )} />
          <Controller control={control} name="secret" render={({ field, fieldState }) => (
            <TextInput
              name={field.name}
              inputElementRef={field.ref}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              type="password"
              label={t("ai_providers:api_keys.secret")}
              disabled={busy}
              error={Boolean(fieldState.error)}
              helperText={fieldState.error ? t("ai_providers:api_keys.secret_error") : undefined}
              required
            />
          )} />
        </Form>
      </BaseModal>
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={t("ai_providers:api_keys.delete")}
        message={t("ai_providers:api_keys.confirm", { label: deleteTarget?.label ?? "" })}
        onClose={() => { if (!lock.current && !pending) setDeleteTarget(null); }}
        onExited={restoreLayerFocus}
        onConfirm={confirmDelete}
        isLoading={pending}
        confirmDisabled={busy}
        autoFocusCancel
        closeOnEscape
      >
        {deleteError && <Alert severity="error">{deleteError}</Alert>}
      </ConfirmDialog>
    </Section>
  );
}
