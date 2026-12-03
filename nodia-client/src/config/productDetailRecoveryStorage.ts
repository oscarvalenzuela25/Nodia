const prefix = "nodia:product-detail-commit:";

export function productDetailRecoveryKey(actorId: string, businessId: string, productId: string) {
  return prefix + [actorId, businessId, productId].map(encodeURIComponent).join(":");
}

export function readProductDetailRecovery(key: string): unknown {
  try {
    const stored = sessionStorage.getItem(key);
    return stored === null ? undefined : JSON.parse(stored);
  } catch {
    return undefined;
  }
}

export function writeProductDetailRecovery(key: string, command: unknown) {
  try {
    if (command === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, JSON.stringify(command));
  } catch {
    // When tab storage is disabled, the open editor keeps the exact command.
  }
}

export function clearProductDetailRecovery() {
  try {
    for (let index = sessionStorage.length - 1; index >= 0; index--) {
      const key = sessionStorage.key(index);
      if (key?.startsWith(prefix)) sessionStorage.removeItem(key);
    }
  } catch {
    // Authentication can continue even when tab storage is unavailable.
  }
}
