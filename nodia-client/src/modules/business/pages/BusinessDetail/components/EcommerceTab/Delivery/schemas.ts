import { z } from "zod";

const version = z.string().regex(/^(?:0|[1-9]\d{0,18})$/);
const time = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
const days = z.number().int().min(1).max(365);
const destinationCode = z.string().regex(/^[A-Z0-9-]{1,16}$/);
const date = z.iso.date().refine(value => !value.startsWith("0"));

const deliveryMethodSchema = z.object({
  id: z.uuid(),
  feeMinor: z.string().regex(/^(?:0|[1-9]\d{0,17})$/),
  minDays: days,
  maxDays: days,
  startTime: time,
  endTime: time,
});

const deliveryWindow = z.object({ startTime: time, endTime: time })
  .refine(window => window.endTime > window.startTime, { path: ["endTime"] });

const validateMethod = ({ minDays, maxDays, startTime, endTime }: z.infer<typeof deliveryMethodSchema>) =>
  minDays <= maxDays && startTime < endTime;

const deliveryZoneSchema = deliveryMethodSchema.extend({
  countryCode: z.literal("CL"),
  regionCode: destinationCode,
  communeCodes: z.array(destinationCode).min(1).max(100),
  excludedVariantIds: z.array(z.uuid()).max(500),
  carrierHandoff: deliveryWindow.optional(),
}).refine(validateMethod);

const pickupSchema = deliveryMethodSchema.extend({ instructions: z.string().min(1).max(300) }).refine(validateMethod);

export const deliveryConfigSchema = z.object({
  currency: z.literal("CLP"),
  locationId: z.uuid(),
  timeZone: z.string().min(1).max(64),
  businessDates: z.array(date).min(1).max(730)
    .refine(dates => dates.every((day, index) => !index || day > dates[index - 1])),
  cutoff: time,
  pickup: pickupSchema.nullable(),
  zones: z.array(deliveryZoneSchema).max(100),
}).refine(config => config.pickup !== null || config.zones.length > 0);

export const deliveryConfigStateSchema = z.object({
  version,
  draft: deliveryConfigSchema.nullable(),
  publishedRevisionId: z.uuid().nullable(),
}).refine(state => state.version === "0"
  ? state.draft === null && state.publishedRevisionId === null
  : state.draft !== null);

export const deliveryLocationsSchema = z.object({
  items: z.array(z.object({ id: z.uuid(), code: z.string().min(1), name: z.string().min(1), isActive: z.boolean() })),
});

export type DeliveryMethod = z.infer<typeof deliveryMethodSchema>;
export type DeliveryZone = z.infer<typeof deliveryZoneSchema>;
export type DeliveryConfig = z.infer<typeof deliveryConfigSchema>;
export type DeliveryConfigState = z.infer<typeof deliveryConfigStateSchema>;
