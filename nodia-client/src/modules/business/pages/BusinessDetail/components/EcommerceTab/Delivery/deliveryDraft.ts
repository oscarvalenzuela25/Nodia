import { z } from "zod";
import type { DeliveryConfig, DeliveryMethod } from "./schemas";

const key = "business:ecommerce.delivery_settings.";
const clock = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const currencyAmount = /^(?:0|[1-9]\d{0,17})$/;
const dayCount = /^[1-9]\d{0,2}$/;
const code = /^[A-Z0-9-]{1,16}$/;
const dateOnly = /^[1-9]\d{3}-\d{2}-\d{2}$/;
const controlCharacters = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u;

const methodFields = z.object({
  id: z.string(),
  feeMinor: z.string().trim(),
  minDays: z.string().trim(),
  maxDays: z.string().trim(),
  startTime: z.string(),
  endTime: z.string(),
});

const pickupFields = methodFields.extend({
  instructions: z.string().trim(),
});

const zoneFields = methodFields.extend({
  regionCode: z.string().trim(),
  communeCodes: z.string(),
  excludedVariantIds: z.array(z.string()),
  hasCarrierHandoff: z.boolean(),
  carrierStartTime: z.string(),
  carrierEndTime: z.string(),
});

function tokens(text: string) {
  return text.trim().split(/[\s,]+/).filter(Boolean);
}

function validDate(value: string) {
  if (!dateOnly.test(value)) return false;
  const parsed = new Date(value);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function validDays(value: string) {
  return dayCount.test(value) && Number(value) <= 365;
}

export const deliveryDraftSchema = z.object({
  locationId: z.string(),
  cutoff: z.string(),
  businessDates: z.string(),
  hasPickup: z.boolean(),
  hasShipping: z.boolean(),
  pickup: pickupFields,
  zones: z.array(zoneFields),
}).superRefine((value, ctx) => {
  const error = (path: (string | number)[], message: string) => {
    ctx.addIssue({ code: "custom", path, message: key + message });
  };

  const checkWindow = (startTime: string, endTime: string, startPath: (string | number)[],
    endPath: (string | number)[]) => {
    if (!clock.test(startTime)) error(startPath, "invalid_time");
    if (!clock.test(endTime)) error(endPath, "invalid_time");
    else if (clock.test(startTime) && endTime <= startTime) error(endPath, "invalid_window");
  };

  const checkMethod = (form: z.infer<typeof methodFields>, path: (string | number)[]) => {
    if (!currencyAmount.test(form.feeMinor)) error([...path, "feeMinor"], "invalid_fee");
    if (!validDays(form.minDays)) error([...path, "minDays"], "invalid_days");
    if (!validDays(form.maxDays)) error([...path, "maxDays"], "invalid_days");
    else if (validDays(form.minDays) && Number(form.maxDays) < Number(form.minDays)) {
      error([...path, "maxDays"], "invalid_day_range");
    }
    checkWindow(form.startTime, form.endTime, [...path, "startTime"], [...path, "endTime"]);
  };

  if (!value.locationId) error(["locationId"], "required_location");
  if (!clock.test(value.cutoff)) error(["cutoff"], "invalid_time");
  const dates = tokens(value.businessDates);
  if (!dates.length || dates.length > 730 || dates.some(date => !validDate(date)) || new Set(dates).size !== dates.length) {
    error(["businessDates"], "invalid_dates");
  }
  if (!value.hasPickup && !value.hasShipping) error(["hasPickup"], "required_method");

  if (value.hasPickup) {
    checkMethod(value.pickup, ["pickup"]);
    if (!value.pickup.instructions || value.pickup.instructions.length > 300
        || controlCharacters.test(value.pickup.instructions)) {
      error(["pickup", "instructions"], "invalid_instructions");
    }
  }
  if (!value.hasShipping) return;
  if (!value.zones.length || value.zones.length > 100) error(["zones"], "invalid_zones");

  const destinations = new Set<string>();
  value.zones.forEach((zone, index) => {
    const path = ["zones", index];
    checkMethod(zone, path);
    const region = zone.regionCode.toUpperCase();
    if (!code.test(region)) error([...path, "regionCode"], "invalid_region");
    const communes = tokens(zone.communeCodes.toUpperCase());
    if (!communes.length || communes.length > 100 || communes.some(commune => !code.test(commune))) {
      error([...path, "communeCodes"], "invalid_communes");
    } else {
      const keys = communes.map(commune => region + "/" + commune);
      if (new Set(keys).size !== keys.length || keys.some(key => destinations.has(key))) {
        error([...path, "communeCodes"], "duplicate_commune");
      }
      keys.forEach(key => destinations.add(key));
    }

    if (zone.hasCarrierHandoff) checkWindow(zone.carrierStartTime, zone.carrierEndTime,
      [...path, "carrierStartTime"], [...path, "carrierEndTime"]);
  });
});

export type DeliveryDraft = z.infer<typeof deliveryDraftSchema>;

function methodFieldsFromConfig(config?: DeliveryMethod): z.infer<typeof methodFields> {
  return {
    id: config?.id ?? "",
    feeMinor: config?.feeMinor ?? "",
    minDays: config ? String(config.minDays) : "",
    maxDays: config ? String(config.maxDays) : "",
    startTime: config?.startTime ?? "",
    endTime: config?.endTime ?? "",
  };
}

export function emptyDeliveryZone(): DeliveryDraft["zones"][number] {
  return {
    ...methodFieldsFromConfig(),
    id: crypto.randomUUID(),
    regionCode: "",
    communeCodes: "",
    excludedVariantIds: [],
    hasCarrierHandoff: false,
    carrierStartTime: "",
    carrierEndTime: "",
  };
}

export function deliveryValues(config: DeliveryConfig | null): DeliveryDraft {
  const pickup = config?.pickup;
  return {
    locationId: config?.locationId ?? "",
    cutoff: config?.cutoff ?? "",
    businessDates: config?.businessDates.join("\n") ?? "",
    hasPickup: Boolean(pickup),
    hasShipping: Boolean(config?.zones.length),
    pickup: { ...methodFieldsFromConfig(pickup ?? undefined), instructions: pickup?.instructions ?? "" },
    zones: config?.zones.map(zone => ({
      ...methodFieldsFromConfig(zone),
      regionCode: zone.regionCode,
      communeCodes: zone.communeCodes.join(", "),
      excludedVariantIds: zone.excludedVariantIds,
      hasCarrierHandoff: Boolean(zone.carrierHandoff),
      carrierStartTime: zone.carrierHandoff?.startTime ?? "",
      carrierEndTime: zone.carrierHandoff?.endTime ?? "",
    })) ?? [],
  };
}

function deliveryMethod({ id, feeMinor, minDays, maxDays, startTime, endTime }: z.infer<typeof methodFields>): DeliveryMethod {
  return { id, feeMinor, minDays: Number(minDays), maxDays: Number(maxDays), startTime, endTime };
}

export function deliveryConfig(values: DeliveryDraft, timeZone: string): DeliveryConfig {
  return {
    currency: "CLP",
    timeZone,
    locationId: values.locationId,
    cutoff: values.cutoff,
    businessDates: tokens(values.businessDates).sort(),
    pickup: values.hasPickup ? { ...deliveryMethod(values.pickup), instructions: values.pickup.instructions } : null,
    zones: values.hasShipping ? values.zones.map(zone => ({
      ...deliveryMethod(zone),
      countryCode: "CL",
      regionCode: zone.regionCode.toUpperCase(),
      communeCodes: tokens(zone.communeCodes.toUpperCase()),
      excludedVariantIds: zone.excludedVariantIds,
      ...(zone.hasCarrierHandoff && {
        carrierHandoff: { startTime: zone.carrierStartTime, endTime: zone.carrierEndTime },
      }),
    })) : [],
  };
}
