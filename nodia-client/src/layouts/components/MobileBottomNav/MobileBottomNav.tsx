import { useEffect, useRef, useState, useSyncExternalStore, type Ref } from "react";
import { GlobalStyles } from "@mui/material";
import HomeOutlined from "@mui/icons-material/HomeOutlined";
import AddOutlined from "@mui/icons-material/AddOutlined";
import EditOutlined from "@mui/icons-material/EditOutlined";
import LockOutlined from "@mui/icons-material/LockOutlined";
import LockOpenOutlined from "@mui/icons-material/LockOpenOutlined";
import LinkOffOutlined from "@mui/icons-material/LinkOffOutlined";
import { useLocation } from "react-router";
import { useTranslation } from "react-i18next";
import useAuthStore, { hasActiveSession } from "../../../store/authStore";
import { useAuthorizationContext } from "../../../services/authorizationService";
import useGeneralSettingsStore from "../../../store/generalSettings/generalSettingsStore";
import { getModuleIcon } from "../../../store/generalSettings";
import { useVisibleModulesFromContext } from "../../../store/generalSettings/useGeneralSettings";
import { shortcutIdentity } from "../../../store/mobileNavigationStore";
import type { ShortcutReference } from "../../../store/mobileNavigationStore";
import { buildShortcutCatalog } from "./catalog";
import { activeNavigationItem } from "../../../routes/activeNavigationItem";
import { DEMO_DESTINATIONS } from "../../../routes/demoPolicy";
import { getDemoDestinationIcon } from "../../demoNavigation";
import useMobileNavigation from "./hooks/useMobileNavigation";
import useShortcutDialog from "./hooks/useShortcutDialog";
import { Dock, DockStatus, EditBadge, HomeLink, LockButton, MOBILE_NAV_RESERVED_HEIGHT, NavRoot, RoundButton, RoundLink, Slot, SlotLabel } from "./styles";

const keyboardInsetSnapshot = () => {
  const viewport = window.visualViewport;
  if (!viewport || viewport.scale !== 1 || !document.activeElement?.matches("input, textarea, select, [contenteditable=true]")) {
    return 0;
  }
  const inset = Math.round(window.innerHeight - viewport.height);
  return inset > 120 ? inset : 0;
};
const subscribeKeyboard = (notify: () => void) => {
  const viewport = window.visualViewport;
  viewport?.addEventListener("resize", notify);
  window.addEventListener("resize", notify);
  document.addEventListener("focusin", notify); document.addEventListener("focusout", notify);
  return () => {
    viewport?.removeEventListener("resize", notify);
    window.removeEventListener("resize", notify);
    document.removeEventListener("focusin", notify);
    document.removeEventListener("focusout", notify);
  };
};

const demoShortcutKeys = new Set(["nodia_teacher", "business", "personal_finance", "rental_reservations"]);
const demoShortcuts = DEMO_DESTINATIONS.filter(destination => demoShortcutKeys.has(destination.key));

function MobileHomeShortcut({ active, linkRef }: { active: boolean; linkRef?: Ref<HTMLAnchorElement> }) {
  const { t } = useTranslation("layout");
  return (
    <Slot>
      <HomeLink ref={linkRef} to="/" aria-label={t("mobile_nav.home")} aria-current={active ? "page" : undefined}>
        <HomeOutlined />
      </HomeLink>
      <SlotLabel sx={{ color: "primary.main", fontWeight: 600 }}>{t("menu_home")}</SlotLabel>
    </Slot>
  );
}

function DemoShortcuts({ keyboardOpen }: { keyboardOpen: boolean }) {
  const { t } = useTranslation("layout");
  const { pathname } = useLocation();
  const active = activeNavigationItem(pathname, demoShortcuts);

  const renderShortcut = (destination: (typeof demoShortcuts)[number]) => {
    const label = t(destination.labelKey);
    return (
      <Slot key={destination.key}>
        <RoundLink to={destination.path} data-configured="true" aria-label={t("mobile_nav.go", { section: label })}
          aria-current={destination === active ? "page" : undefined}>
          {getDemoDestinationIcon(destination)}
        </RoundLink>
        <SlotLabel>{label}</SlotLabel>
      </Slot>
    );
  };

  return (
    <NavRoot sx={keyboardOpen ? { display: "none" } : undefined} data-layout-dock data-testid="mobile-bottom-nav">
      <Dock aria-label={t("mobile_nav.navigation")}>
        {demoShortcuts.slice(0, 2).map(renderShortcut)}
        <MobileHomeShortcut active={pathname === "/"} />
        {demoShortcuts.slice(2).map(renderShortcut)}
      </Dock>
    </NavRoot>
  );
}

export default function MobileBottomNav({ demo = false }: { demo?: boolean }) {
  const keyboardInset = useSyncExternalStore(subscribeKeyboard, keyboardInsetSnapshot, () => 0);
  const keyboardOpen = keyboardInset > 0;

  return <>
    <GlobalStyles styles={theme => ({ [theme.breakpoints.down("sm")]: {
      html: {
        "--nodia-keyboard-inset": `${keyboardInset}px`,
        "--nodia-dock-reserve": keyboardOpen ? "0px" : MOBILE_NAV_RESERVED_HEIGHT,
        scrollPaddingBottom: keyboardOpen ? `${keyboardInset}px` : MOBILE_NAV_RESERVED_HEIGHT,
      },
      "[data-sileo-viewport][data-position^=bottom]": {
        bottom: `calc(${theme.spacing(2)} + ${keyboardOpen ? `${keyboardInset}px` : MOBILE_NAV_RESERVED_HEIGHT})`,
      },
    } })} />
    {demo ? <DemoShortcuts keyboardOpen={keyboardOpen} /> : <SessionShortcuts keyboardOpen={keyboardOpen} />}
  </>;
}

function SessionShortcuts({ keyboardOpen }: { keyboardOpen: boolean }) {
  const { t, i18n } = useTranslation();
  const context = useAuthorizationContext();
  const isLoaded = useGeneralSettingsStore(state => state.isLoaded);
  const groups = useVisibleModulesFromContext(context.data);
  const catalog = buildShortcutCatalog(groups, i18n.language);
  const { ownerId, sessionVersion, preferences, ready, hydrated, readError, persist } = useMobileNavigation();
  const location = useLocation();
  const activeOption = activeNavigationItem(location.pathname, catalog);
  const scope = `${ownerId}:${sessionVersion}:${location.key}`;
  const { Dialog: MobileShortcutDialog, open: loadEditor, loadingSlot, failed: editorFailed } = useShortcutDialog(scope);
  const editorLoading = loadingSlot !== null;
  const [editing, setEditing] = useState<{ slotIndex: number; scope: string } | null>(null);
  const returnFocus = useRef<{ element: HTMLButtonElement; scope: string } | null>(null);
  const homeLink = useRef<HTMLAnchorElement>(null);
  const busy = !ready || !isLoaded || context.isFetching || context.isError;
  const currentEditing = editing?.scope === scope ? editing.slotIndex : null;
  if (editing && editing.scope !== scope) setEditing(null);

  useEffect(() => {
    if (!returnFocus.current) return;
    const trigger = returnFocus.current;
    if (trigger.scope !== scope) {
      returnFocus.current = null;
      return;
    }
    if (currentEditing !== null || editorLoading || keyboardOpen || !ready || context.isFetching) return;
    returnFocus.current = null;
    const target = trigger.element.isConnected && !trigger.element.disabled ? trigger.element : homeLink.current;
    target?.focus({ preventScroll: true });
  }, [currentEditing, editorLoading, keyboardOpen, ready, context.isFetching, scope]);
  const openEditor = (slotIndex: number, element: HTMLButtonElement) => {
    if (!ready || context.isFetching || !ownerId) return;
    returnFocus.current = { element, scope };
    void loadEditor(slotIndex, () => {
      const current = useAuthStore.getState();
      if (hasActiveSession(current) && current.user?.id === ownerId && current.sessionVersion === sessionVersion) {
        setEditing({ slotIndex, scope });
      }
    });
  };
  const save = (reference: ShortcutReference | null) => {
    const currentAuth = useAuthStore.getState();
    if (busy || currentEditing === null || !hasActiveSession(currentAuth) || currentAuth.sessionVersion !== sessionVersion) return false;
    const liveCatalog = buildShortcutCatalog(useGeneralSettingsStore.getState().modules, i18n.language);
    if (reference && !liveCatalog.some(option => option.identity === shortcutIdentity(reference))) return false;
    const slots = [...preferences.slots] as typeof preferences.slots;
    slots[currentEditing] = reference;
    return persist({ ...preferences, slots }, reference ? "layout:mobile_nav.saved" : "layout:mobile_nav.removed");
  };
  const renderSlot = (slotIndex: number) => {
    const reference = hydrated ? preferences.slots[slotIndex] : null;
    const option = reference && catalog.find(item => item.identity === shortcutIdentity(reference));
    const locked = hydrated && preferences.locked;
    if (!reference && locked) return <Slot key={slotIndex} aria-hidden="true" />;
    const label = reference ? option?.label ?? t("layout:mobile_nav.unavailable") : t("layout:mobile_nav.add_short");
    const icon = reference ? option ? getModuleIcon(option.reference.moduleKey, option.icon) : <LinkOffOutlined /> : <AddOutlined />;
    const active = Boolean(option && option === activeOption);
    return <Slot key={slotIndex}>
      {locked && option && !busy ? <RoundLink to={option.path} data-configured="true" aria-label={t("layout:mobile_nav.go", { section: option.label })} aria-current={active ? "page" : undefined}>{icon}</RoundLink> :
        <RoundButton disabled={!ready || context.isFetching || locked || editorLoading} loading={loadingSlot === slotIndex} aria-busy={loadingSlot === slotIndex} data-configured={Boolean(option)} data-empty={!reference} data-current={active} aria-label={locked ? t("layout:mobile_nav.unavailable") : t(reference ? "layout:mobile_nav.edit_slot" : "layout:mobile_nav.add_slot", { position: t(`layout:mobile_nav.slot_${slotIndex}`), section: option?.label ?? label })}
          onClick={event => openEditor(slotIndex, event.currentTarget)}>{icon}{reference && !locked && <EditBadge aria-hidden="true"><EditOutlined /></EditBadge>}</RoundButton>}
      <SlotLabel>{label}</SlotLabel>
    </Slot>;
  };
  return <>
    <NavRoot sx={keyboardOpen ? { display: "none" } : undefined} data-layout-dock data-testid="mobile-bottom-nav">
      {(editorLoading || editorFailed || readError || context.isError || busy || !preferences.locked) && (
        <DockStatus role={editorFailed ? "alert" : editorLoading ? "status" : undefined} variant="caption"
          sx={{ color: readError || editorFailed ? "error.main" : "text.secondary" }}>
          {t(editorLoading ? "layout:mobile_nav.editor_loading" : editorFailed ? "layout:mobile_nav.editor_load_error" : readError ? "layout:mobile_nav.storage_error_short" : context.isError ? "layout:mobile_nav.permission_error" : busy ? "layout:mobile_nav.loading" : "layout:mobile_nav.editing")}
        </DockStatus>
      )}
      <LockButton disabled={!ready || context.isFetching || editorLoading} aria-label={t(preferences.locked ? "layout:mobile_nav.unlock" : "layout:mobile_nav.lock")}
        aria-pressed={ready && preferences.locked} onClick={() => persist({ ...preferences, locked: !preferences.locked }, preferences.locked ? "layout:mobile_nav.unlocked_success" : "layout:mobile_nav.locked_success")}>
        {ready && preferences.locked ? <LockOutlined /> : <LockOpenOutlined />}
      </LockButton>
      <Dock aria-label={t("layout:mobile_nav.navigation")}>
        {renderSlot(0)}{renderSlot(1)}
        <MobileHomeShortcut active={location.pathname === "/"} linkRef={homeLink} />
        {renderSlot(2)}{renderSlot(3)}
      </Dock>
    </NavRoot>
    {currentEditing !== null && MobileShortcutDialog && <MobileShortcutDialog key={`${ownerId}:${sessionVersion}:${currentEditing}`} slotIndex={currentEditing}
      current={preferences.slots[currentEditing]} occupied={preferences.slots.flatMap((reference, slotIndex) => reference && slotIndex !== currentEditing ? [shortcutIdentity(reference)] : [])}
      options={catalog} busy={busy} contextError={context.isError} loading={context.isFetching || !isLoaded && !context.isError}
      onRetry={() => { void context.refetch(); }} onSave={save} onClose={() => setEditing(null)} />}
  </>;
}
