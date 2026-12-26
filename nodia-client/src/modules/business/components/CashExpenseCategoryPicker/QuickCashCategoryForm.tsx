import { useId, type ReactNode } from "react";
import { Button } from "@mui/material";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslation } from "react-i18next";
import { CashCategoryFields } from "../../pages/BusinessDetail/components/CashTab/CashEditors/CashEditorFields";
import { CashMutationFeedback } from "../../pages/BusinessDetail/components/CashTab/CashEditors/CashMutationFeedback";
import { useCashCommandFocus } from "../../pages/BusinessDetail/components/CashTab/CashEditors/useCashCommandFocus";
import { categoryFields, type CategoryFields } from "../../pages/BusinessDetail/components/CashTab/CashEditors/fields";
import type { CashCategory, CashMutationOutcome, CashScope } from "../../infrastructure/cashTypes";
import { useCashMutation } from "../../infrastructure/useCashServices";
import { QuickCategoryFields } from "./styles";

interface QuickCategoryView {
  content: ReactNode;
  actions: ReactNode;
  locked: boolean;
  onClose: () => void;
}

interface Props {
  scope: CashScope;
  onCreated: (category: CashCategory) => void;
  onCancel: () => void;
  children: (view: QuickCategoryView) => ReactNode;
}

export function QuickCashCategoryForm({ scope, onCreated, onCancel, children }: Props) {
  const { t } = useTranslation(["core", "business"]);
  const formId = useId();
  const form = useForm<CategoryFields>({
    resolver: zodResolver(categoryFields),
    defaultValues: { name: "", description: "", is_active: true },
  });
  const mutation = useCashMutation(scope);
  const rememberFocus = useCashCommandFocus(mutation.busy);
  const locked = mutation.busy || mutation.pending;
  const onClose = () => { if (!locked) onCancel(); };
  const apply = (outcome: CashMutationOutcome | undefined) => {
    if (outcome?.status === "committed" && outcome.operation === "category_create") {
      onCreated(outcome.result.category);
    }
  };
  const save = form.handleSubmit(async (fields) => {
    if (locked) return;
    rememberFocus();
    apply(await mutation.submit({ operation: "category_create", fields }));
  });

  return children({
    locked,
    onClose,
    content: (
      <QuickCategoryFields id={formId} noValidate onSubmit={(event) => { void save(event); }}>
        <CashMutationFeedback
          outcome={mutation.outcome}
          operationLabel={t("business:cash.category_add")}
        />
        <CashCategoryFields control={form.control} disabled={locked} hideActivity />
      </QuickCategoryFields>
    ),
    actions: (
      <>
        <Button variant="outlined" disabled={locked} onClick={onClose} sx={{ minHeight: 44 }}>{t("core:cancel")}</Button>
        <Button
          variant="contained"
          type={mutation.pending ? "button" : "submit"}
          form={formId}
          disabled={mutation.busy}
          sx={{ minHeight: 44 }}
          onClick={mutation.pending ? () => {
            rememberFocus();
            void mutation.retry().then(apply);
          } : undefined}
        >
          {t("core:save")}
        </Button>
      </>
    ),
  });
}
