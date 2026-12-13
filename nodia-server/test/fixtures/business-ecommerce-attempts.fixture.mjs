// PostgreSQL barriers, faults and clock changes only run in the disposable test database.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { request } from 'node:http';
import { setTimeout as delay } from 'node:timers/promises';
import {
  cartOf, destination, intent, origin, privateBody, selection, session, storefront, tag,
} from './business-ecommerce-checkout.fixture.mjs';
import { expectResponse } from './business-ecommerce-public-catalog.fixture.mjs';

export const attempts = '/checkout/attempts';
export const contact = { name: 'Synthetic Buyer', email: 'buyer@example.invalid', phone: '+56987654321' };

export async function quoted(shop, items, kind = 'shipping', key = randomUUID()) {
  const guest = await session(shop);
  let cart = cartOf(await guest.create(), 201);
  for (const [code, count] of Object.entries(items)) {
    cart = cartOf(await guest.put(shop.lines[code].variantId, count, tag(cart)));
  }
  const { options } = privateBody(await guest.options(cart.version, destination));
  const option = options.find(item => item.kind === kind);
  const quote = privateBody(await guest.quote({
    cartVersion: cart.version, deliveryOptionId: option.deliveryOptionId, delivery: selection(option),
  }), 201);
  const body = {
    quoteId: quote.quoteId, cartVersion: cart.version, contact, acceptedPolicyRevisionIds: quote.policyRevisionIds,
  };
  const submit = (payload = body, headers = intent(key)) => guest.send('POST', attempts, payload, headers);
  return { shop, guest, cart, quote, key, body, submit, option };
}

// Wait for a real lock chain before letting the requests race. PostgreSQL may queue the second
// request on the first writer's tuple lock or on the same transaction ID.
export function behindSku(shop, sku, ...actions) {
  return behindLock(shop.source, 'SELECT pg_backend_pid() AS pid FROM products WHERE id=$1 FOR UPDATE',
    shop.lines[sku].productId, ...actions);
}

export async function behindLock(source, sql, id, ...actions) {
  const requests = [];
  try {
    await source.transaction(async tx => {
      const [{ pid }] = await tx.query(sql, [id]);
      const deadline = performance.now() + 5000;
      for (const action of actions) {
        const pending = action();
        let settled = false;
        pending.then(() => { settled = true; }, () => { settled = true; });
        requests.push(pending);
        for (;;) {
          const [{ waiting }] = await source.query(`
            WITH RECURSIVE chain(pid) AS (
              SELECT $1::int UNION
              SELECT a.pid FROM pg_stat_activity a JOIN chain c ON c.pid=ANY(pg_blocking_pids(a.pid))
              WHERE a.datname=current_database()
            ) SELECT count(*)::int-1 AS waiting FROM chain`, [pid]);
          if (waiting >= requests.length) break;
          if (settled) {
            const response = await pending;
            assert.fail('Request ' + requests.length + ' skipped row lock (' + response?.status + ' ' + response?.body?.code + ')');
          }
          assert.ok(performance.now() < deadline, 'Missing lock contention on ' + id);
          await delay(15);
        }
      }
    });
    return await Promise.all(requests);
  } finally {
    await Promise.allSettled(requests);
  }
}

export async function checkRollback({ shop: { source }, guest, cart, submit }) {
  // Sequence advancement survives rollback, so a generic HTTP 500 cannot pass these assertions.
  for (const [table, trigger] of [
    ['ecommerce_inventory_reservations', 'TRIGGER checkout_fault BEFORE INSERT ON ecommerce_inventory_reservations'],
    ['ecommerce_payment_outbox', 'CONSTRAINT TRIGGER checkout_fault AFTER INSERT ON ecommerce_payment_outbox DEFERRABLE INITIALLY DEFERRED'],
  ]) {
    await source.query(`
      CREATE SEQUENCE checkout_fault;
      CREATE FUNCTION fail_checkout() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        PERFORM nextval('checkout_fault');
        RAISE EXCEPTION 'synthetic checkout rollback';
      END $$;
      CREATE ${trigger} FOR EACH ROW EXECUTE FUNCTION fail_checkout();
    `);
    try {
      expectResponse(await submit(), 503, 'CHECKOUT_UNAVAILABLE');
      const [state] = await source.query(`SELECT is_called,
        (SELECT count(*)::int FROM ecommerce_orders) AS orders,
        (SELECT count(*)::int FROM ecommerce_order_lines) AS lines,
        (SELECT count(*)::int FROM ecommerce_checkout_quotes WHERE status='accepted') AS accepted,
        (SELECT count(*)::int FROM ecommerce_payment_attempts) AS attempts,
        (SELECT count(*)::int FROM ecommerce_payment_outbox) AS tasks,
        (SELECT count(*)::int FROM ecommerce_checkout_receipts) AS receipts,
        (SELECT count(*)::int FROM ecommerce_inventory_reservations) AS holds,
        (SELECT count(*)::int FROM ecommerce_inventory_effects WHERE operation='reserve') AS effects
        FROM checkout_fault`);
      assert.deepEqual(state, {
        is_called: true, orders: 0, lines: 0, accepted: 0, attempts: 0, tasks: 0, receipts: 0, holds: 0, effects: 0,
      });
      assert.deepEqual(cartOf(await guest.get()), cart);
    } finally {
      await source.query(`DROP TRIGGER checkout_fault ON ${table};
        DROP FUNCTION fail_checkout(); DROP SEQUENCE checkout_fault;`);
    }
  }
}

// A short cart bounds the signed lifetime of the new quote. Extend only the cart
// in this disposable schema, so the immutable quote expires first, with its proof intact.
export async function expireQuote({ shop: { source }, cart, guest, option }) {
  await source.query("UPDATE ecommerce_carts SET expires_at=clock_timestamp()+interval '1.5 seconds' WHERE id=$1", [cart.cartId]);
  const quote = privateBody(await guest.quote({
    cartVersion: cart.version, deliveryOptionId: option.deliveryOptionId, delivery: selection(option),
  }), 201);
  await source.query('UPDATE ecommerce_carts SET expires_at=$2 WHERE id=$1', [cart.cartId, cart.expiresAt]);
  await source.query(`SELECT pg_sleep(greatest(0,extract(epoch FROM expires_at-clock_timestamp())))
    FROM ecommerce_checkout_quotes WHERE id=$1`, [quote.quoteId]);
  return quote;
}

// Keep HTML and 303 responses intact. fetch would supply Sec-Fetch-Mode: cors.
export function launch(base, { shop, guest }, id, extra = {}) {
  return new Promise((resolve, reject) => {
    const url = base + '/api/v1' + storefront + attempts + '/' + id + '/launch';
    const req = request(url, {
      method: 'POST', signal: AbortSignal.timeout(8000),
      headers: {
        ...shop.viewer, Cookie: guest.cookie, Origin: origin(shop), 'Content-Type': 'application/x-www-form-urlencoded',
        'Sec-Fetch-Mode': 'navigate', 'Sec-Fetch-Dest': 'document', 'Sec-Fetch-User': '?1', 'Sec-Fetch-Site': 'same-origin',
        ...extra,
      },
    }, res => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', chunk => { body += chunk; });
      res.on('error', reject);
      res.on('end', () => resolve({ status: res.statusCode, headers: new Headers(res.headers), body }));
    });
    req.on('error', reject);
    req.end(new URLSearchParams({ csrfToken: guest.csrf }).toString());
  });
}
