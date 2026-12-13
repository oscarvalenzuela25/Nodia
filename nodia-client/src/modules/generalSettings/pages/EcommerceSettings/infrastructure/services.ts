import { z } from "zod";
import { demoStorefrontLimits, isStorefrontPrice, isText } from "../../../../../../../shared/ecommerce/demo-channel";
import {
  isReferenceImage, isReferenceLocale, isReferenceRevision, isReferenceStorefront, referenceProductLimit, referenceScenarios,
} from "../../../../../../../shared/ecommerce/reference-channel";
import type { ReferenceScenarioKind, ReferenceStorefront } from "../../../../../../../shared/ecommerce/reference-channel";
import { mainInstance } from "../../../../../config/api";
import { apiPath } from "../../../../../config/apiPath";

const base = "/ecommerce/reference";
const timeout = 5000;
const version = z.string().regex(/^(0|[1-9]\d{0,18})$/u);
const revision = z.string().refine(isReferenceRevision);
const state = z.enum(["inactive", "unpublished", "published"]);
const scenario = z.strictObject({ kind: z.enum(referenceScenarios), version });
const reference = z.strictObject({ businessId: z.uuid(), state, revision: revision.nullable() })
  .refine(value => (value.state === "published") === (value.revision !== null));
const settingsSchema = z.strictObject({ reference: reference.nullable(), scenario });

const themeColor = z.string().regex(/^#[0-9a-f]{6}$/iu);
const productSchema = z.strictObject({
  id: z.uuidv4(),
  title: z.string().refine(value => isText(value, demoStorefrontLimits.productTitle, true)),
  description: z.string().refine(value => isText(value, demoStorefrontLimits.productDescription)),
  price: z.custom<number | null>(isStorefrontPrice),
  image: z.strictObject({ id: z.uuidv4(), digest: z.string().regex(/^[0-9a-f]{64}$/u) }).nullable(),
});
const catalog = z.strictObject({
  revision,
  name: z.string().refine(value => isText(value, demoStorefrontLimits.name, true)),
  description: z.string().refine(value => isText(value, demoStorefrontLimits.description)),
  locale: z.string().refine(isReferenceLocale),
  theme: z.strictObject({ background: themeColor, accent: themeColor }),
  products: z.array(productSchema).max(referenceProductLimit),
  hasMore: z.boolean(),
});
const catalogResponse = z.strictObject({ state, storefront: catalog.nullable() })
  .refine(value => (value.state === "published") === (value.storefront !== null));

export type ReferenceSettings = z.infer<typeof settingsSchema>;
export type ScenarioIntent = { kind: ReferenceScenarioKind; expectedVersion: string; requestKey: string };

export async function readReferenceSettings(signal?: AbortSignal): Promise<ReferenceSettings> {
  const { data } = await mainInstance.get<unknown>(apiPath(base + "/settings"), { signal, timeout });
  return settingsSchema.parse(data);
}

export async function saveReferenceScenario({ kind, expectedVersion, requestKey }: ScenarioIntent, signal: AbortSignal) {
  const { data } = await mainInstance.put<unknown>(apiPath(base + "/settings/scenario"), { kind, expectedVersion }, {
    signal, timeout, headers: { "Idempotency-Key": requestKey },
  });
  return scenario.parse(data);
}

async function readCover(image: z.infer<typeof productSchema>["image"], revision: string, signal: AbortSignal) {
  if (!image) return null;
  const { data } = await mainInstance.get<Blob>(apiPath(base + "/storefront/media/" + image.id + "/" + image.digest), {
    params: { revision }, responseType: "blob", signal, timeout,
  });
  return isReferenceImage(data) ? data : null;
}

export async function readReferenceStorefront(expectedRevision: string, signal: AbortSignal): Promise<ReferenceStorefront | null> {
  const { data } = await mainInstance.get<unknown>(apiPath(base + "/storefront"), { signal, timeout });
  const { storefront } = catalogResponse.parse(data);
  if (storefront?.revision !== expectedRevision) return null;

  const productViews: ReferenceStorefront["products"] = [];
  let remainingBytes = demoStorefrontLimits.totalImageBytes;
  for (let offset = 0; offset < storefront.products.length; offset += 4) {
    signal.throwIfAborted();
    const batch = storefront.products.slice(offset, offset + 4);
    const blobs = await Promise.all(batch.map(product => readCover(product.image, expectedRevision, signal)));
    for (const [index, product] of batch.entries()) {
      const blob = blobs[index];
      const image = blob && blob.size <= remainingBytes ? blob : null;
      remainingBytes -= image?.size ?? 0;
      productViews.push({ ...product, image });
    }
  }
  const projection = { ...storefront, products: productViews };
  if (!isReferenceStorefront(projection)) throw new Error("Invalid ecommerce reference storefront");
  return projection;
}
