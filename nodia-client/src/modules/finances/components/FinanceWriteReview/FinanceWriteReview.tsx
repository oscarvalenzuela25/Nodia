import { useEffect, useRef } from "react";
import { Button } from "@mui/material";
import { useTranslation } from "react-i18next";
import { getHttpErrorMessage } from "../../../../config/httpFeedback";
import { financeLocalErrorKey } from "../../infrastructure/financeDemoFeedback";
import { ReviewAlert } from "./styles";

type Props = {
  uncertain: boolean;
  error?: unknown;
  busy: boolean;
  formId?: string;
  onReview: () => Promise<void>;
};
export default function FinanceWriteReview({
  uncertain,
  error,
  busy,
  formId,
  onReview,
}: Props) {
  const { t } = useTranslation();
  const reviewTrigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const trigger = reviewTrigger.current;
    if (busy || !trigger) return;
    reviewTrigger.current = null;

    const doc = trigger.ownerDocument;
    const form = formId ? doc.getElementById(formId) : null;
    const active = doc.activeElement;
    if (active !== trigger && active !== doc.body && active !== form?.closest('[role="dialog"]')) return;

    const target = uncertain
      ? trigger
      : form?.querySelector<HTMLElement>("input:not([disabled]), button:not([disabled])");
    target?.focus({ preventScroll: true });
  }, [busy, formId, uncertain]);

  const key = financeLocalErrorKey(error);
  if (error && !uncertain)
    return <ReviewAlert severity="error">{key ? t(key) : getHttpErrorMessage(error)}</ReviewAlert>;
  if (!uncertain) return null;
  return (
    <ReviewAlert
      severity="info"
      action={
        <Button
          disabled={busy}
          variant="outlined"
          onClick={(event) => {
            reviewTrigger.current = event.currentTarget;
            void onReview().catch(() => undefined);
          }}
        >
          {t("finance:review_result")}
        </Button>
      }
    >
      {t("finance:review_before_retry")}
    </ReviewAlert>
  );
}
