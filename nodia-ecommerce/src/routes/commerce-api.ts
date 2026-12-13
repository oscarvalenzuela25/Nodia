import { purchaseProxy } from "../commerce/transport.server";

export function loader({ request }: { request: Request }) {
  return purchaseProxy(request);
}

export const action = loader;
