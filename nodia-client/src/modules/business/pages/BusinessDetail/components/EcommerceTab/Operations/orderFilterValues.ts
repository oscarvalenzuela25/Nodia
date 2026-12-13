import { z } from "zod";
import { addCivilDays, isCivilDate } from "../../../../../../../utils/civilDates";
import { fulfillmentStates, orderStates, paymentStates, revision } from "./orderSchemas";

const day = z.string().refine(value => value === "" || isCivilDate(value));
export const orderFilterForm = z.object({
  orderNumber: z.string().refine(value => value === "" || (
    revision.safeParse(value).success && BigInt(value) <= 9223372036854775807n
  )),
  from: day,
  through: day,
  orderState: z.enum(["", ...orderStates]),
  paymentState: z.enum(["", ...paymentStates]),
  fulfillmentState: z.enum(["", ...fulfillmentStates]),
}).refine(({ from, through }) => !from || !through || from <= through, { path: ["through"] });

export type OrderFilterForm = z.infer<typeof orderFilterForm>;
export const emptyOrderFilters: OrderFilterForm = {
  orderNumber: "", from: "", through: "", orderState: "", paymentState: "", fulfillmentState: "",
};

/** Find the first instant of the civil date even if local midnight is skipped. */
export function startOfCivilDay(day: string, timeZone: string) {
  if (!isCivilDate(day)) throw new Error("Invalid civil date");
  const format = new Intl.DateTimeFormat("en", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
  const dayAt = (instant: number) => {
    const parts = format.formatToParts(instant);
    return ["year", "month", "day"].map(type => parts.find(part => part.type === type)?.value).join("-");
  };
  const anchor = Date.parse(day + "T00:00:00Z");
  let from = anchor - 86_400_000;
  let to = anchor + 86_400_000;
  while (from < to) {
    const middle = Math.floor((from + to) / 2);
    if (dayAt(middle) < day) from = middle + 1;
    else to = middle;
  }
  if (dayAt(from) !== day) throw new Error("Unavailable civil date");
  return new Date(from).toISOString();
}

export function orderFilters(values: OrderFilterForm, timeZone: string) {
  const { from, through, orderNumber, orderState, paymentState, fulfillmentState } = orderFilterForm.parse(values);
  return {
    ...(from && { from: startOfCivilDay(from, timeZone) }),
    ...(through && { to: startOfCivilDay(addCivilDays(through, 1), timeZone) }),
    ...(orderNumber && { orderNumber }),
    ...(orderState && { orderState }),
    ...(paymentState && { paymentState }),
    ...(fulfillmentState && { fulfillmentState }),
  };
}
