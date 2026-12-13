import { plainToInstance } from 'class-transformer';
import { isEmail, validateSync } from 'class-validator';
import { contactEmailDigest, openCustomer, validConnection, type AttemptConnection } from '../checkout/attempt-pilot.js';
import { ShippingAddressDto } from '../dto/guest-cart.dto.js';
import type { OrderCustomerDto } from '../dto/order-read.dto.js';
import type { InventoryScope } from '../inventory/inventory-policy.js';

function customerContact(value: unknown): OrderCustomerDto['contact'] | undefined {
  if (!value || typeof value !== 'object' || !('name' in value) || !('email' in value)
    || typeof value.name !== 'string' || typeof value.email !== 'string' || !isEmail(value.email)) return;
  const phone = 'phone' in value ? value.phone : undefined;
  if (phone !== undefined && typeof phone !== 'string') return;
  return { name: value.name, email: value.email, ...(phone && { phone }) };
}

export function storedEmailDigest(connection: AttemptConnection, scope: InventoryScope, customer: object) {
  const contact = 'contact' in customer && customerContact(customer.contact);
  if (!contact) throw new Error('checkout:invalid_customer');
  return contactEmailDigest(connection, scope, contact.email);
}

interface SealedOrder {
  orderId: string;
  connectionId: string;
  generation: number;
  sealed: Buffer | null;
  kind: 'shipping' | 'pickup';
}

// A missing historical key must not prevent reading the non-private order.
export function readCustomer(connection: AttemptConnection | null, scope: InventoryScope, row: SealedOrder): OrderCustomerDto | undefined {
  if (!row.sealed || !validConnection(connection) || row.connectionId !== connection.connectionId
    || row.generation !== connection.credentialGeneration) return;
  try {
    const raw = openCustomer(connection, scope, row.orderId, row.sealed);
    if (!raw || typeof raw !== 'object' || !('contact' in raw)) return;
    const contact = customerContact(raw.contact);
    if (!contact) return;
    if (row.kind === 'pickup') return { contact };
    if (!('address' in raw) || !raw.address || typeof raw.address !== 'object' || Array.isArray(raw.address)) return;
    const address = plainToInstance(ShippingAddressDto, raw.address);
    if (validateSync(address, { whitelist: true, forbidNonWhitelisted: true }).length) return;
    const { countryCode, regionCode, communeCode, street, houseNumber, addressExtra } = address;
    return { contact, address: {
      countryCode, regionCode, communeCode, street, houseNumber, ...(addressExtra && { addressExtra }),
    } };
  } catch {
    return;
  }
}
