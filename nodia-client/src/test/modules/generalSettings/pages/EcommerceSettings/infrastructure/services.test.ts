import { beforeEach, expect, it, vi } from "vitest";
import envs from "../../../../../../config/.envs";
import { mainInstance } from "../../../../../../config/api";
import { readReferenceSettings, readReferenceStorefront } from "../../../../../../modules/generalSettings/pages/EcommerceSettings/infrastructure/services";

vi.mock("../../../../../../config/api", () => ({ mainInstance: { get: vi.fn() } }));
vi.mock("../../../../../../config/.envs", () => ({ default: { API_URL: "" } }));

const get = vi.mocked(mainInstance.get);
const imageId = "bd9ea884-01ea-4456-90b2-59c20a81676d";
const productId = "685f08c6-189c-4bf3-9d43-fc793f52c0e4";
const digest = "1".repeat(64);
const revision = "2:1:0";
const storefront = {
  revision, name: "Reference store", description: "", locale: "es-CL", hasMore: false,
  theme: { background: "#fffaf3", accent: "#735538" },
  products: [{ id: productId, title: "Published product", description: "", price: 0, image: { id: imageId, digest } }],
};

beforeEach(() => {
  get.mockReset();
  envs.API_URL = "";
});

it("does not request private media for a response from a superseded revision", async () => {
  get.mockResolvedValueOnce({ data: { state: "published", storefront } });
  const signal = new AbortController().signal;
  await expect(readReferenceStorefront("3:1:0", signal)).resolves.toBeNull();
  expect(get).toHaveBeenCalledTimes(1);
});

it.each([
  { apiBase: "", prefix: "/api/v1" },
  { apiBase: "/api/v1", prefix: "" },
])("requests a cover through authenticated Server with the exact published revision (API base $apiBase)", async ({ apiBase, prefix }) => {
  envs.API_URL = apiBase;
  const image = new Blob(["jpeg fixture"], { type: "image/jpeg" });
  get.mockResolvedValueOnce({ data: { state: "published", storefront } }).mockResolvedValueOnce({ data: image });
  const signal = new AbortController().signal;
  const result = await readReferenceStorefront(revision, signal);
  expect(result?.products[0]).toMatchObject({ price: 0, image });
  expect(get).toHaveBeenNthCalledWith(1, prefix + "/ecommerce/reference/storefront", expect.objectContaining({ signal }));
  expect(get).toHaveBeenLastCalledWith(prefix + "/ecommerce/reference/storefront/media/" + imageId + "/" + digest,
    expect.objectContaining({ params: { revision }, responseType: "blob", signal }));
});

it("rejects a published state missing its revision and unexpected private fields", async () => {
  get.mockResolvedValueOnce({
    data: { reference: { businessId: productId, state: "published", revision: null }, scenario: { kind: "normal", version: "0" } },
  });
  await expect(readReferenceSettings()).rejects.toThrow();
  get.mockResolvedValueOnce({ data: { state: "published", storefront: { ...storefront, actorId: "1" } } });
  await expect(readReferenceStorefront(revision, new AbortController().signal)).rejects.toThrow();
  expect(get).toHaveBeenCalledTimes(2);
});
