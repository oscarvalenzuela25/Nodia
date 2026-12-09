import type { TFunction } from "i18next";
import { z } from "zod";

export function normalizeCvVersionName(name: string): string {
  return name.trim().normalize("NFC");
}

export const cvVersionNameSchema = z.string()
  .transform(normalizeCvVersionName)
  .refine(name => name.length > 0, { message: "version_name_required" })
  .refine(name => Array.from(name).length <= 200, { message: "version_name_too_long" })
  .refine(name => /^[^\p{Cc}\p{Cs}\p{Bidi_Control}]*$/u.test(name), { message: "version_name_invalid" });

export function cvVersionDefaultName(number: number, title: string, t: TFunction): string {
  return t("version_named", { number, title });
}
