import { DemoStorageError } from "../../../demo/demoStorage";

export class DemoRentalError extends DemoStorageError {
  readonly key: `rental:${string}`;
  constructor(key: `rental:${string}`) {
    super("conflict");
    this.name = "DemoRentalError";
    this.message = key;
    this.key = key;
  }
}

export function denyRental(rule: string): never {
  throw new DemoRentalError(`rental:${rule}`);
}
