import type { ProviderContact } from "../../../modules/business/pages/BusinessDetail/components/ProvidersTab/components/ProviderContacts/types";
import { salesFixture } from "./salesFixtures";
import { notifyHttpError } from "../../../config/httpFeedback";
// Isolated synthetic fixture: intercept every HTTP call; no real account or database is used.
import { createRoot } from "react-dom/client";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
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
  BusinessEntity,
  ProviderEntity,
  ProductEntity,
  ProductLogEntity,
  InvoiceEntity,
} from "../../../modules/business/infrastructure/types";
import type { DetailCover, ProductDetailCommand } from "../../../modules/business/pages/ProductDetail/infrastructure/services";
const params = new URLSearchParams(location.search);
const initialProductId = params.get("product");
await i18n.changeLanguage(params.get("lang") === "en" ? "en" : "es");
document.documentElement.lang = i18n.language;
config.setState({
  themeType: params.get("theme") === "light" ? "light" : "dark",
});
const actorId = "business-qa";
useAuthStore
  .getState()
  .login({
    token: "synthetic-never-sent",
    expiresAt: Date.now() + 900000,
    user: { id: actorId, name: "QA" },
  });
const context = {
  roles: ["super_admin"],
  actions: [],
  modules: [
    {
      module_group_key: "tools",
      translates: [],
      modules: [{ key: "business", link: "/business", translates: [] }],
    },
  ],
};
settings.getState().setContext(context);
let business: BusinessEntity = {
  id: "11111111-1111-4111-8111-111111111111",
  owner_id: actorId,
  name: "Negocio de prueba con un nombre largo para verificar móvil",
  user_role: "owner",
  is_active: true,
  has_description: true,
  created_at: "2026-10-01",
  updated_at: "2026-10-09",
  translates: [
    {
      key: "description",
      es: "Una descripción única del negocio de prueba.",
      en: "Una descripción única del negocio de prueba.",
    },
  ],
  products_count: 27,
  total_providers_count: 52,
  collaborators_count: 2,
  collaborators: [
    {
      id: "201",
      user_id: "301",
      position: "Encargada de inventario y operaciones",
      action_ids: ["1"],
      is_active: true,
      user: {
        id: "301",
        name: "Colaboradora activa de prueba",
        email: "nombre-muy-largo.para-revisar-el-ajuste@example.test",
      },
    },
    {
      id: "202",
      user_id: "302",
      position: "Compras",
      action_ids: ["1"],
      is_active: false,
      user: {
        id: "302",
        name: "Colaboradora inactiva de prueba",
        email: "inactive@example.test",
      },
    },
  ],
};
const providers: ProviderEntity[] = Array.from({ length: 53 }, (_, i) => ({
  id: String(101 + i),
  business_id: business.id,
  name:
    i === 0
      ? "Proveedor de prueba con un nombre largo que debe ajustarse"
      : i === 52
        ? "Proveedor inactivo"
        : "Proveedor QA " + (i + 1),
  tax: 19, use_ocr: true,
  is_active: i !== 52,
  created_at: "2026-10-09",
  fields: {
    code: {
      value: "CODIGO_PROVEEDOR",
      instructions: "Conservar el código sin perder sus ceros iniciales.",
    },
    cost_price: "PRECIO_NETO",
    cost_price_tax: "PRECIO_CON_IVA",
    packages: "BULTOS",
    units_per_package: "UNIDADES_POR_BULTO",
  },
}));
const products: ProductEntity[] = Array.from({ length: 28 }, (_, i) => ({
  id: String(401 + i),
  business_id: business.id,
  provider_id: "101",
  provider: providers[0],
  code: i === 1 ? null : "QA-PRODUCTO-" + (i + 1),
  measurement_unit: "unit",
  name:
    i === 0
      ? "Producto de prueba con un nombre largo para validar la tarjeta"
      : "Producto QA " + (i + 1),
  alias: i === 0 ? "Café de barrio QA" : null,
  cost_price: 1000,
  cost_price_tax: 1190,
  sale_price: i === 2 ? 0 : 1500,
  barcode: String(100000 + i).padStart(8, "0"),
  has_stock: i === 26 ? false : i === 25 ? null : true,
  track_stock: i === 0 || i === 2 || i === 3,
  allow_zero_stock_sales: i === 3,
  offer_price: i === 0 ? 2000 : null,
  is_offer_enabled: i === 0,
  effective_price: i === 0 ? "2000" : i === 2 ? "0" : "1500",
  price_source: i === 0 ? "offer" : "regular",
  version: 1,
  stock: i === 0 || i === 3 ? 0 : i === 2 ? 2.5 : 5,
  is_active: i !== 27,
  is_publish: i === 0,
  publication_version: 1,
  image: i === 0 ? {
    id: "33333333-3333-4333-8333-333333333333",
    url: "/logo-transparent.png",
    mime_type: "image/png",
    width: 107,
    height: 81,
    byte_size: 6314,
  } : null,
  created_at: "2026-10-09",
  updated_at: "2026-10-09",
}));
const invoices: InvoiceEntity[] = Array.from({ length: 28 }, (_, i) => ({
  id: String(501 + i),
  business_id: business.id,
  provider_id: "101",
  provider: providers[0],
  code:
    i === 0
      ? "QA-FACTURA-ACTIVA-001"
      : i === 27
        ? "QA-FACTURA-INACTIVA"
        : "QA-FACTURA-" + (i + 1),
  total_amount: 1500,
  path_storage:
    "https://example.test/archivo-de-factura-con-nombre-largo-" +
    (i + 1) +
    ".pdf",
  data: { issue_date: "2026-10-09" },
  is_active: i !== 27,
  created_at: "2026-10-09",
}));
let failed = false;
let detailSaveFailure = false;
const detailImages = new Map<string, DetailCover[]>();
const detailAttempts = new Map<string, { id: string; product_id: string; status: "pending" | "ready" }>();
const detailReceipts = new Map<string, { request_key: string; status: "committed"; result: {
  product_id: string; version: number; publication_version: number;
} }>();
const absoluteImageUrl = (url: string) => new URL(url, window.location.origin).href;
mainInstance.defaults.adapter = async (request) => {
  await new Promise<void>((resolve) => setTimeout(resolve, params.get("slow") === "1" ? 4500 : 150));
  const url = request.url ?? "",
    q = request.params?.q ?? {};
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
  const reject = (status: number, message: string): never => {
    throw new AxiosError(message, "ERR_BAD_RESPONSE", request, undefined, response({ message }, status));
  };
  console.info(
    "QA request",
    request.method,
    url,
    JSON.stringify(request.params ?? {}),
  );
  const detail = /\/businesses\/([^/]+)\/products\/([^/]+)\/detail(?:\/(.*))?$/.exec(url);
  if (detail) {
    const index = detail[1] === business.id ? products.findIndex(({ id }) => id === detail[2]) : -1;
    if (index === -1 || params.get("denyDetail") === "1") return reject(404, "business:resource_not_found");
    const found = products[index];
    const nested = detail[3] ?? "";
    const version = found.version ?? 1;
    const editorial = found.publication_version ?? 1;
    const imageTemplate = { url: absoluteImageUrl("/logo-transparent.png"), mime_type: "image/png", width: 107, height: 81, byte_size: 6314 };
    const existingImages = detailImages.get(found.id) ?? (found.image ? [{
      ...found.image, position: 1, url: absoluteImageUrl(found.image.url),
    }] : []);
    if (nested === "image-uploads" && request.method === "post") {
      const payload = JSON.parse(String(request.data)) as { request_key: string; expected_product_version: number };
      if (payload.expected_product_version !== version) return reject(409, "product:version_conflict");
      const attempt = detailAttempts.get(payload.request_key) ?? {
        id: payload.request_key, product_id: found.id, status: "pending" as const,
      };
      detailAttempts.set(attempt.id, attempt);
      return response(attempt, 201);
    }
    const upload = /^image-uploads\/([^/]+)(\/content)?$/.exec(nested);
    if (upload) {
      const attempt = detailAttempts.get(upload[1]);
      if (!attempt || found.id !== attempt.product_id) return reject(404, "product:image_not_found");
      if (upload[2] && request.method === "put") attempt.status = "ready";
      return response(attempt);
    }
    if (nested.startsWith("changes/") && request.method === "get") {
      const requestKey = nested.slice("changes/".length);
      return response(detailReceipts.get(requestKey) ?? { status: "unconfirmed", request_key: requestKey });
    }
    if (!nested && request.method === "put") {
      const command = JSON.parse(String(request.data)) as ProductDetailCommand;
      const previous = detailReceipts.get(command.request_key);
      if (previous) return response(previous);
      if (params.get("conflictDetailSave") === "1" && !detailSaveFailure) {
        found.version = version + 1;
        detailSaveFailure = true;
        return reject(409, "product:version_conflict");
      }
      if (command.expected_version !== version ||
          (command.changes?.is_publish !== undefined && command.expected_publication_version !== editorial)) {
        return reject(409, "product:version_conflict");
      }
      const images = command.image_ids?.map((id, position) => {
        const existing = existingImages.find((image) => image.id === id);
        if (!existing && detailAttempts.get(id)?.status !== "ready") return reject(409, "product:image_not_ready");
        return { ...(existing ?? { ...imageTemplate, id }), position: position + 1 };
      });
      const changes = { ...command.changes };
      delete changes.price_update_target_expected_version;
      const commercial = images !== undefined || Object.keys(changes).some((key) => key !== "is_publish");
      const product = products[index] = {
        ...found, ...changes,
        version: version + Number(commercial),
        publication_version: editorial + Number(changes.is_publish !== undefined && changes.is_publish !== found.is_publish),
        ...(images && { image: images[0] ?? null }),
      };
      product.effective_price = String(product.is_offer_enabled ? product.offer_price : product.sale_price);
      product.price_source = product.is_offer_enabled ? "offer" : "regular";
      if (images) detailImages.set(found.id, images);
      const receipt = { request_key: command.request_key, status: "committed" as const, result: {
        product_id: product.id, version: product.version!, publication_version: product.publication_version!,
      } };
      detailReceipts.set(command.request_key, receipt);
      if (params.get("loseDetailSave") === "1" && !detailSaveFailure) {
        detailSaveFailure = true;
        fail();
      }
      return response(receipt);
    }
    if (params.get("error") === "product-detail" && !failed) {
      failed = true;
      fail();
    }
    const provider = providers.find(({ id }) => id === found.provider_id);
    const product = { ...found };
    delete product.provider;
    delete product.image;
    const createdAt = product.created_at ?? "2026-10-09T00:00:00.000Z";
    return response({
      business: { id: business.id, name: business.name },
      product: {
        ...product,
        ocr_price_division: product.ocr_price_division ?? null,
        price_update_rule: product.price_update_rule ?? null,
        price_update_divisor: product.price_update_divisor ?? 1,
        created_at: new Date(createdAt).toISOString(),
        updated_at: new Date(product.updated_at ?? createdAt).toISOString(),
      },
      provider: provider ? { id: provider.id, name: provider.name } : null,
      images: request.params?.gallery === "full" ? existingImages : existingImages.slice(0, 1),
    });
  }
  const commerce = salesFixture(request, products, business.id);
  if (commerce) return commerce;
  if (url.endsWith("/authorization/context")) return response(context);
  if (url.endsWith("/ai-providers/health"))
    return response({
      timestamp: "2026-10-09T12:00:00Z",
      overallStatus: "unknown",
      alerts: [],
      engines: null,
      providers: [],
      summary: {
        totalProviders: 0,
        activeProviders: 0,
        readyProviders: 0,
        warningProviders: 0,
        criticalProviders: 0,
        operationalModes: 0,
        incidentsCount: 0,
      },
    });
  if (request.method === "put" && url.includes("/business/")) {
    if (params.get("failSave") === "1" && !failed) {
      failed = true;
      fail();
    }
    business = { ...business, ...JSON.parse(String(request.data)) };
    return response(business);
  }
  if (url.endsWith("/product-logs") && q.product_id_eq && request.params?.limit === 20) {
    if (params.get("error") === "product-logs" && !failed) {
      failed = true;
      fail();
    }
    const page = Number(request.params.page ?? 1);
    const history: ProductLogEntity[] = q.product_id_eq === products[0].id
      ? Array.from({ length: 22 }, (_, index) => {
        const version = 22 - index;
        const timestamp = new Date(Date.UTC(2026, 11, 1, 2, 35 + (version - 20) * 15)).toISOString();
        return {
          id: `history-${version}`, product_id: products[0].id, code: products[0].code,
          name: products[0].name, measurement_unit: "unit", product_version: version,
          cost_price: 1000, cost_price_tax: 1190, sale_price: 1500 + version * 100,
          stock: version === 22 ? 0 : 5, event_type: version === 1 ? "create" : version === 21 ? "price_rule" : "update",
          changed_fields: version === 22 ? ["sale_price", "stock"] : ["sale_price"],
          created_at: timestamp, updated_at: timestamp,
        };
      })
      : [];
    return response({
      data: history.slice((page - 1) * 20, page * 20),
      meta: { page, limit: 20, total_items: history.length, total_pages: Math.ceil(history.length / 20) },
    });
  }
  if (
    url.endsWith("/product-logs") ||
    (request.method === "post" && url.endsWith("/product-logs/query"))
  )
    return response({
      data: [
        {
          id: "601",
          product_id: "401",
          code: "QA-PRODUCTO-1",
          name: products[0].name,
          cost_price: 800,
          cost_price_tax: 952,
          sale_price: 1200,
          stock: 10,
          created_at: "2026-10-01",
          updated_at: "2026-10-01",
        },
      ],
      meta: { page: 1, limit: 100, total_items: 1, total_pages: 1 },
    });
  if (url.endsWith("/invoices/verify-ia-providers")) return response([]);
  if (request.method !== "get")
    throw new Error("Unexpected synthetic mutation " + url);
  if (
    params.get("error") &&
    url.endsWith("/" + params.get("error")) &&
    Number(request.params?.limit) !== 1 &&
    !failed
  ) {
    failed = true;
    fail();
  }
  if (url.endsWith("/business/" + business.id)) return response(business);
  const list = <
    T extends { is_active?: boolean; name?: string; code?: string | null; barcode?: string | null },
  >(
    records: T[],
  ) => {
    let data = params.get("empty") === "1" ? [] : records;
    if (typeof q.is_active_eq === "boolean")
      data = data.filter((r) => r.is_active === q.is_active_eq);
    for (const field of ["name", "code", "barcode"] as const) {
      const substring = q[`${field}_cont`];
      const exact = q[`${field}_eq`];
      const presence = q[`${field}_presence`];
      if (typeof substring === "string") {
        data = data.filter((r) => r[field]?.toLowerCase().includes(substring.toLowerCase()));
      }
      if (typeof exact === "string") data = data.filter((r) => r[field] === exact);
      if (presence === "present" || presence === "missing") {
        data = data.filter((r) => Boolean(r[field]?.trim()) === (presence === "present"));
      }
    }
    const page = Number(request.params?.page ?? 1),
      limit = Number(request.params?.limit ?? 25);
    return response({
      data: request.params?.all
        ? data
        : data.slice((page - 1) * limit, page * limit),
      meta: {
        page,
        limit,
        total_items: data.length,
        total_pages: Math.ceil(data.length / limit),
      },
    });
  };
  if (url.endsWith("/business")) return list([business]);
  if (url.endsWith("/providers")) return list(providers);
  if (url.endsWith("/products")) {
    const catalogSearch = typeof q.catalog_search === "string" ? q.catalog_search.trim().toLowerCase() : "";
    const nameSearch = typeof q.search === "string" ? q.search.trim().toLowerCase() : "";
    const requestedIds = Array.isArray(q.id_in) ? new Set(q.id_in.map(String))
      : typeof q.id_in === "string" ? new Set(q.id_in.split(",")) : null;
    const matching = products.filter((product) =>
      (!requestedIds || requestedIds.has(product.id)) &&
      (!catalogSearch || [product.barcode, product.code, product.alias, product.name].some((field) =>
        field?.toLowerCase().includes(catalogSearch))) &&
      (!nameSearch || [product.alias, product.name].some((field) => field?.toLowerCase().includes(nameSearch))) &&
      (typeof q.tracked_stock_lteq !== "number" ||
        (product.track_stock && product.stock <= q.tracked_stock_lteq)) &&
      (typeof q.sellable_stock_eq !== "boolean" ||
        (!product.track_stock || product.allow_zero_stock_sales || product.stock > 0) === q.sellable_stock_eq),
    );
    return list(matching);
  }
  if (url.endsWith("/invoices")) return list(invoices);

  if (/providers\/101\/contacts$/.test(url))
    return response({
      data: [
        {
          id: "701",
          provider_id: "101",
          version: 1,
          name: "Contacto de prueba",
          description: "Contacto comercial de prueba",
          phone: [{ number: "+56912345678" }],
          email: "nombre.comercial-largo-para-validar@example.test",
          schedule: {
            monday: [
              {
                from: "09:00",
                to: "17:00",
                description: "Atención de proveedores",
              },
            ],
          },
          is_active: true,
          created_at: "2026-10-09",
          updated_at: "2026-10-09",
        },
      ] satisfies ProviderContact[],
      meta: { page: 1, limit: 25, total_items: 1, total_pages: 1 },
    });
  if (
    url.endsWith("/users") ||
    url.endsWith("/business-actions") ||
    url.endsWith("/ai-providers")
  )
    return list([]);
  throw new Error("Unexpected synthetic URL " + url);
};
const client = new QueryClient({
  queryCache: new QueryCache({ onError: notifyHttpError }),
  defaultOptions: { queries: { retry: false, staleTime: Infinity } },
});
client.setQueryData(["authorization", "context", actorId], context);
const router = createMemoryRouter(productionRouter.routes, {
  initialEntries: [
    params.get("list") === "1"
      ? "/business"
      : "/business/" + business.id + (initialProductId
        ? `/products/${encodeURIComponent(initialProductId)}`
        : params.get("section") ? `?section=${params.get("section")}` : ""),
  ],
});
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={client}>
    <MUIProvider>
      <RouterProvider router={router} />
    </MUIProvider>
  </QueryClientProvider>,
);
