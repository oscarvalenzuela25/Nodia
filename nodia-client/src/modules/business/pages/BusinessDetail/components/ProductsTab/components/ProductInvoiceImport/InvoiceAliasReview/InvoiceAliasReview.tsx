import { useId, useState } from "react";
import { Box, Button, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import BaseModal from "../../../../../../../../../components/BaseModal";
import ProductAliasInput from "../../../../../../../components/ProductAliasInput";
import { productAliasFits, resolveProductAlias } from "../../../../../../../infrastructure/productAliases";
import { ReviewDialogActions } from "../invoiceReviewDialogStyles";
import { Content } from "./styles";

interface Props {
  name: string;
  alias: string | null | undefined;
  disabled: boolean;
  onApply: (alias: string) => boolean;
  onClose: () => void;
}

/** A local human review; applying never changes the extracted name or writes HTTP. */
export default function InvoiceAliasReview({ name, alias, disabled, onApply, onClose }: Props) {
  const { t } = useTranslation();
  const formId = useId();
  const [value, setValue] = useState(alias ?? "");
  const [useName, setUseName] = useState(Boolean(alias?.trim()) && alias?.trim() === name.trim());
  const resolved = resolveProductAlias(name, value, useName) ?? "";
  const tooLong = !productAliasFits(resolved);
  const invalid = !resolved || tooLong;
  const apply = () => { if (!disabled && !invalid && onApply(resolved)) onClose(); };
  return <BaseModal open title={t("business:invoice_alias_review_title")} subtitle={t("business:invoice_alias_review_description")}
    size="sm" onClose={() => { if (!disabled) onClose(); }} showCloseButton={!disabled}
    actions={<ReviewDialogActions>
      <Button variant="outlined" disabled={disabled} onClick={onClose}>{t("core:cancel")}</Button>
      <Button type="submit" form={formId} variant="contained" data-testid="save-invoice-alias" disabled={disabled || invalid}>
        {t("business:invoice_alias_save")}
      </Button>
    </ReviewDialogActions>}>
    <Content id={formId} onSubmit={event => { event.preventDefault(); apply(); }}>
      <Box sx={{ borderBottom: 1, borderColor: "divider", pb: 1.5 }}>
        <Typography variant="caption" color="text.secondary">{t("business:invoice_alias_original_name")}</Typography>
        <Typography variant="body2" sx={{ overflowWrap: "anywhere", fontWeight: 600 }}>{name}</Typography>
      </Box>
      <ProductAliasInput id="invoice-alias" name={name} value={value} useName={useName} onChange={setValue} onUseNameChange={setUseName} autoFocus
        disabled={disabled} required error={tooLong} helperText={t(tooLong ? "business:product_alias_invalid" : "business:invoice_alias_required")} />
    </Content>
  </BaseModal>;
}
