import { useState } from "react";
import { Chip, Stack } from "@mui/material";
import { useTranslation } from "react-i18next";
import { Temporal } from "temporal-polyfill";
import SelectSingleInput from "../../../../components/inputs/SelectSingleInput";
import RentalFilters from "../RentalFilters";
import type {
  RentalProperty,
  RentalReservation,
  RentalQuery,
} from "../../types";
import { useRentalList, useRentalBusy } from "../../infrastructure/useServices";
import { formatRentalAmount } from "../../utils/money";
import RentalTable from "../RentalTable";
import { Filters, StayInterval } from "./styles";
import MobileRecordCard from "../../../../components/MobileRecordCard";
export type ReservationTableProps = {
  property: RentalProperty;
  onOpenReservation: (id: string) => void;
  onEditReservation: (reservation: RentalReservation) => void;
  onCreateReservation: () => void;
};
export default function ReservationTable({
  property,
  onOpenReservation,
  onEditReservation,
  onCreateReservation,
}: ReservationTableProps) {
  const { t, i18n } = useTranslation();
  const [queryParams, setQueryParams] = useState<RentalQuery>({
    page: 1,
    limit: 10,
    active: "active",
  });
  const [searchBy, setSearchBy] = useState("guest_name_cont");
  const page = queryParams.page ?? 1,
    limit = queryParams.limit ?? 10,
    search = queryParams.q?.[searchBy] ?? "";
  const query = useRentalList("reservations", property.id, queryParams);
  const busy = useRentalBusy(property.id);
  const update = (changes: Partial<RentalQuery>) =>
    setQueryParams((previous) => ({ ...previous, ...changes }));
  const stayDate = (day: string, time: string) => (
    <time dateTime={`${day}T${time}`}>
      {Temporal.PlainDate.from(day).toLocaleString(i18n.language, { dateStyle: "medium" })} · {time}
    </time>
  );
  const status = (row: RentalReservation) => (
    <Chip
      size="small"
      label={t(`rental:status_${row.status}`)}
      color={row.status === "confirmed" ? "success" : "default"}
    />
  );
  return (
    <Stack spacing={3}>
      <RentalTable
        filters={
          <Stack spacing={1.5}>
            <RentalFilters
              resource="reservations"
              property={property}
              query={queryParams}
              onApply={setQueryParams}
              disabled={busy || query.isFetching}
            />
            <Filters>
              <SelectSingleInput
                label={t("rental:search_by")}
                value={searchBy}
                clearable={false}
                disabled={busy || query.isFetching}
                options={[
                  { value: "guest_name_cont", label: t("rental:guest_name") },
                  {
                    value: "external_reference_cont",
                    label: t("rental:external_reference"),
                  },
                ]}
                onChange={(value) => {
                  if (value) {
                    setSearchBy(value);
                    update({ page: 1, q: search ? { [value]: search } : undefined });
                  }
                }}
              />
            </Filters>
          </Stack>
        }
        title={t("rental:tabs.reservations")}
        busy={busy}
        rows={query.data?.data ?? []}
        meta={query.data?.meta}
        page={page}
        limit={limit}
        onPageChange={(value) => update({ page: value })}
        onLimitChange={(value) => update({ page: 1, limit: value })}
        query={query}
        rowActionName={(row) => row.guest_name}
        renderMobileRow={(row, disabled, _actions, trigger) => (
          <MobileRecordCard
            title={row.guest_name}
            disabled={disabled}
            status={(
              <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: "wrap" }}>
                {status(row)}
                {!row.is_active && <Chip size="small" label={t("rental:inactive")} />}
              </Stack>
            )}
            fields={[
              { key: "in", label: t("rental:check_in_on"), value: stayDate(row.check_in_on, row.check_in_time) },
              { key: "out", label: t("rental:check_out_on"), value: stayDate(row.check_out_on, row.check_out_time) },
              { key: "balance", label: t("rental:balance_due_amount"), value: formatRentalAmount(row.balance_due_amount, i18n.language) },
              { key: "nights", label: t("rental:nights"), value: row.nights },
            ]}
            primaryAction={{
              key: "detail",
              label: t("rental:open_detail"),
              onClick: () => onOpenReservation(row.id),
            }}
            actionsTrigger={trigger}
          />
        )}
        search={search}
        onSearchChange={(value) =>
          update({ page: 1, q: value ? { [searchBy]: value } : undefined })
        }
        onCreate={property.is_active ? onCreateReservation : undefined}
        columns={[
          {
            key: "guest",
            label: t("rental:guest_name"),
            render: (r) => r.guest_name,
          },
          {
            key: "stay",
            label: t("rental:stay"),
            render: (r) => (
              <StayInterval>
                {stayDate(r.check_in_on, r.check_in_time)}
                <span aria-hidden="true">→</span>
                {stayDate(r.check_out_on, r.check_out_time)}
              </StayInterval>
            ),
          },
          {
            key: "status",
            label: t("rental:status"),
            render: status,
          },
          {
            key: "money",
            label: t("rental:balance_due_amount"),
            align: "right",
            render: (r) =>
              formatRentalAmount(r.balance_due_amount, i18n.language),
          },
          { key: "nights", label: t("rental:nights"), render: (r) => r.nights },
          {
            key: "archive",
            label: t("rental:active"),
            render: (r) => t(r.is_active ? "rental:active" : "rental:inactive"),
          },
        ]}
        actions={(r, cardLayout) => [
          ...(!cardLayout ? [{
            key: "detail",
            label: t("rental:open_detail"),
            onClick: () => onOpenReservation(r.id),
          }] : []),
          {
            key: "edit",
            label: t("rental:edit"),
            onClick: () => onEditReservation(r),
          },
        ]}
      />
    </Stack>
  );
}
