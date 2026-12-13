import { describe, expect, it } from "vitest";
import {
  readDemoOrigin, readDemoStorefrontMessage, readDemoViewerConnect, readDemoViewerReady,
} from "../../../../shared/ecommerce/demo-channel";
import type { DemoStorefront } from "../../../../shared/ecommerce/demo-channel";

const nonce = "889e9022-d937-4e2e-a759-fad64de7121e";
const storefront: DemoStorefront = {
  revision: nonce,
  name: "Local store",
  description: "",
  locale: "es",
  products: [{
    id: "0ba14992-577f-420e-8d39-db237df98f4b",
    title: "Synthetic product",
    description: "",
    category: null,
    unit: null,
    price: 0,
    options: [],
    image: new Blob(["sample"], { type: "image/jpeg" }),
  }],
};
const view = { type: "view", revision: 1, storefront };

describe("the demo storefront wire contract", () => {
  it("allows canonical tuple origins and rejects paths, opaque origins and insecure remote hosts", () => {
    expect(readDemoOrigin("https://ecommerce.nodia-tools.cv")).toBe("https://ecommerce.nodia-tools.cv");
    expect(readDemoOrigin("http://shop.ecommerce-lab.localhost:43232")).toBe("http://shop.ecommerce-lab.localhost:43232");
    for (const origin of ["null", "*", "https://ecommerce.nodia-tools.cv/demo", "https://x@y.test",
      "http://ecommerce.nodia-tools.cv", "https://ecommerce.nodia-tools.cv:443"]) {
      expect(readDemoOrigin(origin)).toBeNull();
    }
  });

  it("validates the protocol and nonce before transferring a port", () => {
    const ready = { type: "nodia:ecommerce-demo:ready", protocol: 1, nonce };
    expect(readDemoViewerReady(ready)).toEqual(ready);
    expect(readDemoViewerReady({ ...ready, nonce: "missing" })).toBeNull();
    expect(readDemoViewerReady({ ...ready, protocol: 2 })).toBeNull();
    expect(readDemoViewerConnect(ready)).toBeNull();
  });

  it("preserves zero price and rejects payloads with extra fields or unsupported media", () => {
    expect(readDemoStorefrontMessage(view)).toEqual(view);
    expect(readDemoStorefrontMessage({ ...view, revision: 0 })).toBeNull();
    expect(readDemoStorefrontMessage({ ...view, storefront: { ...storefront, ownerId: "account-data" } })).toBeNull();
    const product = { ...storefront.products[0], image: new Blob(["test"], { type: "image/svg+xml" }) };
    expect(readDemoStorefrontMessage({ ...view, storefront: { ...storefront, products: [product] } })).toBeNull();
    expect(readDemoStorefrontMessage({ ...view, storefront: null })).toEqual({ ...view, storefront: null });
  });
});
