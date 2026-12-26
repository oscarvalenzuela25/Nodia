import { FinanceOwnerContext } from "../../infrastructure/FinanceOwnerContext";
import UserScopeSelect from "../../../../components/UserScopeSelect";
import useAuthStore from "../../../../store/authStore";
import useGeneralSettingsStore from "../../../../store/generalSettings/generalSettingsStore";
import EditorialThemeProvider from "../../../../providers/EditorialThemeProvider";
import {
  useState,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
} from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router";
import { Box, Tab, useMediaQuery } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import SelectSingleInput from "../../../../components/inputs/SelectSingleInput";
import FinanceOverview from "../../components/FinanceOverview";
import { FinanceFilterLabelsProvider } from "../../components/FinanceFilters";
import FinanceResourceTab from "../../components/FinanceResourceTab";
import { useFinanceBusy } from "../../infrastructure/useServices";
import type { FinanceQuery, FinanceResource } from "../../types";
import {
  FinanceTabs,
  PageHeader,
  PageTitle,
  OwnerControl,
  PageStack,
} from "./styles";

type FinanceTab = "general" | FinanceResource;
const TABS: FinanceTab[] = [
  "general",
  "movements",
  "obligations",
  "categories",
  "category-groups",
];
const TAB_LABELS: Record<FinanceTab, string> = {
  general: "finance:tabs.general",
  movements: "finance:tabs.movements",
  obligations: "finance:tabs.obligations",
  categories: "finance:tabs.categories",
  "category-groups": "finance:tabs.category_groups",
};

export const FinancePageContent = ({
  mobile,
  ownerControl,
}: {
  mobile: boolean;
  ownerControl?: ReactNode;
}) => {
  const { t } = useTranslation("finance");

  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get("tab");
  const tab: FinanceTab =
    TABS.find((value) => value === requestedTab) ?? "general";
  const panelRef = useRef<HTMLDivElement>(null);
  const focusMovementsOnOpen = useRef(false);
  useEffect(() => {
    if (tab === "movements" && focusMovementsOnOpen.current) {
      focusMovementsOnOpen.current = false;
      panelRef.current?.focus();
    }
  }, [tab]);
  const busy = useFinanceBusy();
  const [queries, setQueries] = useState<Record<FinanceTab, FinanceQuery>>({
    general: { active: "active" },
    movements: { active: "active", page: 1, limit: 10 },
    obligations: { active: "active", page: 1, limit: 10 },
    categories: { active: "active", page: 1, limit: 10 },
    "category-groups": { active: "active", page: 1, limit: 10 },
  });
  const changeTab = (_event: unknown, next: FinanceTab) => {
    if (busy || !TABS.includes(next)) return;
    setSearchParams((previous) => {
      const nextParams = new URLSearchParams(previous);
      if (next === "general") nextParams.delete("tab");
      else nextParams.set("tab", next);
      return nextParams;
    });
  };
  const updateQuery = (query: FinanceQuery) => {
    setQueries((previous) => ({ ...previous, [tab]: query }));
  };

  return (
    <EditorialThemeProvider>
      <FinanceFilterLabelsProvider>
        <PageStack>
          <PageHeader>
            <PageTitle variant="h1">{t("finance:title")}</PageTitle>
            {ownerControl && <OwnerControl>{ownerControl}</OwnerControl>}
          </PageHeader>
          {mobile ? (
            <SelectSingleInput
              label={t("finance:section")}
              value={tab}
              options={TABS.map((value) => ({
                value,
                label: t(TAB_LABELS[value]),
              }))}
              onChange={(value) => {
                const next = TABS.find((item) => item === value);
                if (next) changeTab(undefined, next);
              }}
              disabled={busy}
              clearable={false}
              autoFocusSearch={false}
              fullWidth
            />
          ) : (
            <FinanceTabs
              value={tab}
              onChange={changeTab}
              variant="scrollable"
              scrollButtons="auto"
              allowScrollButtonsMobile
              aria-label={t("finance:title")}
            >
              {TABS.map((value) => (
                <Tab
                  key={value}
                  value={value}
                  label={t(TAB_LABELS[value])}
                  disabled={busy}
                  id={`finance-tab-${value}`}
                  aria-controls={`finance-panel-${value}`}
                />
              ))}
            </FinanceTabs>
          )}
          <Box
            ref={panelRef}
            tabIndex={-1}
            sx={(theme) => ({
              minWidth: 0,
              "&:focus-visible": {
                outline: `2px solid ${theme.palette.primary.main}`,
                outlineOffset: 3,
              },
            })}
            role={mobile ? "region" : "tabpanel"}
            id={`finance-panel-${tab}`}
            aria-labelledby={mobile ? undefined : `finance-tab-${tab}`}
            aria-label={mobile ? t(TAB_LABELS[tab]) : undefined}
          >
            {tab === "general" ? (
              <FinanceOverview
                query={queries.general}
                onQueryChange={updateQuery}
                onViewMovements={(query) => {
                  if (busy) return;
                  focusMovementsOnOpen.current = true;
                  setQueries((previous) => ({
                    ...previous,
                    movements: { ...query, page: 1, limit: 10 },
                  }));
                  changeTab(undefined, "movements");
                }}
              />
            ) : (
              <FinanceResourceTab
                key={tab}
                resource={tab}
                query={queries[tab]}
                onQueryChange={updateQuery}
              />
            )}
          </Box>
        </PageStack>
      </FinanceFilterLabelsProvider>
    </EditorialThemeProvider>
  );
};

function ScopedPersonalFinance({ mobile }: { mobile: boolean }) {
  const actorId = useAuthStore((state) => state.user?.id);
  const isSuperAdmin = useGeneralSettingsStore((state) =>
    state.roles.includes("super_admin"),
  );
  const [ownerId, setOwnerId] = useState<string>();
  const [locks, setLocks] = useState(0);
  const busy = useFinanceBusy();
  const effectiveOwner = isSuperAdmin ? ownerId : undefined;
  const lock = useCallback(() => {
    setLocks((value) => value + 1);
    return () => setLocks((value) => Math.max(0, value - 1));
  }, []);
  const scope = useMemo(
    () => ({ ownerId: effectiveOwner, lock }),
    [effectiveOwner, lock],
  );
  return (
    <FinanceOwnerContext value={scope}>
      <FinancePageContent
        mobile={mobile}
        ownerControl={
          isSuperAdmin &&
          actorId && (
            <UserScopeSelect
              value={effectiveOwner ?? actorId}
              onChange={(id) => setOwnerId(id === actorId ? undefined : id)}
              disabled={busy || locks > 0}
            />
          )
        }
        key={effectiveOwner ?? actorId ?? "own"}
      />
    </FinanceOwnerContext>
  );
}
export default function PersonalFinance() {
  const theme = useTheme();
  const mobile = useMediaQuery(theme.breakpoints.down("sm"));
  const actorId = useAuthStore((state) => state.user?.id);
  return <ScopedPersonalFinance mobile={mobile} key={actorId} />;
}
