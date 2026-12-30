import { Blob as NodeBlob } from "node:buffer";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import useAuthStore from "../../../../store/authStore";

const storage = vi.hoisted(() => ({ value: undefined as unknown, blocked: false }));
vi.mock("../../../../demo/demoStorage", async importOriginal => {
  const module = await importOriginal<typeof import("../../../../demo/demoStorage")>();
  return {
    ...module,
    readDemoRecord: async () => structuredClone(storage.value),
    writeDemoAggregate: async (_store: string, update: (current: unknown) => { data: unknown; result: unknown }) => {
      const next = update(structuredClone(storage.value));
      if (storage.blocked) throw new module.DemoStorageError("quota");
      storage.value = structuredClone(next.data);
      return next.result;
    },
  };
});

let images: typeof import("../../../../modules/business/infrastructure/demoProductImage");
let catalog: typeof import("../../../../modules/business/infrastructure/demoBusinessCatalog");
let aggregate: typeof import("../../../../modules/business/infrastructure/demoBusinessState");
const businessId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const otherBusinessId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const now = "2026-12-01T03:55:00.000Z";
const product = { business_id: businessId, name: "Producto de prueba", cost_price: 10, cost_price_tax: 12, sale_price: 20 };

function jpeg(width = 1, height = 1, mime = "image/jpeg") {
  // Synthetic marker fixture for dimension validation. Browser QA decodes a real image.
  return new Blob([Uint8Array.from([0xff, 0xd8, 0xff, 0xc0, 0, 11, 8, height >> 8, height & 255,
    width >> 8, width & 255, 1, 1, 0x11, 0, 0xff, 0xd9])], { type: mime });
}

beforeAll(async () => {
  vi.stubGlobal("Blob", NodeBlob);
  images = await import("../../../../modules/business/infrastructure/demoProductImage");
  catalog = await import("../../../../modules/business/infrastructure/demoBusinessCatalog");
  aggregate = await import("../../../../modules/business/infrastructure/demoBusinessState");
});
afterAll(() => vi.unstubAllGlobals());
beforeEach(() => {
  vi.stubEnv("VITE_DEMO_MODE", "true");
  const state = aggregate.parseBusinessDemo(undefined);
  state.businesses.push(...[businessId, otherBusinessId].map((id, index) => ({ id, name: `Negocio ${index + 1}`,
    is_active: true, translates: [], revision: 1, created_at: now, updated_at: now })));
  storage.value = state;
  storage.blocked = false;
});
afterEach(() => {
  useAuthStore.getState().logout();
  vi.unstubAllEnvs();
});

describe("fotos locales de productos", () => {
  it("valida el tipo declarado, los límites de archivo y dimensiones y las dimensiones JPEG almacenadas", async () => {
    expect(await images.readProductImageDimensions(jpeg(320, 200))).toEqual({ width: 320, height: 200 });
    await expect(images.readProductImageDimensions(jpeg(1, 1, "image/png"))).rejects.toMatchObject({ code: "invalid" });
    await expect(images.readProductImageDimensions(jpeg(8192, 8192))).rejects.toMatchObject({ code: "invalid" });
    await expect(images.readProductImageDimensions(new Blob([new Uint8Array(8 * 1024 * 1024 + 1)], { type: "image/jpeg" })))
      .rejects.toMatchObject({ code: "invalid" });
    await expect(images.validateDemoProductImage({ blob: jpeg(), width: 2, height: 1 })).rejects.toMatchObject({ code: "invalid" });
  });

  it("guarda, conserva y retira la foto con el producto y rechaza lecturas de otro negocio o una cuenta", async () => {
    const photo = { kind: "replace", image: { blob: jpeg(), width: 1, height: 1 } } as const;
    const saved = await catalog.createDemoProduct(product, photo);
    expect((await catalog.getDemoProductImage(businessId, saved.id))?.type).toBe("image/jpeg");
    await expect(catalog.getDemoProductImage(otherBusinessId, saved.id)).rejects.toMatchObject({ key: "product:not_found" });
    await catalog.updateDemoProduct(businessId, saved.id, { expected_version: 1, name: "Renombrado" });
    expect((await catalog.getDemoProductImage(businessId, saved.id))?.size).toBe(photo.image.blob.size);
    await catalog.updateDemoProduct(businessId, saved.id, { expected_version: 2 }, { kind: "remove" });
    expect(await catalog.getDemoProductImage(businessId, saved.id)).toBeNull();
    expect((await catalog.getDemoProduct(businessId, saved.id)).name).toBe("Renombrado");
    useAuthStore.setState({ sessionStatus: "authenticated" });
    await expect(catalog.getDemoProductImage(businessId, saved.id)).rejects.toMatchObject({ name: "AbortError" });
  });

  it("preserva la foto y los campos ante reemplazo obsoleto o fallo de escritura", async () => {
    const first = { kind: "replace", image: { blob: jpeg(), width: 1, height: 1 } } as const;
    const second = { kind: "replace", image: { blob: jpeg(2), width: 2, height: 1 } } as const;
    const saved = await catalog.createDemoProduct(product, first);
    await expect(catalog.updateDemoProduct(businessId, saved.id, { expected_version: 2 }, second))
      .rejects.toMatchObject({ key: "product:version_conflict" });
    storage.blocked = true;
    await expect(catalog.updateDemoProduct(businessId, saved.id, { expected_version: 1, name: "Cambio rechazado" }, second))
      .rejects.toMatchObject({ code: "quota" });
    const state = aggregate.parseBusinessDemo(storage.value);
    expect(state.products[0]).toMatchObject({ version: 1, name: product.name });
    expect(state.productImages?.[saved.id]).toMatchObject({ width: 1, height: 1 });
  });

  it("proyecta la foto vigente para los lectores de catálogo del mismo negocio", async () => {
    const original = { blob: jpeg(320, 200), width: 320, height: 200 };
    const replacement = { blob: jpeg(160, 80), width: 160, height: 80 };
    const saved = await catalog.createDemoProduct({ ...product, barcode: "000123" }, { kind: "replace", image: original });
    const query = (business: string, includes = true) => ({ includes, q: { business_id_eq: business } });

    const initial = (await catalog.getDemoProducts(query(businessId))).data[0];
    expect(await initial.localPhoto?.arrayBuffer()).toEqual(await original.blob.arrayBuffer());
    expect((await catalog.getDemoProducts(query(businessId, false))).data[0].localPhoto).toBeUndefined();
    expect((await catalog.getDemoProducts(query(otherBusinessId))).data).toEqual([]);

    await catalog.updateDemoProduct(businessId, saved.id, { expected_version: 1 }, { kind: "replace", image: replacement });
    const scanned = await catalog.getDemoProductByBarcode(businessId, "000123");
    expect(await scanned?.localPhoto?.arrayBuffer()).toEqual(await replacement.blob.arrayBuffer());

    await catalog.updateDemoProduct(businessId, saved.id, { expected_version: 2 }, { kind: "remove" });
    expect((await catalog.getDemoProducts(query(businessId))).data[0]).toMatchObject({ id: saved.id, version: 3 });
    expect((await catalog.getDemoProduct(businessId, saved.id)).localPhoto).toBeUndefined();
  });
});
