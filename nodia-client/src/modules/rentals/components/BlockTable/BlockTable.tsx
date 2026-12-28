import { useState } from "react";
import { Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import RentalFilters from "../RentalFilters";
import type { RentalBlock, RentalProperty, RentalQuery } from "../../types";
import { useRentalList, useRentalBusy } from "../../infrastructure/useServices";
import { formatRentalInstant } from "../../utils/dates";
import RentalTable from "../RentalTable";
import MobileRecordCard from "../../../../components/MobileRecordCard";
import { Wrapper } from "./styles";
export type BlockTableProps = {
  property: RentalProperty;
  onEdit: (block: RentalBlock) => void;
  onCreate: () => void;
};
export default function BlockTable({
  property,
  onEdit,
  onCreate,
}: BlockTableProps) {
  const { t, i18n } = useTranslation();
  const [params, setParams] = useState<RentalQuery>({
    page: 1,
    limit: 10,
    active: "active",
  });
  const page = params.page ?? 1,
    limit = params.limit ?? 10,
    search = params.q?.reason_cont ?? "";
  const update = (changes: Partial<RentalQuery>) =>
    setParams((previous) => ({ ...previous, ...changes }));
  const query = useRentalList("blocks", property.id, params);
  const busy = useRentalBusy(property.id);
  return (
    <Wrapper>
      <RentalTable
        filters={
          <RentalFilters
            resource="blocks"
            property={property}
            query={params}
            onApply={setParams}
            disabled={busy}
          />
        }
        renderMobileRow={(r, cardBusy, actions) => (
          <MobileRecordCard
            title={r.reason}
            status={t(r.is_active ? "rental:active" : "rental:inactive")}
            disabled={cardBusy}
            actions={actions}
            primaryAction={actions[0]}
            fields={[
              {
                key: "start",
                label: t("rental:starts_at"),
                value: formatRentalInstant(
                  r.starts_at,
                  property.timezone,
                  i18n.language,
                ),
                fullWidth: true,
              },
              {
                key: "end",
                label: t("rental:ends_at"),
                value: formatRentalInstant(
                  r.ends_at,
                  property.timezone,
                  i18n.language,
                ),
                fullWidth: true,
              },
            ]}
          />
        )}
        title={t("rental:manage_blocks")}
        hideTitle
        busy={busy}
        rows={query.data?.data ?? []}
        query={query}
        meta={query.data?.meta}
        page={page}
        limit={limit}
        onPageChange={(value) => update({ page: value })}
        onLimitChange={(value) => update({ page: 1, limit: value })}
        search={search}
        onSearchChange={(value) =>
          update({ page: 1, q: value ? { reason_cont: value } : undefined })
        }
        onCreate={property.is_active ? onCreate : undefined}
        columns={[
          {
            key: "reason",
            label: t("rental:reason"),
            render: (r) => (
              <Typography component="span" sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>
                {r.reason}
              </Typography>
            ),
          },
          {
            key: "start",
            label: t("rental:starts_at"),
            render: (r) =>
              <time dateTime={r.starts_at}>
                {formatRentalInstant(r.starts_at, property.timezone, i18n.language)}
              </time>,
          },
          {
            key: "end",
            label: t("rental:ends_at"),
            render: (r) =>
              <time dateTime={r.ends_at}>
                {formatRentalInstant(r.ends_at, property.timezone, i18n.language)}
              </time>,
          },
          {
            key: "active",
            label: t("rental:active"),
            render: (r) => t(r.is_active ? "rental:active" : "rental:inactive"),
          },
        ]}
        actions={(r) => [
          { key: "edit", label: t("rental:edit"), onClick: () => onEdit(r) },
        ]}
      />
    </Wrapper>
  );
}
