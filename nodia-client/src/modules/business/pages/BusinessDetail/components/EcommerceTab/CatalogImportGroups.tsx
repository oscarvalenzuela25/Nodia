import { Alert, Box, Button, Checkbox, Chip, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  Typography, useMediaQuery, useTheme } from "@mui/material";
import { useTranslation } from "react-i18next";
import MobileRecordCard from "../../../../../../components/MobileRecordCard";
import SelectSingleInput from "../../../../../../components/inputs/SelectSingleInput";
import { canSelectImportGroup, catalogGroupState } from "./catalogTransferSchemas";
import type { CatalogGroupState, CatalogTransferGroup, CatalogTransferIssue, CatalogTransferSummary } from "./catalogTransferSchemas";
import { isEcommerceAccessError } from "./infrastructure/services";
import type { useCatalogImportGroups } from "./infrastructure/useCatalogTransferServices";
import { StoreReadFeedback } from "./StoreReadFeedback";
import { CardActions, TableResults } from "./styles";

export function CatalogImportIssues({ issues }: { issues: readonly CatalogTransferIssue[] }) {
  const { t } = useTranslation("business");
  if (!issues.length) return null;
  return (
    <Box component="ul" sx={{ pl: 2, my: 0, overflowWrap: "anywhere" }}>
      {issues.map((issue, index) => {
        const description = t(`business:ecommerce.transfer_issues.${issue.code}`, {
          defaultValue: t("business:ecommerce.transfer_issue_unknown", { code: issue.code }),
        });
        return <Typography component="li" variant="body2" key={index}>
          {issue.line ? t("business:ecommerce.transfer_issue_row", { row: issue.line, description }) : description}
          {issue.field && <Typography component="span" variant="caption" color="text.secondary"> ({issue.field})</Typography>}
        </Typography>;
      })}
    </Box>
  );
}

function GroupNotes({ group }: { group: CatalogTransferGroup }) {
  const { t } = useTranslation("business");
  return (
    <Stack spacing={0.5}>
      {group.issues.length > 0 && (
        <Box>
          <Typography variant="caption" color="error">{t("business:ecommerce.transfer_group_errors")}</Typography>
          <CatalogImportIssues issues={group.issues} />
        </Box>
      )}
      {group.warnings.length > 0 && (
        <Box>
          <Typography variant="caption" color="text.secondary">{t("business:ecommerce.transfer_group_warnings")}</Typography>
          <CatalogImportIssues issues={group.warnings} />
        </Box>
      )}
    </Stack>
  );
}

type GroupsProps = {
  summary: CatalogTransferSummary;
  query: ReturnType<typeof useCatalogImportGroups>;
  filter: CatalogGroupState | undefined;
  cursors: string[];
  onFilter: (filter: CatalogGroupState | undefined) => void;
  onPage: (update: (previous: string[]) => string[]) => void;
  busy: boolean;
  canConfirm: boolean;
  selectionFull: boolean;
  selected: ReadonlyMap<string, string> | undefined;
  onToggle: (group: CatalogTransferGroup, selected: boolean) => void;
};

export function CatalogImportGroups({
  summary, query, filter, cursors, onFilter, onPage, busy, canConfirm, selectionFull, selected, onToggle,
}: GroupsProps) {
  const { t } = useTranslation("business");
  const { breakpoints } = useTheme();
  const mobile = useMediaQuery(breakpoints.down("sm"));
  const denied = isEcommerceAccessError(query.error);
  const data = denied ? undefined : query.data;
  const blocked = busy || denied || query.isFetching || query.isPlaceholderData;

  const status = (group: CatalogTransferGroup) => <Chip size="small"
    label={t(`business:ecommerce.transfer_group_state.${group.state}`)}
    color={group.state === "error" ? "error" : group.state === "conflict" ? "warning" : group.state === "committed" ? "success" : "default"} />;
  const title = (group: CatalogTransferGroup) => group.title || group.slug || group.key;
  const lines = (group: CatalogTransferGroup) => group.sourceLines.join(", ");
  const skus = (group: CatalogTransferGroup) => group.skus.length > 0 ? (
    <Box component="ul" sx={{ m: 0, pl: 2, overflowWrap: "anywhere" }}>
      {group.skus.map((sku, index) => {
        const reference = sku.skuCode || (sku.productId
          ? t("business:ecommerce.sku_reference", { id: sku.productId }) : sku.key);
        const options = sku.options?.map(option => t("business:ecommerce.transfer_variant_option", option)).join(" / ");
        return <li key={index}>
          {sku.name ? t("business:ecommerce.sku_picker_label", { name: sku.name, reference }) : reference}
          {options && <Typography component="span" variant="caption" color="text.secondary" sx={{ display: "block" }}>
            {options}
          </Typography>}
        </li>;
      })}
    </Box>
  ) : "—";
  const checkbox = (group: CatalogTransferGroup) => {
    const checked = selected?.has(group.key) ?? false;
    if (!canConfirm || !canSelectImportGroup(group, summary.state)) return undefined;
    return <Checkbox checked={checked} disabled={blocked || (selectionFull && !checked)}
      sx={{ minWidth: 44, minHeight: 44 }}
      slotProps={{ input: { "aria-label": t("business:ecommerce.transfer_select_group", { title: title(group), key: group.key }) } }}
      onChange={event => onToggle(group, event.target.checked)} />;
  };

  return (
    <Stack spacing={2} aria-busy={query.isFetching} sx={{ minWidth: 0 }}>
      <Typography component="h4" variant="subtitle1" sx={{ fontWeight: 600 }}>{t("business:ecommerce.transfer_groups")}</Typography>
      <Box sx={{ maxWidth: { sm: 320 } }}>
        <SelectSingleInput label={t("business:ecommerce.transfer_group_filter")} searchable={false} clearable={false}
          disabled={blocked} value={filter ?? "all"} options={[
            { value: "all", label: t("business:ecommerce.transfer_all_states") },
            ...catalogGroupState.options.map(value => ({ value, label: t(`business:ecommerce.transfer_group_state.${value}`) })),
          ]} onChange={value => {
            const next = catalogGroupState.safeParse(value);
            onFilter(next.success ? next.data : undefined);
          }} />
      </Box>
      <StoreReadFeedback error={query.error} loading={query.isLoading} fetching={query.isFetching} retry={query.refetch} />
      {data?.items.length === 0 && <Alert severity="info">{t("business:ecommerce.transfer_groups_empty")}</Alert>}
      <TableResults>
        {data && data.items.length > 0 && (mobile ? (
          <Stack spacing={1.5}>
            {data.items.map(group => (
              <MobileRecordCard key={group.key} title={title(group)} status={status(group)} leadingAction={checkbox(group)}
                disabled={blocked} fields={[
                  { key: "rows", label: t("business:ecommerce.transfer_rows"), value: lines(group), fullWidth: true },
                  { key: "skus", label: t("business:ecommerce.transfer_linked_skus"), value: skus(group), fullWidth: true },
                  ...(group.issues.length || group.warnings.length ? [{
                    key: "issues", label: t("business:ecommerce.transfer_observations"),
                    value: <GroupNotes group={group} />, fullWidth: true,
                  }] : []),
                ]} />
            ))}
          </Stack>
        ) : (
          <TableContainer>
            <Table size="small" aria-label={t("business:ecommerce.transfer_groups")}>
              <TableHead>
                <TableRow>
                  {canConfirm && <TableCell padding="checkbox" sx={{ minWidth: 96, whiteSpace: "nowrap" }}>
                    {t("business:ecommerce.transfer_select")}
                  </TableCell>}
                  <TableCell>{t("business:ecommerce.transfer_listing")}</TableCell>
                  <TableCell>{t("business:ecommerce.transfer_rows")}</TableCell>
                  <TableCell>{t("business:ecommerce.transfer_linked_skus")}</TableCell>
                  <TableCell>{t("business:ecommerce.transfer_status")}</TableCell>
                  <TableCell>{t("business:ecommerce.transfer_observations")}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {data.items.map(group => (
                  <TableRow key={group.key} sx={{ "& td, & th": { verticalAlign: "top", overflowWrap: "anywhere" } }}>
                    {canConfirm && <TableCell padding="checkbox">{checkbox(group)}</TableCell>}
                    <TableCell component="th" scope="row">{title(group)}</TableCell>
                    <TableCell>{lines(group)}</TableCell>
                    <TableCell>{skus(group)}</TableCell>
                    <TableCell>{status(group)}</TableCell>
                    <TableCell><GroupNotes group={group} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        ))}
        {!denied && (cursors.length > 0 || data?.nextCursor) && (
          <CardActions sx={{ justifyContent: "flex-end" }}>
            <Button variant="outlined" disabled={blocked || !cursors.length}
              onClick={() => onPage(previous => previous.slice(0, -1))}>{t("business:ecommerce.previous")}</Button>
            <Button variant="outlined" disabled={blocked || !data?.nextCursor} onClick={() => {
              const next = data?.nextCursor;
              if (next) onPage(previous => [...previous, next]);
            }}>{t("business:ecommerce.next")}</Button>
          </CardActions>
        )}
      </TableResults>
    </Stack>
  );
}
