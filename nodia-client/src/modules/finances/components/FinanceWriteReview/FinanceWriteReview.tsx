import { Button } from "@mui/material";
import { useTranslation } from "react-i18next";
import { financeLocalErrorKey } from "../../infrastructure/financeDemoFeedback";
import { ReviewAlert } from "./styles";

type Props = {
  uncertain: boolean;
  error?: unknown;
  busy: boolean;
  onReview: () => Promise<void>;
};
export default function FinanceWriteReview({
  uncertain,
  error,
  busy,
  onReview,
}: Props) {
  const { t } = useTranslation();
  const key = financeLocalErrorKey(error);
  if (key) return <ReviewAlert severity="error">{t(key)}</ReviewAlert>;
  if (!uncertain) return null;
  return (
    <ReviewAlert
      severity="info"
      action={
        <Button
          disabled={busy}
          onClick={() => {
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
