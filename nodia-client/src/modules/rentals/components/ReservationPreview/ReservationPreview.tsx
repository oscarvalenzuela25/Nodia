import {
  Alert,
  Box,
  Button,
  Chip,
  IconButton,
  LinearProgress,
  Typography,
} from "@mui/material";
import CloseOutlined from "@mui/icons-material/CloseOutlined";
import { Skeleton } from "boneyard-js/react";
import { useTranslation } from "react-i18next";
import { useEffect, useId, useRef } from "react";
import type { RentalProperty } from "../../types";
import {
  useRentalBusy,
  useRentalRecord,
} from "../../infrastructure/useServices";
import { formatRentalAmount } from "../../utils/money";
import { PreviewHeader, PreviewStack, PreviewTitle, DetailList, DatePair, AmountRow } from "./styles";
type Props = {
  property: RentalProperty;
  id: string;
  onClose: () => void;
  onOpen: (id: string) => void;
  onPayment?: (id: string) => void;
  onTurnover: (id: string) => void;
};
export default function ReservationPreview({
  property,
  id,
  onClose,
  onOpen,
  onPayment,
  onTurnover,
}: Props) {
  const { t, i18n } = useTranslation();
  const headingId = useId();
  const query = useRentalRecord("reservations", property.id, id);
  const commandBusy = useRentalBusy(property.id);
  const busy = commandBusy || query.isFetching;
  const row = query.data;
  const closeButton = useRef<HTMLButtonElement | null>(null);
  const focused = useRef(false);
  useEffect(() => {
    if (!commandBusy && !focused.current) {
      closeButton.current?.focus();
      focused.current = true;
    }
  }, [commandBusy]);
  return (
    <PreviewStack
      role="region"
      aria-labelledby={headingId}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !commandBusy && !event.defaultPrevented) {
          event.preventDefault();
          event.stopPropagation();
          onClose();
        }
      }}
    >
      <PreviewHeader>
        <Typography id={headingId} variant="overline">
          {t("rental:reservation_detail")}
        </Typography>
        <IconButton
          ref={closeButton}
          disabled={commandBusy}
          onClick={onClose}
          aria-label={t("rental:close")}
        >
          <CloseOutlined />
        </IconButton>
      </PreviewHeader>
      {query.isFetching && !query.isLoading && (
        <LinearProgress sx={{ height: 2 }} />
      )}
      {query.isError && (
        <Alert
          severity="error"
          action={
            <Button disabled={busy} onClick={() => query.refetch()}>
              {t("rental:retry")}
            </Button>
          }
        >
          {t("rental:load_error")}
        </Alert>
      )}
      <Skeleton loading={query.isLoading} fallback={<Box aria-hidden="true" sx={{ minHeight: 275 }} />}>
        <PreviewStack>
          {row && (
            <>
              <PreviewTitle as="h3">
                {row.guest_name}
              </PreviewTitle>
              <Chip
                sx={{ alignSelf: "start" }}
                label={t(`rental:status_${row.status}`)}
              />
              <DatePair>
                <div>
                  <Typography component="dt" variant="body2" color="text.secondary">
                    {t("rental:check_in_on")}
                  </Typography>
                  <Typography component="dd">
                    <time dateTime={`${row.check_in_on}T${row.check_in_time}`}>
                      {row.check_in_on} · {row.check_in_time}
                    </time>
                  </Typography>
                </div>
                <div>
                  <Typography component="dt" variant="body2" color="text.secondary">
                    {t("rental:check_out_on")}
                  </Typography>
                  <Typography component="dd">
                    <time dateTime={`${row.check_out_on}T${row.check_out_time}`}>
                      {row.check_out_on} · {row.check_out_time}
                    </time>
                  </Typography>
                </div>
              </DatePair>
              <Typography variant="caption" color="text.secondary">
                {t("rental:nights_count", { count: row.nights })} ·{" "}
                {property.timezone}
              </Typography>
              <DetailList>
                {([
                  "balance_due_amount",
                  "expected_amount",
                  "received_amount",
                  "refund_due_amount",
                ] as const).map((field) => (
                  <AmountRow key={field}>
                    <Typography component="dt" variant="body2">
                      {t(`rental:${field}`)}
                    </Typography>
                    <Typography component="dd">
                      {formatRentalAmount(row[field], i18n.language)}
                    </Typography>
                  </AmountRow>
                ))}
              </DetailList>
              <Typography color="text.secondary" variant="body2">
                {t(`rental:channel_${row.channel}`)} · {t("rental:guests_count")} {row.guests_count}
              </Typography>
              <Button
                fullWidth
                variant="contained"
                disabled={busy || query.isError}
                onClick={() => onOpen(id)}
              >
                {t("rental:calendar_full_detail")}
              </Button>
              {onPayment && (
                <Button
                  fullWidth
                  variant="outlined"
                  disabled={
                    busy ||
                    query.isError ||
                    BigInt(row.balance_due_amount) <= 0n ||
                    row.status === "cancelled"
                  }
                  onClick={() => onPayment(id)}
                >
                  {t("rental:calendar_register_payment")}
                </Button>
              )}
              {row.turnover_id && (
                <Button
                  fullWidth
                  disabled={busy || query.isError}
                  onClick={() => onTurnover(row.turnover_id!)}
                >
                  {t("rental:preparation")}
                </Button>
              )}
            </>
          )}
          {!row && !query.isLoading && !query.isError && (
            <Alert severity="info">{t("rental:not_found")}</Alert>
          )}
        </PreviewStack>
      </Skeleton>
    </PreviewStack>
  );
}
