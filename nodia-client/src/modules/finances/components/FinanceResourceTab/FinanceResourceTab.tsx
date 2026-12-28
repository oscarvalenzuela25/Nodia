import { FinanceOwnerContext, useFinanceScopeLock } from "../../infrastructure/FinanceOwnerContext";
import { useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Button, Typography } from "@mui/material";
import { darken } from "@mui/material/styles";
import ConfirmDialog from "../../../../components/ConfirmDialog";
import FinanceTable from "../FinanceTable";
import FinanceRecordCard from "../FinanceRecordCard";
import type { FinanceCardField } from "../FinanceRecordCard";
import FinanceDeleteDialog from "../FinanceDeleteDialog";
import type { FinanceColumn } from "../FinanceTable";
import FinanceFilters from "../FinanceFilters";
import { FinanceFilterLabelsContext } from "../FinanceFilters/FinanceFilterLabelsContext";
import FinanceCatalogModal from "../FinanceCatalogModal";
import FinanceGroupModal from "../FinanceGroupModal";
import FinanceMovementModal from "../FinanceMovementModal";
import FinanceObligationModal from "../FinanceObligationModal";
import {
  useFinanceBusy,
  useFinanceList,
  useFinanceMutation,
  useFinanceRecord,
} from "../../infrastructure/useServices";
import type {
  FinanceCategoryGroup,
  FinanceMovement,
  FinanceObligation,
  FinanceQuery,
  FinanceRecordMap,
  FinanceResource,
} from "../../types";
import { formatFinanceAmount } from "../../utils/money";
import { formatFinanceDate } from "../../utils/dates";
import { ResourceContent } from "./styles";
import { financeLocalErrorKey } from "../../infrastructure/financeDemoFeedback";

export interface FinanceResourceTabProps {
  resource: FinanceResource;
  query?: FinanceQuery;
  onQueryChange?: (query: FinanceQuery) => void;
  showFilters?: boolean;
  titleKey?: string;
  headingAction?: ReactNode;
  onViewMovements?: (query: FinanceQuery) => void;
  limit?: number;
}

const CREATE_LABELS: Record<FinanceResource, string> = {
  movements: "finance:create_movement",
  obligations: "finance:create_obligation",
  categories: "finance:create_category",
  "category-groups": "finance:create_group",
};

type ModalProps<T> = {
  open: boolean;
  onClose: () => void;
  initialData?: T;
  onSaved?: () => void;
};
type ResourceViewProps<R extends FinanceResource> = Omit<
  FinanceResourceTabProps,
  "resource"
> & {
  resource: R;
  columns: FinanceColumn<FinanceRecordMap[R]>[];
  mobileFields: (record: FinanceRecordMap[R]) => FinanceCardField[];
  renderModal: (props: ModalProps<FinanceRecordMap[R]>) => ReactNode;
  canPay?: (record: FinanceRecordMap[R]) => boolean;
};

function ResourceView<R extends FinanceResource>({
  resource,
  query,
  onQueryChange,
  showFilters = true,
  titleKey,
  headingAction,
  onViewMovements,
  limit = 10,
  columns,
  mobileFields,
  renderModal,
  canPay,
}: ResourceViewProps<R>) {
  const { t } = useTranslation();
  const { demo } = useContext(FinanceOwnerContext);
  const filterLabels = useContext(FinanceFilterLabelsContext);
  const [localQuery, setLocalQuery] = useState<FinanceQuery>({ limit });
  const currentQuery: FinanceQuery = useMemo(
    () =>
      onQueryChange
        ? { active: "active", limit, ...query }
        : {
            active: "active",
            limit,
            ...query,
            ...localQuery,
            q: { ...query?.q, ...localQuery.q },
          },
    [onQueryChange, limit, query, localQuery],
  );
  const change = (next: FinanceQuery) =>
    onQueryChange ? onQueryChange(next) : setLocalQuery(next);
  const listing = useFinanceList(resource, currentQuery);
  const mutation = useFinanceMutation(resource);
  const mutationError = financeLocalErrorKey(mutation.error);
  const globalBusy = useFinanceBusy();
  const [modal, setModal] = useState<{ id?: string } | null>(null);
  const [toToggle, setToToggle] = useState<FinanceRecordMap[R] | null>(null);
  const [toDelete, setToDelete] = useState<FinanceRecordMap[R] | null>(null);
  const [payment, setPayment] = useState<FinanceObligation | null>(null);
  useFinanceScopeLock(
    Boolean(modal || toToggle || toDelete || payment) || mutation.isUncertain,
  );
  const selected = useFinanceRecord(resource, modal?.id, Boolean(modal?.id));
  const submittingToggle = useRef(false);
  const busy =
    listing.isLoading ||
    listing.isFetching ||
    globalBusy ||
    Boolean(modal?.id && (selected.isLoading || selected.isFetching));
  const validPage = Math.max(
    1,
    listing.data?.meta.total_pages ?? currentQuery.page ?? 1,
  );
  const requestedPage = currentQuery.page ?? 1;

  useEffect(() => {
    let cancelled = false;
    if (
      listing.data &&
      !listing.isPlaceholderData &&
      requestedPage > validPage
    ) {
      const next = { ...currentQuery, page: validPage };
      queueMicrotask(() => {
        if (cancelled) return;
        if (onQueryChange) onQueryChange(next);
        else setLocalQuery(next);
      });
    }
    return () => {
      cancelled = true;
    };
  }, [
    listing.data,
    listing.isPlaceholderData,
    requestedPage,
    validPage,
    currentQuery,
    onQueryChange,
  ]);

  const toggle = async () => {
    if (
      !toToggle ||
      busy ||
      mutation.isUncertain ||
      mutation.isReviewing ||
      submittingToggle.current
    )
      return;
    submittingToggle.current = true;
    try {
      await mutation.mutateAsync({
        id: toToggle.id,
        data: { is_active: !toToggle.is_active },
        ...(demo && { expectedRevision: toToggle.updated_at }),
      });
      setToToggle(null);
    } catch {
      // Mutation owns feedback; keep confirmation and its selected record for retry.
    } finally {
      submittingToggle.current = false;
    }
  };
  const reviewToggle = async () => {
    if (busy || mutation.isReviewing || submittingToggle.current) return;
    submittingToggle.current = true;
    try {
      await mutation.reviewResult();
    } catch {
      // Keep the uncertain write blocked when its follow-up read fails.
    } finally {
      submittingToggle.current = false;
    }
  };
  const search =
    typeof currentQuery.q?.name_cont === "string"
      ? currentQuery.q.name_cont
      : "";
  return (
    <ResourceContent>
      {modal?.id && selected.isError && (
        <Alert
          severity="error"
          action={
            <Button
              disabled={selected.isFetching}
              onClick={() => void selected.refetch()}
            >
              {t("finance:retry")}
            </Button>
          }
        >
          {t(financeLocalErrorKey(selected.error) ?? "finance:load_error")}
        </Alert>
      )}
      <FinanceTable
        rows={listing.data?.data ?? []}
        columns={columns}
        search={search}
        onSearchChange={(value) => {
          const q = { ...currentQuery.q };
          if (value.trim()) q.name_cont = value.trim();
          else delete q.name_cont;
          change({ ...currentQuery, q, page: 1 });
        }}
        onCreate={() => setModal({})}
        createLabelKey={CREATE_LABELS[resource]}
        layerOpen={Boolean(modal || toToggle || toDelete || payment)}
        filters={showFilters && (
          <FinanceFilters
            resource={resource}
            query={currentQuery}
            onChange={change}
            disabled={busy}
          />
        )}
        onEdit={(record) => setModal({ id: record.id })}
        onToggle={setToToggle}
        onDelete={setToDelete}
        renderMobileRow={(record, actions) => (
          <FinanceRecordCard
            record={record}
            actions={actions}
            fields={[
              ...mobileFields(record),
              { key: "id", label: t("finance:id"), value: record.id },
            ]}
          />
        )}
        onPayment={
          resource === "obligations"
            ? (record) => setPayment(record as FinanceObligation)
            : undefined
        }
        canPay={canPay}
        onViewHistory={resource === "obligations" && onViewMovements ? (record) => {
          filterLabels?.setLabels((previous) => ({
            ...previous,
            [`obligations:${record.id}`]: record.name,
          }));
          onViewMovements({ active: "all", obligation_id: record.id });
        } : undefined}
        meta={listing.data?.meta}
        page={requestedPage}
        limit={currentQuery.limit ?? limit}
        onPageChange={(page) => change({ ...currentQuery, page })}
        onLimitChange={(nextLimit) =>
          change({ ...currentQuery, limit: nextLimit, page: 1 })
        }
        isLoading={listing.isLoading && !listing.data}
        isFetching={listing.isFetching}
        isError={listing.isError}
        errorKey={financeLocalErrorKey(listing.error)}
        onRetry={() => void listing.refetch()}
        disabled={busy}
        titleKey={titleKey}
        headingAction={headingAction}
      />
      {modal &&
        (!modal.id || selected.data) &&
        renderModal({
          open: true,
          onClose: () => setModal(null),
          initialData: modal.id ? selected.data : undefined,
        })}
      {payment && (
        <FinanceMovementModal
          open
          onClose={() => setPayment(null)}
          obligation={payment}
        />
      )}
      {toDelete && (
        <FinanceDeleteDialog
          resource={resource}
          record={toDelete}
          onClose={() => setToDelete(null)}
          onDeleted={() => setToDelete(null)}
        />
      )}
      <ConfirmDialog
        open={Boolean(toToggle)}
        closeOnEscape
        autoFocusCancel
        onClose={() => {
          if (!busy && !mutation.isPending && !mutation.isReviewing) {
            if (mutationError) mutation.reset();
            setToToggle(null);
          }
        }}
        onConfirm={() =>
          void (mutation.isUncertain ? reviewToggle() : toggle())
        }
        confirmText={
          mutation.isUncertain ? t("finance:review_result") : undefined
        }
        title={t(
          toToggle?.is_active ? "finance:deactivate" : "finance:activate",
        )}
        message={t("finance:confirm_toggle", { name: toToggle?.name ?? "" })}
        isLoading={busy || mutation.isPending || mutation.isReviewing}
      >
        {mutation.isUncertain && (
          <Alert severity="warning" sx={{ mt: 2 }}>
            {t("finance:uncertain_description")}
          </Alert>
        )}
        {mutationError && <Alert severity="error" sx={{ mt: 2 }}>{t(mutationError)}</Alert>}
      </ConfirmDialog>
    </ResourceContent>
  );
}

const FinanceResourceTab = (props: FinanceResourceTabProps) => {
  const { t, i18n } = useTranslation();
  const activeColumn = {
    key: "active",
    labelKey: "finance:visibility",
    render: (record: { is_active: boolean }) => (
      t(record.is_active ? "finance:active" : "finance:inactive")
    ),
  };
  const nameColumn = {
    key: "name",
    labelKey: "finance:name",
    render: (record: { name: string }) => (
      <Typography component="span" variant="body2" sx={{ fontWeight: 600 }}>
        {record.name}
      </Typography>
    ),
  };
  const keyColumn = {
    key: "key",
    labelKey: "finance:key",
    render: (record: { key: string }) => record.key,
  };
  const createdColumn = {
    key: "created",
    labelKey: "finance:created_at",
    render: (record: { created_at: string }) =>
      formatFinanceDate(record.created_at, i18n.language),
  };
  const signedAmount = (record: FinanceMovement) => (
    <Typography
      component="strong"
      variant="inherit"
      sx={(theme) => {
        const tone = record.type === "income" ? theme.palette.success : theme.palette.error;
        return {
          color: theme.palette.mode === "dark" ? tone.light : darken(tone.dark, 0.3),
          fontWeight: 600,
          fontVariantNumeric: "tabular-nums",
        };
      }}
    >
      {formatFinanceAmount(
        record.type === "income" ? record.amount : `-${record.amount}`,
        i18n.language,
      )}
    </Typography>
  );
  const remainingAmount = (record: FinanceObligation) => (
    <strong>
      {record.remaining_amount === null
        ? t("finance:void_obligation")
        : formatFinanceAmount(record.remaining_amount, i18n.language)}
    </strong>
  );
  switch (props.resource) {
    case "categories":
      return (
        <ResourceView
          {...props}
          resource="categories"
          mobileFields={(row) => [
            { key: "key", label: t("finance:key"), value: row.key },
            {
              key: "created",
              label: t("finance:created_at"),
              value: formatFinanceDate(row.created_at, i18n.language),
            },
          ]}
          columns={[nameColumn, keyColumn, activeColumn, createdColumn]}
          renderModal={(modalProps) => <FinanceCatalogModal {...modalProps} />}
        />
      );
    case "category-groups":
      return (
        <ResourceView
          {...props}
          resource="category-groups"
          mobileFields={(row) => [
            { key: "key", label: t("finance:key"), value: row.key },
            {
              key: "count",
              label: t("finance:category_count"),
              value: row.category_count,
            },
            {
              key: "created",
              label: t("finance:created_at"),
              value: formatFinanceDate(row.created_at, i18n.language),
            },
          ]}
          columns={[
            nameColumn,
            keyColumn,
            {
              key: "count",
              labelKey: "finance:category_count",
              align: "right",
              render: (record: FinanceCategoryGroup) => record.category_count,
            },
            activeColumn,
            createdColumn,
          ]}
          renderModal={(modalProps) => <FinanceGroupModal {...modalProps} />}
        />
      );
    case "movements":
      return (
        <ResourceView
          {...props}
          resource="movements"
          mobileFields={(row) => [
            {
              key: "amount",
              fullWidth: true,
              label: t("finance:amount"),
              value: signedAmount(row),
            },
            {
              key: "type",
              label: t("finance:type"),
              value: t(`finance:${row.type}`),
            },
            {
              key: "status",
              label: t("finance:status"),
              value: t(`finance:${row.status}`),
            },
            {
              key: "category",
              label: t("finance:category"),
              value: row.category.name,
            },
            {
              key: "obligation",
              label: t("finance:obligation"),
              value: row.obligation?.name ?? t("finance:unlinked"),
            },
            {
              key: "created",
              label: t("finance:created_at"),
              value: formatFinanceDate(row.created_at, i18n.language),
            },
          ]}
          columns={[
            nameColumn,
            {
              key: "amount",
              labelKey: "finance:amount",
              align: "right",
              render: signedAmount,
            },
            {
              key: "type",
              labelKey: "finance:type",
              render: (record: FinanceMovement) => t(`finance:${record.type}`),
            },
            {
              key: "status",
              labelKey: "finance:status",
              render: (record: FinanceMovement) => t(`finance:${record.status}`),
            },
            {
              key: "category",
              labelKey: "finance:category",
              render: (record: FinanceMovement) => record.category.name,
            },
            {
              key: "obligation",
              labelKey: "finance:obligation",
              render: (record: FinanceMovement) =>
                record.obligation?.name ?? t("finance:unlinked"),
            },
            activeColumn,
            createdColumn,
          ]}
          renderModal={(modalProps) => <FinanceMovementModal {...modalProps} />}
        />
      );
    case "obligations":
      return (
        <ResourceView
          {...props}
          resource="obligations"
          mobileFields={(row) => [
            {
              key: "remaining",
              fullWidth: true,
              label: t("finance:remaining_amount"),
              value: remainingAmount(row),
            },
            {
              key: "type",
              label: t("finance:type"),
              value: t(`finance:${row.type}`),
            },
            {
              key: "amount",
              fullWidth: true,
              label: t("finance:principal"),
              value: formatFinanceAmount(row.amount, i18n.language),
            },
            {
              key: "paid",
              fullWidth: true,
              label: t("finance:paid_amount"),
              value: formatFinanceAmount(row.paid_amount, i18n.language),
            },
            { key: "key", label: t("finance:key"), value: row.key },
            {
              key: "created",
              label: t("finance:created_at"),
              value: formatFinanceDate(row.created_at, i18n.language),
            },
            ...(row.description
              ? [
                  {
                    key: "description",
                    fullWidth: true,
                    label: t("finance:description"),
                    value: row.description,
                  },
                ]
              : []),
          ]}
          columns={[
            nameColumn,
            {
              key: "remaining",
              labelKey: "finance:remaining_amount",
              align: "right",
              render: remainingAmount,
            },
            {
              key: "type",
              labelKey: "finance:type",
              render: (record: FinanceObligation) =>
                t(`finance:${record.type}`),
            },
            {
              key: "amount",
              labelKey: "finance:principal",
              align: "right",
              render: (record: FinanceObligation) =>
                formatFinanceAmount(record.amount, i18n.language),
            },
            {
              key: "paid",
              labelKey: "finance:paid_amount",
              align: "right",
              render: (record: FinanceObligation) =>
                formatFinanceAmount(record.paid_amount, i18n.language),
            },
            activeColumn,
            createdColumn,
          ]}
          renderModal={(modalProps) => (
            <FinanceObligationModal {...modalProps} />
          )}
          canPay={(record) =>
            record.is_active &&
            record.remaining_amount !== null &&
            BigInt(record.remaining_amount) > 0n
          }
        />
      );
  }
};

export default FinanceResourceTab;
