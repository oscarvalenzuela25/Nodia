import { Alert, Button, Chip, GlobalStyles, LinearProgress, Skeleton as MuiSkeleton, Typography } from "@mui/material";
import { Skeleton } from "boneyard-js/react";
import { useTranslation } from "react-i18next";
import BaseModal from "../../../../components/BaseModal";
import type { RentalProperty, RentalReservation } from "../../types";
import {
  useRentalBusy,
  useRentalRecord,
} from "../../infrastructure/useServices";
import { formatRentalAmount } from "../../utils/money";
import { formatRentalInstant } from "../../utils/dates";
import {
  DetailActions,
  DetailGrid,
  DetailHeading,
  DetailList,
  DetailPanel,
  DetailPanels,
  SummaryFacts,
  SummaryTags,
  detailFeedbackStyles,
} from "./styles";

export type ReservationDetailProps = {
  property: RentalProperty;
  id: string;
  onClose: () => void;
  onEdit: (r: RentalReservation) => void;
  onConfirm: (r: RentalReservation) => void;
  onCancel: (r: RentalReservation) => void;
  onStay: (r: RentalReservation, command: "start" | "complete") => void;
  onOpenPayments: (reservationId: string) => void;
  onOpenTurnover: (id: string) => void;
};

export default function ReservationDetail({
  property,
  id,
  onClose,
  onEdit,
  onConfirm,
  onCancel,
  onStay,
  onOpenPayments,
  onOpenTurnover,
}: ReservationDetailProps) {
  const { t, i18n } = useTranslation();
  const query = useRentalRecord("reservations", property.id, id);
  const busy = useRentalBusy(property.id);
  const row = query.data;
  const actionsDisabled = busy || query.isFetching || query.isError;
  const formatInstant = (instant: string) =>
    formatRentalInstant(instant, property.timezone, i18n.language);
  const formatAmount = (amount: string) =>
    formatRentalAmount(amount, i18n.language);

  return (
    <BaseModal
      open
      onClose={() => {
        if (!busy) onClose();
      }}
      closeDisabled={busy}
      title={t("rental:reservation_detail")}
      subtitle={row?.guest_name}
      size="lg"
      disableEscapeKeyDown={busy}
    >
      <GlobalStyles styles={detailFeedbackStyles} />
      <DetailList>
        {query.isFetching && !query.isLoading && (
          <LinearProgress aria-label={t("rental:reservation_detail")} />
        )}
        {query.isError && (
          <Alert
            severity="error"
            action={
              <Button disabled={busy || query.isFetching} onClick={() => void query.refetch()}>
                {t("rental:retry")}
              </Button>
            }
          >
            {t("rental:load_error")}
          </Alert>
        )}
        <Skeleton
          loading={query.isLoading && !row}
          fallback={(
            <DetailPanel aria-hidden="true">
              <SummaryTags>
                <MuiSkeleton animation={false} width={84} height={30} />
                <MuiSkeleton animation={false} width={70} height={30} />
              </SummaryTags>
              <SummaryFacts as="div">
                {[0, 1, 2].map((field) => (
                  <div key={field}>
                    <MuiSkeleton animation={false} width="54%" height={18} />
                    <MuiSkeleton animation={false} width="72%" height={22} />
                  </div>
                ))}
              </SummaryFacts>
              <MuiSkeleton animation={false} width="40%" height={20} />
            </DetailPanel>
          )}
        >
          {!row && !query.isLoading && !query.isError && (
            <Typography color="text.secondary">{t("rental:empty")}</Typography>
          )}
          {row && (
            <DetailPanel>
              <SummaryTags>
                <Chip label={t(`rental:status_${row.status}`)} />
                <Chip variant="outlined" label={t(`rental:channel_${row.channel}`)} />
                {!row.is_active && <Chip variant="outlined" label={t("rental:inactive")} />}
              </SummaryTags>
              <SummaryFacts>
                <div>
                  <dt>{t("rental:check_in_on")}</dt>
                  <dd><time dateTime={row.check_in_at}>{formatInstant(row.check_in_at)}</time></dd>
                </div>
                <div>
                  <dt>{t("rental:check_out_on")}</dt>
                  <dd><time dateTime={row.check_out_at}>{formatInstant(row.check_out_at)}</time></dd>
                </div>
                <div data-reservation-balance>
                  <dt>{t("rental:balance_due_amount")}</dt>
                  <dd>{formatAmount(row.balance_due_amount)}</dd>
                </div>
                {row.status === "cancelled" && (
                  <div data-reservation-balance>
                    <dt>{t("rental:refund_due_amount")}</dt>
                    <dd>{formatAmount(row.refund_due_amount)}</dd>
                  </div>
                )}
              </SummaryFacts>
              <Typography variant="body2" color="text.secondary">
                {t("rental:nights_count", { count: row.nights })} · {property.timezone}
              </Typography>
            </DetailPanel>
          )}
        </Skeleton>
        {row && (
          <>
            <DetailActions>
              {row.status === "draft" && (
                <Button
                  variant="contained"
                  disabled={actionsDisabled || !row.is_active || !property.is_active}
                  onClick={() => onConfirm(row)}
                >
                  {t("rental:confirm_reservation")}
                </Button>
              )}
              {row.status === "confirmed" && (
                <Button
                  variant="contained"
                  disabled={actionsDisabled}
                  onClick={() => onStay(row, "start")}
                >
                  {t("rental:start_stay")}
                </Button>
              )}
              {row.status === "in_progress" && (
                <Button
                  variant="contained"
                  disabled={actionsDisabled}
                  onClick={() => onStay(row, "complete")}
                >
                  {t("rental:complete_stay")}
                </Button>
              )}
              <Button
                variant="outlined"
                disabled={actionsDisabled}
                onClick={() => onOpenPayments(row.id)}
              >
                {t("rental:payments_and_refunds")}
              </Button>
              <Button variant="text" disabled={actionsDisabled} onClick={() => onEdit(row)}>
                {t("rental:edit")}
              </Button>
              {row.turnover_id && (
                <Button
                  variant="text"
                  disabled={actionsDisabled}
                  onClick={() => onOpenTurnover(row.turnover_id!)}
                >
                  {t("rental:review_preparation")}
                </Button>
              )}
              {(row.status === "draft" || row.status === "confirmed") && (
                <Button
                  variant="outlined"
                  color="error"
                  disabled={actionsDisabled}
                  onClick={() => onCancel(row)}
                >
                  {t("rental:cancel_reservation")}
                </Button>
              )}
            </DetailActions>
            <DetailPanels>
              <DetailPanel>
                <DetailHeading>
                  {t("rental:payments_and_refunds")}
                </DetailHeading>
                <DetailGrid>
                  {(row.status === "cancelled"
                    ? (["received_amount", "refunded_amount"] as const)
                    : (["refund_due_amount", "received_amount", "refunded_amount"] as const))
                    .map((name) => (
                      <div key={name}>
                        <dt>{t(`rental:${name}`)}</dt>
                        <dd>{formatAmount(row[name])}</dd>
                      </div>
                    ))}
                </DetailGrid>
              </DetailPanel>
              <DetailPanel>
                <DetailHeading>
                  {t("rental:wizard_agreement")}
                </DetailHeading>
                <DetailGrid>
                  {(["total_amount", "expected_amount", "deposit_amount", "commission_amount"] as const)
                    .map((name) => (
                      <div key={name}>
                        <dt>{t(`rental:${name}`)}</dt>
                        <dd>{formatAmount(row[name])}</dd>
                      </div>
                    ))}
                  {(["deposit_due_at", "balance_due_at", "cancelled_at"] as const)
                    .map((name) => {
                      const instant = row[name];
                      return instant && (
                        <div key={name}>
                          <dt>{t(`rental:${name}`)}</dt>
                          <dd>{formatInstant(instant)}</dd>
                        </div>
                      );
                    })}
                </DetailGrid>
              </DetailPanel>
              <DetailPanel>
                <DetailHeading>
                  {t("rental:wizard_guest")}
                </DetailHeading>
                <DetailGrid>
                  <div>
                    <dt>{t("rental:guest_contact")}</dt>
                    <dd>{row.guest_contact || t("rental:not_recorded")}</dd>
                  </div>
                  <div>
                    <dt>{t("rental:guests_count")}</dt>
                    <dd>{row.guests_count}</dd>
                  </div>
                  <div>
                    <dt>{t("rental:external_reference")}</dt>
                    <dd>{row.external_reference ?? t("rental:not_recorded")}</dd>
                  </div>
                  <div>
                    <dt>{t("rental:notes")}</dt>
                    <dd>{row.notes ?? t("rental:not_recorded")}</dd>
                  </div>
                </DetailGrid>
              </DetailPanel>
              {row.policy_snapshot && (
                <DetailPanel>
                  <DetailHeading>
                    {t("rental:frozen_policy")}
                  </DetailHeading>
                  {row.policy_snapshot.kind === "direct" ? (
                    <>
                      <Typography>{row.policy_snapshot.policy_name}</Typography>
                      {row.policy_snapshot.rules.map((rule) => (
                        <Typography key={rule.min_days_before}>
                          {t("rental:policy_rule_summary", {
                            days: rule.min_days_before,
                            percent: rule.refund_percent,
                          })}
                        </Typography>
                      ))}
                    </>
                  ) : (
                    <>
                      <Typography>{row.policy_snapshot.platform_reference}</Typography>
                      <Typography>{row.policy_snapshot.platform_description}</Typography>
                    </>
                  )}
                </DetailPanel>
              )}
            </DetailPanels>
            {row.cancellation_snapshot && (
              <Alert severity="info">
                {t("rental:cancellation_record_summary", {
                  days: row.cancellation_snapshot.days_before,
                  refund: row.cancellation_snapshot.refund_amount === null
                    ? t("rental:not_recorded")
                    : formatAmount(row.cancellation_snapshot.refund_amount),
                })}
              </Alert>
            )}
            <Typography variant="body2" color="text.secondary">
              {t("rental:archive_occupancy_explanation")}
            </Typography>
          </>
        )}
      </DetailList>
    </BaseModal>
  );
}
