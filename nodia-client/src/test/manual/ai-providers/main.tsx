// Isolated synthetic fixture: intercept every HTTP call; no real AI account or database is used.
import { createRoot } from "react-dom/client";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AxiosError } from "axios";
import "@fontsource/inter/400.css";
import "@fontsource/inter/500.css";
import "@fontsource/inter/700.css";
import "@fontsource/dm-sans/700.css";
import "sileo/styles.css";
import "../../../styles/main.css";
import MUIProvider from "../../../providers/MUIProvider";
import useAuthStore from "../../../store/authStore";
import config from "../../../store/configStore";
import settings from "../../../store/generalSettings/generalSettingsStore";
import { mainInstance } from "../../../config/api";
import i18n from "../../../translate";
import productionRouter from "../../../routes";
import type {
  AiProviderEntity,
  AiProvidersHealthResponse,
  AiApiKeyEntity,
} from "../../../modules/generalSettings/pages/AiProviders/infrastructure/types";
const params = new URLSearchParams(location.search);
const codexDefault = params.get("defaultCodex") === "1";
await i18n.changeLanguage(params.get("lang") === "en" ? "en" : "es");
document.documentElement.lang = i18n.language;
config.setState({
  themeType: params.get("theme") === "dark" ? "dark" : "light",
});
const actorId = "ai-mobile-qa";
useAuthStore
  .getState()
  .login({
    token: "synthetic-never-sent",
    expiresAt: Date.now() + 900_000,
    user: { id: actorId, name: "QA" },
  });
const context = {
  roles: ["super_admin"],
  actions: [],
  modules: [
    {
      module_group_key: "general_settings",
      translates: [],
      modules: [
        { key: "ai-providers", link: "/ai-providers", translates: [] },
      ],
    },
  ],
};
settings.getState().setContext(context);
const catalog = [
  {
    id: "1",
    key: "gemini",
    name: "Google Gemini",
    can_use_api_key: true,
    can_use_agentic: true,
    is_active: true,
    created_at: "",
    updated_at: "",
  },
  {
    id: "2",
    key: "openai",
    name: "OpenAI",
    can_use_api_key: true,
    can_use_agentic: params.get("codex") === "1" || codexDefault || params.get("codexUnavailable") === "1",
    is_active: true,
    created_at: "",
    updated_at: "",
  },
];
const modelId =
  "synthetic/model-with-a-very-long-identifier-for-mobile-layout-validation";
let keys: AiApiKeyEntity[] = Array.from({ length: 12 }, (_, i) => ({
  id: String(i + 1),
  provider_id: "901",
  label: i === 0 ? "Clave sintética principal" : "QA API " + (i + 1),
  display_hint: "...QA" + (i + 1),
  is_selected: i === 0,
  is_active: i !== 1,
  sort_order: i,
  health_state: "untested",
  created_at: "",
  updated_at: "",
}));
const modeFields = {
  selected_model: params.get("noModels") === "1" ? "" : modelId,
  ocr_model: modelId,
  thinking_level: "low",
  available_models: params.get("noModels") === "1" ? [] : [
    {
      id: modelId,
      name: "Modelo sintético con nombre largo para comprobar la vista móvil",
      description: "",
      capabilities: [],
    },
  ],
};
const groupedFields = {
  selected_model: "synthetic-family-high",
  ocr_model: "synthetic-family-high",
  thinking_level: "high",
  available_models: ["high", "medium", "low"].map((effort) => ({
    id: `synthetic-family-${effort}`,
    name: `Synthetic Gemini family (${effort[0].toUpperCase()}${effort.slice(1)})`,
    description: "Synthetic catalog variant; no inference verified.",
    capabilities: [],
  })),
};
let providers: AiProviderEntity[] = catalog.map((item, i) => ({
  id: String(901 + i),
  catalog_id: item.id,
  catalog: item,
  key: item.key,
  name: i === 0 ? "Gemini · conexión de prueba" : "OpenAI · prueba",
  is_default: codexDefault ? i === 1 : i === 0,
  is_active: true,
  mode: "api_key",
  default_mode: "api_key",
  use_api_key: true,
  use_agentic: i === 0 || params.get("codex") === "1" || codexDefault || params.get("codexUnavailable") === "1",
  fields: {
    api_key: modeFields,
    agentic: i === 0 && params.get("grouped") === "1"
      ? groupedFields : { ...modeFields, thinking_level: undefined },
  },
  auto_rotate_api_keys: false,
  api_keys: keys,
  created_at: "",
  updated_at: "",
}));
const empty = params.get("empty") === "1";
const health = (): AiProvidersHealthResponse => ({
  timestamp: "2026-10-09T12:00:00Z",
  overallStatus: "degraded",
  alerts: [],
  engines:
    params.get("unknown") === "1"
      ? null
      : {
          active_engine: "agentic",
          agentic: { engine: "agentic", available: true, authenticated: true },
        },
  providers: empty
    ? []
    : providers.map((p) => ({
        id: p.id,
        key: p.key!,
        name: p.name!,
        catalog_id: p.catalog_id!,
        catalog: p.catalog,
        isActive: p.is_active,
        is_default: p.is_default,
        use_api_key: p.use_api_key,
        use_agentic: p.use_agentic,
        default_mode: p.default_mode!,
        mode: "api_key",
        fields: p.fields,
        auto_rotate_api_keys: p.auto_rotate_api_keys,
        status: "unverified",
        statusBadge: !p.is_active
          ? i18n.t("ai_providers:activity.inactive")
          : i18n.language === "es" ? "Sin verificar" : "Unverified",
        serviceState:
          i18n.language === "es"
            ? "API configurada; inferencia sin verificar"
            : "API configured; inference unverified",
        lastCheck: null,
        latencyMs: null,
        hasConnection: true,
        apiKeysCount: keys.length,
        selectedApiKey: keys.find((k) => k.is_selected) ?? null,
      })),
  summary: {
    totalProviders: empty ? 0 : 2,
    activeProviders: empty ? 0 : providers.filter((provider) => provider.is_active).length,
    healthyProviders: 0,
    incidentsCount: 0,
  },
});
let rejected = false;
const calls: { method: string | undefined; url: string | undefined }[] = [];
Object.assign(window, { aiProviderQA: { calls } });
mainInstance.defaults.adapter = async (request) => {
  calls.push({ method: request.method, url: request.url });
  await new Promise<void>((resolve) => setTimeout(resolve, 250));
  const response = (data: unknown, status = 200) => ({
    config: request,
    data,
    status,
    statusText: "Synthetic QA",
    headers: {},
  });
  const fail = () => {
    throw new AxiosError(
      "Synthetic failure",
      "ERR_BAD_RESPONSE",
      request,
      undefined,
      response({ message: "core:server_error_toast" }, 503),
    );
  };
  if (request.url?.endsWith("/authorization/context")) return response(context);
  if (params.get("error") === "1") fail();
  if (request.url?.includes("/session?mode=agentic")) return response({
    available: params.get("codexUnavailable") !== "1",
    authenticated: params.get("codexUnavailable") === "1" ? null : true,
    planType: null, checkedAt: null,
    reason: params.get("codexUnavailable") === "1" ? "codex_runtime_unavailable" : null,
    lastInferenceAt: null, usageAllowed: null, quotas: null,
  });
  if (request.url?.endsWith("/session/login/current") || request.url?.endsWith("/gemini-agentic-login/current"))
    return response({ job: null });
  if (request.url?.endsWith("/gemini-engines")) return response(health().engines);
  if (request.method === "delete" && /ai-api-key/.test(request.url ?? "")) {
    if (params.get("failDelete") === "1" && !rejected) {
      rejected = true;
      fail();
    }
    keys = keys.filter((k) => k.id !== request.url?.split("/").at(-1));
    return response(undefined, 204);
  }
  if (request.method === "put" && /ai-provider\//.test(request.url ?? "")) {
    if (params.get("failSave") === "1" && !rejected) {
      rejected = true;
      fail();
    }
    const id = request.url?.split("/").at(-1),
      payload = JSON.parse(String(request.data));
    const previous = providers.find((p) => p.id === id);
    providers = providers.map((p) => (p.id === id ? { ...p, ...payload } : p));
    const updated = providers.find((p) => p.id === id);
    if (updated?.is_active && payload.is_default === true) {
      providers = providers.map((p) => ({ ...p, is_default: p.id === id }));
    } else if (previous?.is_default && !updated?.is_active) {
      const replacement = providers.find((p) => p.is_active);
      providers = providers.map((p) => ({ ...p, is_default: p.id === replacement?.id }));
    } else if (previous?.is_active === false && updated?.is_active && payload.is_default !== false && !providers.some((p) => p.is_default)) {
      providers = providers.map((p) => ({ ...p, is_default: p.id === id }));
    }
    return response(providers.find((p) => p.id === id));
  }
  if (request.method === "put" && /ai-api-key/.test(request.url ?? "")) {
    const id = request.url?.split("/").at(-1),
      payload = JSON.parse(String(request.data));
    keys = keys.map((k) => ({
      ...k,
      is_selected: payload.is_selected && k.id === id,
    }));
    return response(keys.find((k) => k.id === id));
  }
  if (request.method === "post" && request.url?.includes("/sync-models"))
    return response({
        models: params.get("grouped") === "1" ? groupedFields.available_models : modeFields.available_models,
      providerId: "901",
      providerName: "Gemini · conexión de prueba",
      currentSelectedModel: modelId,
      isSelectedModelAvailable: true,
    });
  if (request.method !== "get")
    throw new Error("Unexpected synthetic mutation: " + request.url);
  if (request.url?.endsWith("/ai-providers/health")) return response(health());
  if (request.url?.endsWith("/ai-providers/catalog")) return response(catalog);
  if (request.url?.endsWith("/ai-providers/models")) return response([]);
  if (request.url?.endsWith("/ai-providers"))
    return response({
      data: empty ? [] : providers.map((p) => ({ ...p, api_keys: keys })),
      meta: { page: 1, limit: 2, total_items: empty ? 0 : 2, total_pages: 1 },
    });
  if (request.url?.endsWith("/ai-api-keys")) {
    const page = Number(request.params?.page ?? 1),
      limit = 10,
      data = empty ? [] : keys;
    return response({
      data: data.slice((page - 1) * limit, page * limit),
      meta: {
        page,
        limit,
        total_items: data.length,
        total_pages: Math.ceil(data.length / limit),
      },
    });
  }
  throw new Error("Unexpected synthetic URL: " + request.url);
};
const client = new QueryClient({
  defaultOptions: { queries: { retry: false, staleTime: Infinity } },
});
client.setQueryData(["authorization", "context", actorId], context);
const router = createMemoryRouter(productionRouter.routes, {
  initialEntries: [
    "/ai-providers" +
      (params.get("detail")
        ? "?provider=" +
          params.get("detail") +
          (params.get("mode") ? "&mode=" + params.get("mode") : "")
        : ""),
  ],
});
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={client}>
    <MUIProvider>
      <RouterProvider router={router} />
    </MUIProvider>
  </QueryClientProvider>,
);
