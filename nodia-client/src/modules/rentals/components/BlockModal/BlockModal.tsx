import DateTimeInput from "../../../../components/inputs/DateTimeInput";
import { useId } from "react";
import { Alert, Button, Typography } from "@mui/material";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslation } from "react-i18next";
import BaseModal from "../../../../components/BaseModal";
import TextInput from "../../../../components/inputs/TextInput";
import type { RentalBlock, RentalProperty } from "../../types";
import {
  useRentalBusy,
  useRentalMutation,
} from "../../infrastructure/useServices";
import RentalActiveSwitch from "../RentalActiveSwitch";
import RentalIntentReview from "../RentalIntentReview";
import { useBookingSubmit } from "../ReservationModal/hooks/useBookingSubmit";
import { blockSchema, type BlockForm } from "./schema";
import { FormContainer, IntervalFields, ModalActions } from "./styles";
export type BlockModalProps = {
  property: RentalProperty;
  open: boolean;
  onClose: () => void;
  initialData?: RentalBlock;
  readError?: boolean;
  onRetryRead?: () => void;
};
export default function BlockModal({
  property,
  open,
  onClose,
  initialData,
  readError = false,
  onRetryRead,
}: BlockModalProps) {
  const { t } = useTranslation();
  const formId = useId();
  const mutation = useRentalMutation(property.id);
  const commonBusy = useRentalBusy(property.id);
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<BlockForm>({
    resolver: zodResolver(blockSchema),
    defaultValues: {
      starts_at: initialData?.starts_at ?? "",
      ends_at: initialData?.ends_at ?? "",
      reason: initialData?.reason ?? "",
      notes: initialData?.notes ?? "",
      is_active: initialData?.is_active ?? true,
    },
  });
  const busy =
    commonBusy || mutation.isPending || mutation.isUncertain || isSubmitting;
  const disabled = busy || readError;
  const active = useWatch({ control, name: "is_active" });
  const submit = useBookingSubmit(
    (value: BlockForm) =>
      mutation.execute({
        operation: initialData ? "block.update" : "block.create",
        id: initialData?.id,
        data: { ...value, notes: value.notes.trim() || null },
      }),
    () => onClose(),
  );
  return (
    <BaseModal
      open={open}
      onClose={() => {
        if (!busy) onClose();
      }}
      disableEscapeKeyDown={busy}
      title={t(initialData ? "rental:edit_block" : "rental:new_block")}
      actions={
        <ModalActions>
          <Button disabled={busy} onClick={onClose}>
            {t("rental:close")}
          </Button>
          <Button
            type="submit"
            form={formId}
            variant="contained"
            disabled={disabled || (!property.is_active && !initialData)}
          >
            {t("rental:save")}
          </Button>
        </ModalActions>
      }
    >
      <FormContainer
        id={formId}
        onSubmit={handleSubmit((value) => {
          if (!disabled) return submit(value);
        })}
      >
        {readError && (
          <Alert
            severity="error"
            action={
              <Button disabled={busy} onClick={onRetryRead}>
                {t("rental:retry")}
              </Button>
            }
          >
            {t("rental:load_error")}
          </Alert>
        )}
        <Typography variant="body2" color="text.secondary">
          {t("rental:block_explanation", { timezone: property.timezone })}
        </Typography>
        <Controller
          name="reason"
          control={control}
          render={({ field }) => (
            <TextInput
              {...field}
              fullWidth
              label={t("rental:reason")}
              disabled={disabled}
              error={Boolean(errors.reason)}
              helperText={errors.reason?.message ? t(errors.reason.message) : undefined}
            />
          )}
        />
        <IntervalFields>
          {(["starts_at", "ends_at"] as const).map((name) => (
            <Controller
              name={name}
              key={name}
              control={control}
              render={({ field }) => (
                <DateTimeInput
                  {...field}
                  fullWidth
                  timezone={property.timezone}
                  label={t(`rental:${name}`)}
                  disabled={disabled || (!property.is_active && active)}
                  error={Boolean(errors[name])}
                  helperText={errors[name]?.message ? t(errors[name].message) : undefined}
                />
              )}
            />
          ))}
        </IntervalFields>
        <Controller
          name="notes"
          control={control}
          render={({ field }) => (
            <TextInput
              {...field}
              fullWidth
              multiline
              label={t("rental:notes")}
              disabled={disabled}
              error={Boolean(errors.notes)}
              helperText={errors.notes?.message ? t(errors.notes.message) : undefined}
            />
          )}
        />
        <Controller
          name="is_active"
          control={control}
          render={({ field }) => (
            <RentalActiveSwitch
              confirmChanges={Boolean(initialData)}
              checked={field.value}
              onChange={field.onChange}
              disabled={
                disabled || (!property.is_active && !initialData?.is_active)
              }
            />
          )}
        />
        <RentalIntentReview mutation={mutation} onResolved={onClose} />
      </FormContainer>
    </BaseModal>
  );
}
