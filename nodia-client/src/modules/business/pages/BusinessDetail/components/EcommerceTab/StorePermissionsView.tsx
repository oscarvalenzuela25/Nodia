import { Alert, Button, Checkbox, Chip, FormControlLabel, Stack, Typography } from "@mui/material";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import SelectSingleInput from "../../../../../../components/inputs/SelectSingleInput";
import ConfirmDialog from "../../../../../../components/ConfirmDialog";
import { orderPermissions, type StaffMember, type StoreDetail } from "./adminSchemas";
import { useEcommerceWrite } from "./hooks/useEcommerceWrite";
import { updateStaffCommand } from "./infrastructure/adminServices";
import { updateStoreDetailCache, useStoreDetail, useStoreStaff } from "./infrastructure/useAdminServices";
import { isEcommerceAccessError } from "./infrastructure/services";
import { ecommerceKeys } from "./infrastructure/useServices";
import { StoreReadFeedback } from "./StoreReadFeedback";
import { StoreWriteFeedback } from "./StoreWriteFeedback";
import { CardActions, CategoryCard } from "./styles";
import type { StoreScope } from "./types";

const permissionKey = (permission: typeof orderPermissions[number]) =>
  "business:ecommerce." + permission.replace(":", "_");

const options = {
  none: [],
  read: ["store:read"],
  manage: ["store:read", "store:manage"],
  catalog: ["store:read", "catalog:write"],
  manage_catalog: ["store:read", "store:manage", "catalog:write"],
  publish: ["store:read", "catalog:publish"],
  manage_publish: ["store:read", "store:manage", "catalog:publish"],
  catalog_publish: ["store:read", "catalog:write", "catalog:publish"],
  manage_catalog_publish: ["store:read", "store:manage", "catalog:write", "catalog:publish"],
} satisfies Record<string, StaffMember["capabilities"]>;

type StaffAccess = keyof typeof options;
type EditTarget = { member: StaffMember; version: string };

function staffAccess(member: StaffMember): StaffAccess {
  const manage = member.capabilities.includes("store:manage");
  const catalog = member.capabilities.includes("catalog:write");
  if (member.capabilities.includes("catalog:publish")) {
    if (catalog) return manage ? "manage_catalog_publish" : "catalog_publish";
    return manage ? "manage_publish" : "publish";
  }
  if (catalog) return manage ? "manage_catalog" : "catalog";
  if (manage) return "manage";
  if (member.capabilities.includes("store:read")) return "read";
  return "none";
}

export function StorePermissionsView({ scope, busy }: { scope: StoreScope; busy: boolean }) {
  const { t } = useTranslation("business");
  const client = useQueryClient();
  const [edit, setEdit] = useState<EditTarget>();
  const [cursors, setCursors] = useState<string[]>([]);
  const store = useStoreDetail(scope);
  const staff = useStoreStaff(scope, cursors.at(-1));
  const denied = isEcommerceAccessError(store.error) || isEcommerceAccessError(staff.error);
  const fetching = store.isFetching || staff.isFetching;
  const error = isEcommerceAccessError(store.error) ? store.error : staff.error ?? store.error;
  const canManage = store.data?.state !== "retired" && Boolean(store.data?.capabilities.includes("staff:manage"));
  const controlsDisabled = busy || fetching || Boolean(error);
  const close = () => setEdit(undefined);

  const saved = (result: StoreDetail) => {
    updateStoreDetailCache(client, scope, result);
    void client.invalidateQueries({ queryKey: ecommerceKeys.staff(scope) });
    close();
  };

  return (
    <Stack spacing={2} aria-busy={fetching}>
      <StoreReadFeedback error={error} loading={store.isLoading || staff.isLoading} fetching={fetching}
        retry={() => { if (store.isError) void store.refetch(); void staff.refetch(); }} />
      {!denied && store.data && staff.data && (
        <>
          <Typography variant="h6" component="h3">{t("business:ecommerce.permissions")}</Typography>
          <Typography color="text.secondary" variant="body2">{t("business:ecommerce.permissions_help")}</Typography>
          {!staff.data.items.length && <Alert severity="info">{t("business:ecommerce.staff_empty")}</Alert>}
          {staff.data.items.map(member => (
            <CategoryCard key={member.userId} variant="outlined">
              <Stack direction={{ xs: "column", sm: "row" }} useFlexGap spacing={1} sx={{ flexWrap: "wrap", alignItems: { sm: "center" } }}>
                <Typography variant="subtitle1">
                  {member.name ?? t("business:ecommerce.staff_fallback", { id: member.userId })}
                </Typography>
                <Chip size="small" variant="outlined" sx={{ alignSelf: { xs: "flex-start", sm: "auto" } }}
                  label={t(`business:ecommerce.staff_access.${staffAccess(member)}`)} />
                {orderPermissions.filter(value => member.capabilities.includes(value)).map(value =>
                  <Chip key={value} size="small" variant="outlined" sx={{ alignSelf: { xs: "flex-start", sm: "auto" } }}
                    label={t(permissionKey(value))} />)}
                {member.capabilities.includes("inventory:read") && <Chip size="small" variant="outlined"
                  sx={{ alignSelf: { xs: "flex-start", sm: "auto" } }} label={t("business:ecommerce.inventory_read")} />}
              </Stack>
              {canManage && <CardActions><Button variant="outlined" disabled={controlsDisabled} onClick={() => {
                if (store.data) setEdit({ member, version: store.data.version });
              }}>
                {t("business:ecommerce.edit_permissions")}
              </Button></CardActions>}
            </CategoryCard>
          ))}
          {(cursors.length > 0 || staff.data.nextCursor) && (
            <CardActions>
              <Button variant="outlined" disabled={controlsDisabled || !cursors.length}
                onClick={() => setCursors(previous => previous.slice(0, -1))}>
                {t("business:ecommerce.previous")}
              </Button>
              <Button variant="outlined" disabled={controlsDisabled || !staff.data.nextCursor} onClick={() => {
                const next = staff.data?.nextCursor;
                if (next) setCursors(previous => [...previous, next]);
              }}>
                {t("business:ecommerce.next")}
              </Button>
            </CardActions>
          )}
        </>
      )}
      {edit && <EditPermissionsDialog scope={scope} initial={edit}
        disabled={controlsDisabled || !canManage || !staff.data?.items.some(member => member.userId === edit.member.userId)}
        currentVersion={store.data?.version}
        readCurrent={async () => {
          const [current, currentStaff] = await Promise.all([store.refetch(), staff.refetch()]);
          if (!current.isSuccess || !currentStaff.isSuccess) return undefined;
          const member = currentStaff.data.items.find(item => item.userId === edit.member.userId);
          return member ? { member, version: current.data.version } : undefined;
        }}
        onSaved={saved} onClose={close} />}
    </Stack>
  );
}

function EditPermissionsDialog({ scope, initial, disabled, currentVersion, readCurrent, onSaved, onClose }: {
  scope: StoreScope;
  initial: EditTarget;
  disabled: boolean;
  currentVersion?: string;
  readCurrent: () => Promise<EditTarget | undefined>;
  onSaved: (store: StoreDetail) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation("business");
  const [baseline, setBaseline] = useState(initial);
  const [access, setAccess] = useState<StaffAccess>(() => staffAccess(initial.member));
  const [permissions, setPermissions] = useState(() =>
    orderPermissions.filter(value => initial.member.capabilities.includes(value)));
  const [inventory, setInventory] = useState(() => initial.member.capabilities.includes("inventory:read"));
  const [reading, setReading] = useState(false);
  const write = useEcommerceWrite<ReturnType<ReturnType<typeof updateStaffCommand>["parse"]>>(
    scope, "business:ecommerce.permissions_saved");
  const busy = reading || write.pending;
  const blocked = disabled || write.disabled || busy;
  const conflict = write.error.code === "VERSION_CONFLICT" || (currentVersion && BigInt(currentVersion) > BigInt(baseline.version));

  const confirm = async () => {
    if (blocked) return;
    if (conflict && !write.uncertain) {
      setReading(true);
      try {
        const current = await readCurrent();
        if (current) {
          setBaseline(current);
          setPermissions(orderPermissions.filter(value => current.member.capabilities.includes(value)));
          write.clearError();
        }
      } finally {
        setReading(false);
      }
      return;
    }
    const result = write.uncertain
      ? await write.retry()
      : await write.save(updateStaffCommand(scope, baseline.version, baseline.member.userId,
          access === "none" ? [] : [...options[access], ...(inventory ? ["inventory:read" as const] : []),
            ...orderPermissions.filter(value => permissions.includes(value))]));
    if (result) onSaved(result.store);
  };

  return (
    <ConfirmDialog open title={t("business:ecommerce.edit_permissions")}
      message={baseline.member.name ?? t("business:ecommerce.staff_fallback", { id: baseline.member.userId })}
      onClose={onClose} onConfirm={() => { void confirm(); }} autoFocusCancel closeOnEscape
      confirmText={t(write.uncertain ? "business:ecommerce.recover_save"
        : conflict ? "business:ecommerce.review_current" : "business:ecommerce.save_permissions")}
      isLoading={busy}
      confirmDisabled={blocked || (!conflict && !write.uncertain && access === staffAccess(baseline.member)
        && orderPermissions.every(key => permissions.includes(key) === baseline.member.capabilities.includes(key))
        && inventory === baseline.member.capabilities.includes("inventory:read"))}>
      <Stack spacing={2}>
        <StoreWriteFeedback message={write.message ?? (conflict ? t("business:ecommerce.version_conflict") : undefined)}
          uncertain={write.uncertain} />
        <SelectSingleInput label={t("business:ecommerce.ecommerce_access_label")} searchable={false} clearable={false}
          value={access} options={Object.keys(options).map(value => ({ value, label: t(`business:ecommerce.staff_access.${value}`) }))}
          onChange={value => {
            if (!value || !Object.hasOwn(options, value)) return;
            setAccess(value as StaffAccess);
            if (value === "none") {
              setInventory(false);
              setPermissions([]);
            }
          }}
          disabled={blocked || write.uncertain} />
        <FormControlLabel label={t("business:ecommerce.inventory_read")} disabled={blocked || write.uncertain || access === "none"}
          control={<Checkbox checked={inventory} onChange={(_, checked) => setInventory(checked)} />} />
        {orderPermissions.map(value =>
          <FormControlLabel key={value} label={t(permissionKey(value))} disabled={blocked || write.uncertain || access === "none"}
            control={<Checkbox checked={permissions.includes(value)} onChange={(_, checked) =>
              setPermissions(current => checked ? [...current, value] : current.filter(key => key !== value))} />} />)}
      </Stack>
    </ConfirmDialog>
  );
}
