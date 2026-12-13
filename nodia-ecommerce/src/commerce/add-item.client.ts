import { cartResponse, CommerceError, commerceRequest, readCart, setQuantity } from "./api";

export async function addItem(variantId: string) {
  const session = await readCart();
  if (!session.csrf) throw new CommerceError("CLOSED", 409);
  let cart = session.cart;
  if (!cart || cart.status === "converted") {
    const { data } = await commerceRequest<unknown>("/cart", {
      method: "POST", body: {}, key: crypto.randomUUID(), csrf: session.csrf,
    });
    cart = cartResponse.parse(data).cart;
  }
  if (!cart || cart.status !== "open") throw new CommerceError("CHECK_CART", 409);
  const units = cart.lines.find(line => line.variantId === variantId)?.quantity ?? 0;
  if (units >= 99) throw new CommerceError("CHECK_CART", 409);
  return setQuantity(cart, session.csrf, variantId, units + 1);
}
