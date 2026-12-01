import { z } from "zod";
import { parsePhoneNumberFromString } from "libphonenumber-js/max";
import { isCivilDate } from "../../../../../../../../utils/civilDates";
import { normalizedPhone } from "../../../../../../../../utils/phoneNumbers";
export { normalizedPhone } from "../../../../../../../../utils/phoneNumbers";
import {
  CONTACT_DAYS,
  type ContactDay,
  type ContactSchedule,
  type ContactValues,
  type ProviderContact,
} from "../ProviderContacts/types";
const daySchema = z.object({
  from: z.string(),
  to: z.string(),
  timePending: z.boolean(),
  description: z.string().max(255, "provider_contacts:too_long"),
});
export const contactFormSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "provider_contacts:required")
      .max(255, "provider_contacts:too_long"),
    phone: z
      .array(
        z.object({
          country: z.string(),
          number: z.string().max(40, "provider_contacts:invalid_phone"),
        }),
      )
      .max(10, "provider_contacts:phone_limit"),
    email: z
      .string()
      .trim()
      .max(254, "provider_contacts:too_long")
      .refine(
        (value) => !value || z.email().safeParse(value).success,
        "provider_contacts:invalid_email",
      ),
    schedule: z.record(z.enum(CONTACT_DAYS), daySchema),
    visit_date: z.string().refine(value => !value || isCivilDate(value), "provider_contacts:demo_visit_date_invalid").optional(),
    description: z.string().max(2000, "provider_contacts:too_long"),
    is_active: z.boolean(),
  })
  .superRefine((values, ctx) => {
    const seen = new Set<string>();
    values.phone.forEach((p, index) => {
      if (!p.number.trim()) return;
      const number = normalizedPhone(p.country, p.number);
      if (!number)
        ctx.addIssue({
          code: "custom",
          path: ["phone", index, "number"],
          message: "provider_contacts:invalid_phone",
        });
      else if (seen.has(number))
        ctx.addIssue({
          code: "custom",
          path: ["phone", index, "number"],
          message: "provider_contacts:duplicate_phone",
        });
      else seen.add(number);
    });
    for (const day of CONTACT_DAYS) {
      const range = values.schedule[day];
      if (range.timePending) continue;
      if (!range.from && !range.to && !range.description.trim()) continue;
      const time = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
      if (!time.test(range.from))
        ctx.addIssue({
          code: "custom",
          path: ["schedule", day, "from"],
          message: "provider_contacts:invalid_time",
        });
      if (
        !time.test(range.to) ||
        (time.test(range.from) && range.from >= range.to)
      )
        ctx.addIssue({
          code: "custom",
          path: ["schedule", day, "to"],
          message: "provider_contacts:invalid_range",
        });
    }
  });
export type ContactForm = z.infer<typeof contactFormSchema>;
export function defaultContactForm(contact?: ProviderContact): ContactForm {
  return {
    name: contact?.name ?? "",
    email: contact?.email ?? "",
    description: contact?.description ?? "",
    is_active: contact?.is_active ?? true,
    phone: contact?.phone.length
      ? contact.phone.map((phone) => {
          const parsed = parsePhoneNumberFromString(phone.number);
          return {
            country: parsed?.country ?? "CL",
            number: parsed?.nationalNumber ?? phone.number,
          };
        })
      : [{ country: "CL", number: "" }],
    schedule: Object.fromEntries(
      CONTACT_DAYS.map((day) => {
        const visit = contact?.schedule[day]?.[0];
        return [
          day,
          {
            from: visit?.from ?? "",
            to: visit?.to ?? "",
            timePending: visit?.from === null,
            description: visit?.description ?? "",
          },
        ];
      }),
    ) as Record<ContactDay, z.infer<typeof daySchema>>,
  };
}
export function contactPayload(
  form: ContactForm,
  previousSchedule?: ContactSchedule,
): ContactValues {
  const parsed = contactFormSchema.parse(form);
  const schedule: ContactSchedule = {};
  for (const day of CONTACT_DAYS) {
    const visit = parsed.schedule[day];
    if (!visit.timePending && !visit.from) {
      if (previousSchedule?.[day]?.[0]?.from === null) schedule[day] = [];
      continue;
    }
    const description = visit.description.trim();
    const hours = visit.timePending
      ? { from: null, to: null }
      : { from: visit.from, to: visit.to };
    schedule[day] = [{ ...hours, ...(description ? { description } : {}) }];
  }
  return {
    name: parsed.name,
    email: parsed.email || null,
    description: parsed.description.trim() || null,
    is_active: parsed.is_active,
    phone: parsed.phone
      .filter((p) => p.number.trim())
      .map((p) => ({ number: normalizedPhone(p.country, p.number)! })),
    schedule,
  };
}
