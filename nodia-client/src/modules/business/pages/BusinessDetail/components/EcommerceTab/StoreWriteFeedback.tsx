import { Alert } from "@mui/material";
import { useTranslation } from "react-i18next";

export function StoreWriteFeedback({ message, uncertain }: { message?: string; uncertain: boolean }) {
  const { t } = useTranslation("business");
  if (!message) return null;
  return (
    <Alert severity={uncertain ? "warning" : "error"}>
      {uncertain ? t("business:ecommerce.uncertain_write") : message}
    </Alert>
  );
}
