import AddOutlined from "@mui/icons-material/AddOutlined";
import { Alert, Button, Chip, Stack, Typography } from "@mui/material";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import BaseModal from "../../../../../../components/BaseModal";
import { StoreActionDialog } from "./StoreActionDialog";
import { StoreLoading, StoreReadFeedback } from "./StoreReadFeedback";
import { publishAttributesCommand } from "./infrastructure/organizationServices";
import { isEcommerceAccessError } from "./infrastructure/services";
import { useAttributes } from "./infrastructure/useOrganizationServices";
import { ecommerceKeys } from "./infrastructure/useServices";
import { maxAttributeDefinitions } from "./organizationSchemas";
import type { AttributesSummary } from "./organizationSchemas";
import type { OrganizationPanelProps } from "./OrganizationView";
import { CardActions, CategoryCard } from "./styles";

type Selection = { id: string } | { create: true };

export function AttributesPanel({ scope, busy, writable, publishWritable }: OrganizationPanelProps) {
  const { t } = useTranslation("business");
  const client = useQueryClient();
  const query = useAttributes(scope);
  const denied = isEcommerceAccessError(query.error);
  const organization = denied ? undefined : query.data;
  const disabled = busy || denied || query.isFetching || query.isError;
  const [target, setTarget] = useState<Selection>();
  const [confirm, setConfirm] = useState<AttributesSummary>();

  const close = () => { setTarget(undefined); setConfirm(undefined); };
  const saved = (result: AttributesSummary) => {
    client.setQueryData<AttributesSummary>(ecommerceKeys.attributes(scope), previous =>
      previous && BigInt(previous.draftVersion) > BigInt(result.draftVersion) ? previous : result);
    void client.invalidateQueries({ queryKey: ecommerceKeys.attributes(scope) });
    close();
  };
  const canPublish = organization && organization.draftVersion !== "0"
    && organization.draftVersion !== organization.publishedVersion;
  return (
    <Stack spacing={2} aria-busy={query.isFetching}>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}
        sx={{ alignItems: { sm: "center" }, justifyContent: "space-between" }}>
        <Typography variant="h6" component="h3">{t("business:ecommerce.attributes")}</Typography>
        <CardActions>
          {writable && <Button variant="contained" startIcon={<AddOutlined />}
            disabled={disabled || !organization || organization.definitions.length >= maxAttributeDefinitions}
            onClick={() => setTarget({ create: true })}>
            {t("business:ecommerce.attribute_create")}
          </Button>}
          {publishWritable && <Button variant="outlined" disabled={disabled || !canPublish}
            onClick={() => { if (organization) setConfirm(organization); }}>
            {t("business:ecommerce.attribute_publish")}
          </Button>}
        </CardActions>
      </Stack>
      <StoreReadFeedback error={query.error} loading={query.isLoading} fetching={query.isFetching} retry={query.refetch} />
      {organization && <>
        <Typography variant="body2" color="text.secondary">
          {t(organization.publishedVersion ? "business:ecommerce.attribute_versions" : "business:ecommerce.attribute_versions_draft",
            { draft: organization.draftVersion, publication: organization.publishedVersion })}
        </Typography>
        {organization.definitions.length === 0 && <Alert severity="info">{t("business:ecommerce.attribute_no_definitions")}</Alert>}
        {organization.definitions.map(item => (
          <CategoryCard key={item.id} variant="outlined">
            <Stack spacing={1}>
              <Stack spacing={0.5}>
                <Typography sx={{ fontWeight: 600 }}>{item.label}</Typography>
                <Typography variant="body2" color="text.secondary">{item.key}</Typography>
              </Stack>
              <Stack direction="row" useFlexGap spacing={0.75} sx={{ flexWrap: "wrap" }}>
                <Chip size="small" label={t("business:ecommerce.attribute_type." + item.type)} />
                <Chip size="small" label={t("business:ecommerce.attribute_scope." + item.scope)} />
                <Chip size="small" label={t(item.isVisible ? "business:ecommerce.attribute_visible" : "business:ecommerce.attribute_internal")} />
                {item.isFilterable && <Chip size="small" color="info" label={t("business:ecommerce.attribute_filterable")} />}
              </Stack>
            </Stack>
            {writable && <CardActions>
              <Button variant="outlined" disabled={disabled} onClick={() => setTarget({ id: item.id })}
                aria-label={t("business:ecommerce.named_action", { action: t("business:ecommerce.attribute_edit"), name: item.label })}>
                {t("business:ecommerce.attribute_edit")}
              </Button>
            </CardActions>}
          </CategoryCard>
        ))}
        {target && <AttributeDefinitionsEntry scope={scope} initial={organization} selection={target}
          disabled={disabled || !writable} onClose={close} onSaved={saved} onReview={async () => {
            const result = await query.refetch();
            return result.isError ? undefined : result.data;
          }} />}
        {confirm && <StoreActionDialog scope={scope} disabled={disabled} title={t("business:ecommerce.attribute_publish")}
          message={t("business:ecommerce.attribute_publish_confirm", {
            version: confirm.draftVersion, count: confirm.definitions.filter(item => item.isVisible).length,
          })} confirmText={t("business:ecommerce.attribute_publish")}
          command={() => publishAttributesCommand(scope, confirm.draftVersion)} successMessage="business:ecommerce.attribute_published"
          onClose={close} onSaved={saved} onReviewCurrent={() => { void query.refetch(); }} />}
      </>}
    </Stack>
  );
}

function AttributeDefinitionsEntry(props: {
  scope: OrganizationPanelProps["scope"];
  initial: AttributesSummary;
  selection: Selection;
  disabled: boolean;
  onClose: () => void;
  onSaved: (summary: AttributesSummary) => void;
  onReview: () => Promise<AttributesSummary | undefined>;
}) {
  const { t } = useTranslation("business");
  const entry = useQuery({
    queryKey: ["business-ecommerce-view-code", "attributes-editor"],
    queryFn: async ({ signal }) => {
      const { AttributeDefinitionsEditor } = await import("./AttributeDefinitionsEditor");
      signal.throwIfAborted();
      return AttributeDefinitionsEditor;
    },
    staleTime: Infinity, gcTime: Infinity, retry: false, networkMode: "always",
  });
  const Editor = entry.data;
  return Editor ? <Editor {...props} /> : (
    <BaseModal open title={t("business:ecommerce.attributes")} onClose={props.onClose}>
      {entry.error ? <StoreReadFeedback error={entry.error} loading={false} fetching={entry.isFetching} retry={entry.refetch} />
        : <StoreLoading />}
    </BaseModal>
  );
}
