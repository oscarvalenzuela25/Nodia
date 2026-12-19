import { useState } from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@mui/material/styles";
import { createInstance } from "i18next";
import { I18nextProvider, initReactI18next } from "react-i18next";
import CvModelSelector, {
  type CvModelConnection,
} from "../../../nodia-client/src/modules/nodiaCv/components/CvModelSelector";
import type { NodiaAiSelection } from "../../../nodia-client/src/modules/nodiaAi/infrastructure/types";
import coreEs from "../../../nodia-client/src/translate/es/core.json";
import nodiaAiEs from "../../../nodia-client/src/translate/es/nodiaAi.json";
import nodiaCvEs from "../../../nodia-client/src/translate/es/nodiaCv.json";
import coreEn from "../../../nodia-client/src/translate/en/core.json";
import nodiaAiEn from "../../../nodia-client/src/translate/en/nodiaAi.json";
import nodiaCvEn from "../../../nodia-client/src/translate/en/nodiaCv.json";
import { createNodiaTheme } from "../../../packages/nodia-ui-preferences/src/theme";

type Mode = "light" | "dark";

interface State {
  selection: NodiaAiSelection | null;
  locked: boolean;
  theme: Mode;
}

interface Options {
  onApply(selection: NodiaAiSelection): void;
  onDirtyChange(dirty: boolean): void;
  portalContainer: HTMLElement;
  theme: Mode;
}

const translations = createInstance();
void translations.use(initReactI18next).init({
  lng: document.documentElement.lang.startsWith("en") ? "en" : "es",
  fallbackLng: "es",
  initAsync: false,
  interpolation: { escapeValue: false },
  resources: {
    es: { core: coreEs, nodiaAi: nodiaAiEs, nodiaCv: nodiaCvEs },
    en: { core: coreEn, nodiaAi: nodiaAiEn, nodiaCv: nodiaCvEn },
  },
});

const models = [
  { model_id: "mock-text-a", label: "Modelo de ejemplo A" },
  { model_id: "mock-text-b", label: "Modelo de ejemplo B" },
].map(model => ({
  ...model,
  efforts: ["low", "medium", "high"].map(id => ({ effort_id: id, label: id })),
}));

const connections: CvModelConnection[] = [{
  connection_id: "mock-cv",
  label: "Conexión de ejemplo",
  provider_key: "synthetic",
  is_active: true,
  modes: (["agentic", "api_key"] as const).map(mode => ({
    mode,
    configuration: "configured",
    authentication: "unknown",
    inference: "unknown",
    tools: "unknown",
    observed_at: null,
    block_reason: null,
    cv_transport: "available",
    configured_selection: null,
    models,
  })),
}];

function selectorTheme(mode: Mode, container: HTMLElement) {
  const theme = createNodiaTheme("nodia", mode);
  const popover = theme.components?.MuiPopover;
  return {
    ...theme,
    components: {
      ...theme.components,
      MuiPopover: {
        ...popover,
        defaultProps: { ...popover?.defaultProps, container, disableScrollLock: true },
      },
    },
  };
}

function Selector({
  selection, locked, onApply, onDirtyChange,
}: Pick<State, "selection" | "locked"> & Pick<Options, "onApply" | "onDirtyChange">) {
  const [candidate, setCandidate] = useState<NodiaAiSelection | null>(selection);
  return (
    <CvModelSelector
      connections={connections}
      selection={selection}
      onSelectionChange={setCandidate}
      onDirtyChange={onDirtyChange}
      onApply={onApply}
      eligibility={candidate?.effort_id ? { selection: candidate, eligible: true, reason_code: "available" } : null}
      eligibilityBusy={false}
      eligibilityError={null}
      onRetryEligibility={noop}
      isLoading={false}
      isFetching={false}
      isSaving={false}
      readOnly={false}
      locked={locked}
      error={null}
      onRetry={noop}
      hasMore={false}
      onLoadMore={noop}
    />
  );
}

function noop() {
  // The mockup catalog and eligibility are local and have no pagination.
}

function mountLinkedInMockupSelector(element: HTMLElement, options: Options) {
  const root = createRoot(element);
  const themes = {
    light: selectorTheme("light", options.portalContainer),
    dark: selectorTheme("dark", options.portalContainer),
  };
  let state: State = { selection: null, locked: false, theme: options.theme };
  let mounted = true;

  function preserveDialogOnPopoverEscape(event: KeyboardEvent) {
    // MUI handles Escape in its focused popover. Suppress the native dialog's
    // default dismissal without stopping the event before it reaches MUI.
    if (event.key === "Escape" && event.target instanceof Element && event.target.closest(".MuiPopover-root")) {
      event.preventDefault();
    }
  }

  function apply(selection: NodiaAiSelection) {
    update({ selection });
    options.onApply(selection);
  }

  function render() {
    root.render(
      <I18nextProvider i18n={translations}>
        <ThemeProvider theme={themes[state.theme]}>
          <Selector selection={state.selection} locked={state.locked} onApply={apply} onDirtyChange={options.onDirtyChange} />
        </ThemeProvider>
      </I18nextProvider>,
    );
  }

  function update(next: Partial<State>) {
    if (!mounted) return;
    state = { ...state, ...next };
    render();
  }

  function destroy() {
    if (!mounted) return;
    mounted = false;
    options.portalContainer.removeEventListener("keydown", preserveDialogOnPopoverEscape, true);
    root.unmount();
  }

  options.portalContainer.addEventListener("keydown", preserveDialogOnPopoverEscape, true);
  render();
  return { update, destroy };
}

declare global {
  interface Window {
    mountLinkedInMockupSelector: typeof mountLinkedInMockupSelector;
  }
}

window.mountLinkedInMockupSelector = mountLinkedInMockupSelector;
