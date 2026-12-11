import { LinearProgress } from "@mui/material";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import BaseModal from "../../../../components/BaseModal";
import QueryErrorAlert from "../../../../components/QueryErrorAlert";
import type { ProductDetailScope } from "./infrastructure/useServices";

export default function CategoryAssignmentEntry({ scope, onClose }: { scope: ProductDetailScope; onClose: () => void }) {
  const { t } = useTranslation("product");
  const code = useQuery({
    queryKey: ["product-category-assignment-code"],
    queryFn: async ({ signal }) => {
      const editor = await import("./CategoryAssignmentEditor");
      signal.throwIfAborted();
      return editor;
    },
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
    networkMode: "always",
  });

  if (code.data) {
    const Editor = code.data.default;
    return <Editor scope={scope} onClose={onClose} />;
  }
  return (
    <BaseModal open title={t("product:category_assignment.action")} onClose={onClose}>
      {code.errorUpdatedAt > 0 ? (
        <QueryErrorAlert isError isFetching={code.isFetching} onRetry={code.refetch} />
      ) : <LinearProgress aria-label={t("product:category_assignment.loading")} />}
    </BaseModal>
  );
}
