import type { DragOrderItem } from "./types";

export function getOrderHandleId(kind: DragOrderItem["kind"], id: string) {
  return "modules-order-" + kind + "-" + id;
}
