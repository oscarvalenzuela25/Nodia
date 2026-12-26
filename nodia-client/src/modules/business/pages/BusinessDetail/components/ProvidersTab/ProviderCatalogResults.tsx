import { Box, Button, IconButton, Table, TableBody, TableCell, TableHead, TableRow, Typography } from "@mui/material";
import ContactsOutlined from "@mui/icons-material/ContactsOutlined";
import InfoOutlined from "@mui/icons-material/InfoOutlined";
import MoreVertOutlined from "@mui/icons-material/MoreVertOutlined";
import { useTranslation } from "react-i18next";
import { compactTableColors } from "@nodia/ui-preferences/theme";
import type { MouseEvent } from "react";
import { CatalogTableScroll } from "../../../../../generalSettings/catalogStyles";
import { ProviderMobileCard } from "../../../../components/BusinessMobileCards/BusinessMobileCards";
import { providerInvoiceFields, readProviderInvoiceField } from "../../../../infrastructure/providerInvoiceFields";
import type { ProviderEntity } from "../../../../infrastructure/types";
import { StatusDot } from "../../styles";

type Props = {
  providers: ProviderEntity[];
  mobile: boolean;
  disabled: boolean;
  loadingContactId: string | null;
  triggerId: (provider: ProviderEntity, action: "contacts" | "menu") => string;
  menuId: string;
  openMenuProviderId?: string;
  onContacts: (provider: ProviderEntity) => void;
  onMenu: (event: MouseEvent<HTMLButtonElement>, provider: ProviderEntity) => void;
};

function InvoiceMappings({ provider }: { provider: ProviderEntity }) {
  const { t } = useTranslation("business");
  return <Box sx={{ display: "grid", gap: 0.75, minWidth: 180 }}>
    {providerInvoiceFields.map((key) => {
      const { value, instructions } = readProviderInvoiceField(provider.fields?.[key]);
      const label = t(`provider_col_${key}`);
      const testId = `provider-field-${key.replaceAll("_", "-")}-${provider.id}`;
      return <Box key={key} data-testid={testId}>
        <Typography variant="body2" component="div" sx={{ overflowWrap: "anywhere" }}>
          <Box component="span" sx={{ fontWeight: 600 }}>{label}:</Box>{" "}
          {value || t("no_info")}
        </Typography>
        {instructions && <Box component="details" sx={{ color: "text.secondary", overflowWrap: "anywhere" }}>
          <Box component="summary" data-testid={`${testId}-instructions`}
            sx={{ cursor: "pointer", width: "fit-content", px: 0.5, py: 0.75, fontSize: "0.8125rem" }}>
            <InfoOutlined sx={{ fontSize: 15, verticalAlign: "text-bottom", mr: 0.5 }} />
            {t("pos.field_help_label", { field: label })}
          </Box>
          <Typography variant="body2" sx={{ px: 0.5 }}>{instructions}</Typography>
        </Box>}
      </Box>;
    })}
  </Box>;
}

export default function ProviderCatalogResults({
  providers, mobile, disabled, loadingContactId, triggerId, menuId, openMenuProviderId,
  onContacts, onMenu,
}: Props) {
  const { t } = useTranslation(["business", "core", "layout", "provider_contacts"]);
  const actions = (provider: ProviderEntity) => <IconButton
    id={triggerId(provider, "menu")} disabled={disabled} sx={{ width: 44, height: 44 }}
    data-testid={`provider-actions-btn-${provider.id}`}
    aria-label={t("layout:mobile_cards.actions", { name: provider.name })}
    aria-haspopup="menu"
    aria-expanded={provider.id === openMenuProviderId}
    aria-controls={provider.id === openMenuProviderId ? menuId : undefined}
    onClick={(event) => onMenu(event, provider)}
  >
    <MoreVertOutlined fontSize="small" />
  </IconButton>;
  if (mobile) return <Box>
    {providers.map((provider) => <ProviderMobileCard
      key={provider.id}
      provider={provider}
      disabled={disabled}
      onContacts={onContacts}
      actionsTrigger={actions(provider)}
      contactsTriggerId={triggerId(provider, "contacts")}
      contactsLoading={loadingContactId === provider.id}
    />)}
  </Box>;

  const hasMappings = providers.some((provider) => provider.use_ocr === true);
  return <CatalogTableScroll tabIndex={0} role="region" aria-label={t("business:providers_results_label")}
    sx={theme => ({
      "& .MuiTableCell-root[data-provider-actions]": {
        position: "sticky", insetInlineEnd: 0, zIndex: 1,
        backgroundColor: compactTableColors(theme).surface,
        borderInlineStart: 1, borderColor: "divider", minWidth: 88, whiteSpace: "nowrap",
        "&.MuiTableCell-head": { backgroundColor: compactTableColors(theme).header },
      },
    })}>
    <Table>
      <TableHead>
        <TableRow>
          <TableCell>{t("business:provider_name")}</TableCell>
          <TableCell width={100}>{t("business:provider_id")}</TableCell>
          <TableCell align="right" width={110}>{t("business:provider_tax")}</TableCell>
          {hasMappings && <TableCell>{t("business:provider_fields_label")}</TableCell>}
          <TableCell align="right" width={80} data-provider-actions>{t("core:actions")}</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {providers.map((provider) => <TableRow key={provider.id} hover data-testid={`provider-row-${provider.id}`}>
          <TableCell sx={{ minWidth: 210 }}>
            <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: 1 }}>
              <Typography component="h3" sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>{provider.name}</Typography>
              <Box sx={{ display: "inline-flex", gap: 0.75, alignItems: "center", color: "text.secondary" }}>
                <StatusDot active={provider.is_active} />
                <Typography variant="body2">{t(provider.is_active ? "business:status_active" : "business:status_inactive")}</Typography>
              </Box>
            </Box>
            <Button
              id={triggerId(provider, "contacts")}
              startIcon={<ContactsOutlined fontSize="small" />}
              loading={loadingContactId === provider.id}
              disabled={disabled}
              onClick={() => onContacts(provider)}
              data-testid={`provider-contacts-${provider.id}`}
              sx={{ mt: 0.5, minHeight: 44 }}
            >
              {t("provider_contacts:contacts")}
            </Button>
          </TableCell>
          <TableCell sx={{ color: "text.secondary", fontVariantNumeric: "tabular-nums" }}>{provider.id}</TableCell>
          <TableCell align="right">
            <Typography component="span" variant="body2" sx={{ fontWeight: 600, fontVariantNumeric: "tabular-nums" }}
              data-testid={`provider-tax-chip-${provider.id}`}>
              {provider.tax ?? 19}%
            </Typography>
          </TableCell>
          {hasMappings && <TableCell data-testid={`provider-fields-cell-${provider.id}`}>
            {provider.use_ocr === true ? <InvoiceMappings provider={provider} /> : "—"}
          </TableCell>}
          <TableCell align="right" data-provider-actions>{actions(provider)}</TableCell>
        </TableRow>)}
      </TableBody>
    </Table>
  </CatalogTableScroll>;
}
