import type { FC } from "react";
import { useRef, useState } from "react";
import { Alert, Button, Box, Switch, Typography } from "@mui/material";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useTranslation } from "react-i18next";
import { sileo } from "sileo";
import BaseModal from "../../../../../../components/BaseModal";
import TextInput from "../../../../../../components/inputs/TextInput";
import SelectSingleInput from "../../../../../../components/inputs/SelectSingleInput";
import QueryErrorAlert from "../../../../../../components/QueryErrorAlert";
import { getHttpErrorMessage } from "../../../../../../config/httpFeedback";
import {
  useAiProviderCatalog,
  useCreateAiProvider,
  useUpdateAiProvider,
} from "../../infrastructure/useServices";
import type { AiProviderHealthItem } from "../../infrastructure/types";
import {
  Form,
  SwitchWrapper,
  StyledFormControlLabel,
} from "./styles";

const schema = z.object({
  catalogId: z.string(),
  name: z.string().trim(),
  agentic: z.boolean(),
  active: z.boolean(),
  isDefault: z.boolean(),
  api: z.boolean(),
  rotate: z.boolean(),
});
type Values = z.infer<typeof schema>;
interface Props {
  provider?: AiProviderHealthItem;
  totalProviders?: number;
  onClose: () => void;
  onSuccess?: () => void;
}

const ProviderConnectionForm: FC<Props> = ({
  provider,
  totalProviders,
  onClose,
  onSuccess,
}) => {
  const { t } = useTranslation(["ai_providers", "core"]);
  const catalogQuery = useAiProviderCatalog();
  const create = useCreateAiProvider();
  const update = useUpdateAiProvider();
  const submitting = useRef(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const { control, handleSubmit, formState, setValue } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      catalogId: provider?.catalog_id ?? provider?.catalog?.id ?? "",
      name: provider?.name ?? "",
      agentic: provider?.use_agentic ?? false,
      active: provider?.isActive ?? true,
      isDefault: (provider?.isActive ?? true) && (provider?.is_default ?? totalProviders === 0),
      api: provider?.use_api_key ?? false,
      rotate: provider?.auto_rotate_api_keys ?? false,
    },
  });
  const apiEnabled = useWatch({ control, name: "api" });
  const active = useWatch({ control, name: "active" });
  const catalogId = useWatch({ control, name: "catalogId" });
  const catalogs = catalogQuery.data ?? [];
  const available = catalogs.filter((item) =>
    item.is_active !== false && (item.can_use_api_key || item.can_use_agentic));
  const catalog = provider
    ? catalogs.find((item) => item.id === catalogId) ?? provider.catalog ?? catalogs.find((item) => item.key === provider.key)
    : available.find((item) => item.id === catalogId);
  const missingSelection = !provider && Boolean(catalogId) && !catalog && !catalogQuery.isError && !catalogQuery.isFetching;
  const pending =
    create.isPending || update.isPending || formState.isSubmitting;
  const busy = pending || catalogQuery.isLoading || catalogQuery.isFetching;
  const save = async (values: Values) => {
    if (busy || submitting.current || !catalog || catalogQuery.isError) return;
    const agentic =
      values.agentic && catalog.can_use_agentic === true;
    const api = values.api && catalog.can_use_api_key === true;
    const previous = provider?.default_mode;
    const defaultMode =
      previous === "agentic" && agentic
        ? previous
        : previous === "api_key" && api
          ? previous
          : !provider && agentic
            ? "agentic"
            : !provider && api
              ? "api_key"
              : null;
    const payload = {
      name: values.name || undefined,
      use_api_key: api,
      auto_rotate_api_keys: values.rotate,
      use_agentic: agentic,
      default_mode: defaultMode,
      ...(!provider || formState.dirtyFields.active ? { is_active: values.active } : {}),
      ...(!provider || formState.dirtyFields.isDefault
        ? { is_default: values.active && values.isDefault }
        : {}),
    };
    submitting.current = true;
    setSaveError(null);
    try {
      if (provider) {
        await update.mutateAsync({ id: provider.id, data: payload });
      } else {
        await create.mutateAsync({ ...payload, catalog_id: catalog.id });
      }
      sileo.success({
        title: t(
          provider
            ? "ai_providers:notifications.provider_updated"
            : "ai_providers:notifications.provider_created",
        ),
      });
      onSuccess?.();
      onClose();
    } catch (error) {
      const message = getHttpErrorMessage(error);
      setSaveError(message);
      sileo.error({
        title: t("core:server_error_toast"),
        description: message,
      });
    } finally {
      submitting.current = false;
    }
  };
  const close = () => {
    if (!pending && !submitting.current) onClose();
  };
  return (
    <BaseModal
      open
      onClose={close}
      closeDisabled={pending}
      disableEscapeKeyDown={pending}
      title={t(
        provider
          ? "ai_providers:connection.edit_title"
          : "ai_providers:connection.create_title",
      )}
      subtitle={provider ? `${provider.name} · ${t("ai_providers:cards.instance_id", { id: provider.id })}` : undefined}
      actions={
        <Box
          sx={{
            display: "flex",
            flexDirection: { xs: "column", sm: "row" },
            gap: 1.5,
            width: "100%",
            justifyContent: "flex-end",
            "& .MuiButton-root": {
              width: { xs: "100%", sm: "auto" },
              minHeight: 44,
            },
          }}
        >
          <Button variant="outlined" color="inherit" onClick={close} disabled={pending}>
            {t("core:cancel")}
          </Button>
          <Button
            variant="contained"
            type="submit"
            form="provider-connection-form"
            disabled={busy || !catalog || catalogQuery.isError}
            loading={pending}
          >
            {t("core:save")}
          </Button>
        </Box>
      }
    >
      <Form
        id="provider-connection-form"
        onSubmit={(event) => {
          void handleSubmit(save)(event);
        }}
      >
        <QueryErrorAlert
          isError={catalogQuery.isError}
          isFetching={catalogQuery.isFetching}
          onRetry={catalogQuery.refetch}
        />
        {saveError && <Alert severity="error">{saveError}</Alert>}
        {!provider && (
          <Controller
            control={control}
            name="catalogId"
            render={({ field }) => (
              <SelectSingleInput
                label={t("ai_providers:connection.catalog")}
                value={field.value || null}
                options={available.map((item) => ({ value: item.id, label: item.name }))}
                onChange={(value) => {
                  field.onChange(value ?? "");
                  const next = available.find((item) => item.id === value);
                  if (!next?.can_use_api_key) {
                    setValue("api", false);
                    setValue("rotate", false);
                  }
                  if (!next?.can_use_agentic)
                    setValue("agentic", false);
                  if (
                    next?.can_use_api_key &&
                    !next.can_use_agentic
                  )
                    setValue("api", true);
                }}
                disabled={busy}
                error={missingSelection}
                helperText={missingSelection ? t("ai_providers:connection.catalog_unavailable") : undefined}
                required
                clearable={false}
              />
            )}
          />
        )}
        <Controller
          control={control}
          name="name"
          render={({ field }) => (
            <TextInput
              {...field}
              label={t("ai_providers:modal_config.instance_name_label")}
              disabled={busy}
              fullWidth
            />
          )}
        />
        <Typography variant="body2" color="text.secondary">
          {t("ai_providers:connection.modes_description")}
        </Typography>
        {(
          [
            "api",
            "agentic",
            ...(apiEnabled ? ["rotate"] : []),
            "isDefault",
            "active",
          ] as const
        ).map((name) => (
          <Controller
            key={name}
            control={control}
            name={
              name as
                "api" | "agentic" | "rotate" | "active" | "isDefault"
            }
            render={({ field }) => (
              <SwitchWrapper>
                <StyledFormControlLabel
                  labelPlacement="start"
                  label={t(`ai_providers:connection.${name}`)}
                  control={
                    <Switch
                      color="success"
                      checked={field.value && (name !== "isDefault" || active)}
                      onChange={(_event, checked) => field.onChange(checked)}
                      disabled={
                        busy ||
                        (name === "isDefault" && !active) ||
                        (name === "api" && !catalog?.can_use_api_key) ||
                        (name === "agentic" &&
                          !catalog?.can_use_agentic)
                      }
                    />
                  }
                />
              </SwitchWrapper>
            )}
          />
        ))}
      </Form>
    </BaseModal>
  );
};

export default ProviderConnectionForm;
