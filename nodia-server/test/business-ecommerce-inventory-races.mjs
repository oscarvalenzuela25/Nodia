import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { convert, expire, release, reserve, restock, setEnrollment } from '../dist/ecommerce/inventory/inventory.js';
import { lockedPositions, lockInventoryScope } from '../dist/ecommerce/inventory/inventory-position.js';
import { auditInventory, repairOpening } from '../dist/ecommerce/inventory/inventory-reconciliation.js';
import { InventoryExpiryWorker } from '../dist/ecommerce/inventory/inventory-expiry.worker.js';
import { readAvailability } from '../dist/ecommerce/inventory/read-availability.js';

const code = expected => error => error.getResponse?.().code === expected;

// Use the real SKU rows, constraints and deferred catalog triggers from the HTTP lab.
export async function runInventoryRaces({ dataSource: db, scope, lines }) {
  const [first, second] = lines.map(({ productId, variantId }) => ({ productId, variantId, quantityMillis: '1000' }));
  const ids = [first.productId, second.productId];
  const run = work => db.transaction('READ COMMITTED', work);
  const order = (items = [first]) => ({
    orderId: randomUUID(), checkoutAttemptId: randomUUID(), reservationId: randomUUID(),
    expiresAt: new Date(Date.now() + 60_000).toISOString(), lines: items,
  });
  const capture = ({ orderId, reservationId }) => ({ orderId, reservationId, effectId: randomUUID() });
  const available = async () => {
    const { items } = await run(tx => readAvailability(tx, scope, ids));
    assert.equal(items.length, 2);
    return ids.map(id => items.find(item => item.productId === id).availableMillis);
  };
  const aged = async (tx, id) => tx.query(`
    UPDATE ecommerce_inventory_reservations
    SET created_at=clock_timestamp()-interval '1 minute',expires_at=clock_timestamp()-interval '1 second'
    WHERE id=$1 AND state='held'`, [id]);
  assert.deepEqual(await available(), ['1000', '1000']);
  await assert.rejects(db.transaction('REPEATABLE READ', tx => reserve(tx, scope, order())), /read_committed_required/);
  async function waitForLock(pid) {
    const deadline = Date.now() + 5000;
    for (;;) {
      const [{ waiting }] = await db.query(`
        SELECT EXISTS (SELECT FROM pg_stat_activity WHERE datname=current_database()
          AND $1::int=ANY(pg_blocking_pids(pid))) AS waiting`, [pid]);
      if (waiting) break;
      assert.ok(Date.now() < deadline, 'expected a competing SKU lock');
      await delay(15);
    }
  }
  const catalogEvents = async () => {
    const [row] = await db.query(`
      SELECT count(*)::int AS total FROM ecommerce_outbox
      WHERE business_id=$1 AND store_id=$2 AND event_type='catalog.product_visibility_or_price_changed'`,
    [scope.businessId, scope.storeId]);
    return row.total;
  };
  const priorEvents = await catalogEvents();
  const a = order([first, second]);
  const b = order([second, first]);
  const owner = db.createQueryRunner();
  await owner.connect();
  await owner.startTransaction('READ COMMITTED');
  let contender;
  try {
    const [{ pid }] = await owner.query('SELECT pg_backend_pid() AS pid');
    await reserve(owner.manager, scope, a);
    contender = assert.rejects(run(tx => reserve(tx, scope, b)), code('INVENTORY_INSUFFICIENT'));
    await waitForLock(pid);
    await owner.commitTransaction();
  } finally {
    if (owner.isTransactionActive) await owner.rollbackTransaction();
    await owner.release();
    await contender;
  }
  assert.deepEqual(await available(), ['0', '0']);
  const held = await run(tx => reserve(tx, scope, { ...a, lines: [...a.lines].reverse() }));
  assert.equal(held.reservationId, a.reservationId);
  await assert.rejects(run(tx => reserve(tx, scope, { ...a, orderId: b.orderId })), code('IDEMPOTENCY_KEY_REUSED'));
  await assert.rejects(run(tx => setEnrollment(tx, scope, { productIds: ids, state: 'suspended' })),
    code('INVENTORY_RESERVED_QUANTITY_CONFLICT'));
  const undo = { reservationId: a.reservationId, effectId: randomUUID(), reason: 'cancel' };
  const cancelled = await run(tx => release(tx, scope, undo));
  assert.deepEqual(await run(tx => release(tx, scope, undo)), cancelled);
  await assert.rejects(run(tx => convert(tx, scope, capture(a))), code('RESERVATION_CLOSED'));
  await assert.rejects(run(async tx => {
    await reserve(tx, scope, b);
    await convert(tx, scope, capture(b));
    throw new Error('rollback_after_inventory');
  }), /rollback_after_inventory/);
  assert.deepEqual(await available(), ['1000', '1000']);
  await run(tx => reserve(tx, scope, b));
  assert.equal(await catalogEvents(), priorEvents);
  const debit = capture(b);
  const [one, two] = await Promise.all([run(tx => convert(tx, scope, debit)), run(tx => convert(tx, scope, debit))]);
  assert.deepEqual(one, two);
  assert.equal(one.movementIds.length, 2);
  // Two changes of stock class in one transaction coalesce. Replay must not invalidate twice.
  assert.equal(await catalogEvents(), priorEvents + 1);
  assert.deepEqual(await available(), ['0', '0']);
  assert.equal((await run(tx => expire(tx, scope, b.reservationId))).state, 'converted');
  for (const productId of ids) {
    const restore = { orderId: b.orderId, orderLineId: randomUUID(), receiptDispositionId: randomUUID(),
      productId, quantityMillis: '1000', effectId: randomUUID() };
    const receipt = await run(tx => restock(tx, scope, restore));
    assert.deepEqual(await run(tx => restock(tx, scope, restore)), receipt);
    await assert.rejects(run(tx => restock(tx, scope, { ...restore, effectId: randomUUID() })),
      code('IDEMPOTENCY_KEY_REUSED'));
    await assert.rejects(run(tx => restock(tx, scope, {
      ...restore, effectId: randomUUID(), receiptDispositionId: randomUUID(),
    })), code('INVENTORY_RESERVED_QUANTITY_CONFLICT'));
  }
  assert.equal(await catalogEvents(), priorEvents + 3);
  // A capture starts before expiry and waits for Product. Only a fresh clock after
  // acquiring the SKU can observe that this hold is now too old to convert.
  const waiting = order();
  await run(tx => reserve(tx, scope, waiting));
  const locker = db.createQueryRunner();
  let pending;
  try {
    await locker.connect();
    await locker.startTransaction('READ COMMITTED');
    const [{ pid }] = await locker.query('SELECT pg_backend_pid() AS pid FROM products WHERE id=$1 FOR UPDATE',
      [first.productId]);
    pending = assert.rejects(run(tx => convert(tx, scope, capture(waiting))), code('RESERVATION_EXPIRED'));
    pending.catch(() => {});
    await waitForLock(pid);
    await locker.query(`UPDATE ecommerce_inventory_reservations SET expires_at=clock_timestamp()
      WHERE id=$1`, [waiting.reservationId]);
    await locker.commitTransaction();
  } finally {
    if (locker.isTransactionActive) await locker.rollbackTransaction();
    await locker.release();
    await pending;
  }
  const expired = order();
  await run(async tx => {
    await reserve(tx, scope, expired);
    await aged(tx, expired.reservationId);
  });
  assert.deepEqual(await available(), ['1000', '1000']);
  await assert.rejects(run(tx => convert(tx, scope, capture(expired))), code('RESERVATION_EXPIRED'));
  await Promise.all([new InventoryExpiryWorker(db).runBatch(), new InventoryExpiryWorker(db).runBatch()]);
  const [old] = await db.query('SELECT state FROM ecommerce_inventory_reservations WHERE id=$1', [expired.reservationId]);
  assert.equal(old.state, 'expired');
  const late = { ...expired, reservationId: randomUUID(), purpose: 'late_payment' };
  await assert.rejects(run(tx => reserve(tx, scope, { ...late, lines: [second] })), code('INVENTORY_NOT_ELIGIBLE'));
  const competing = order();
  await run(tx => reserve(tx, scope, competing));
  await assert.rejects(run(tx => reserve(tx, scope, late)), code('INVENTORY_INSUFFICIENT'));
  await run(tx => release(tx, scope, { ...undo, reservationId: competing.reservationId, effectId: randomUUID() }));
  await run(async tx => {
    await reserve(tx, scope, late);
    await convert(tx, scope, capture(late));
  });
  assert.deepEqual(await available(), ['0', '1000']);
  assert.equal(await catalogEvents(), priorEvents + 4);
  const [summary] = await db.query(`
    SELECT count(*) FILTER (WHERE kind='opening') AS openings,
      count(*) FILTER (WHERE kind='checkout_capture') AS captures,
      count(*) FILTER (WHERE kind='restock') AS returns, sum(delta_millis) AS net
    FROM ecommerce_inventory_movements WHERE business_id=$1 AND product_id=ANY($2::bigint[])`,
  [scope.businessId, ids]);
  assert.deepEqual(summary, { openings: '2', captures: '3', returns: '2', net: '1000' });
  assert.deepEqual(await run(tx => auditInventory(tx, scope, ids)), []);
  await run(tx => setEnrollment(tx, scope, { productIds: ids, state: 'suspended' }));
  await assert.rejects(run(tx => reserve(tx, scope, order([second]))), code('INVENTORY_NOT_ELIGIBLE'));
  await run(tx => setEnrollment(tx, scope, { productIds: ids, state: 'enabled' }));
  const repair = { effectId: randomUUID(), productId: first.productId, actorId: '1' };
  await assert.rejects(run(async tx => {
    await tx.query("DELETE FROM ecommerce_inventory_effects WHERE operation='convert' AND effect_id=$1", [debit.effectId]);
    await tx.query("DELETE FROM ecommerce_inventory_reservation_lines WHERE reservation_id=$1", [a.reservationId]);
    const issues = await auditInventory(tx, scope, ids);
    assert.deepEqual(issues, [
      { code: 'CAPTURE_MISMATCH', id: b.reservationId }, { code: 'ORPHAN_RESERVATION', id: a.reservationId },
    ]);
    throw new Error('rollback_incidents');
  }), /rollback_incidents/);
  await db.query("DELETE FROM ecommerce_inventory_movements WHERE kind='opening' AND product_id=$1", [first.productId]);
  assert.deepEqual(await run(tx => auditInventory(tx, scope, ids)), [{ code: 'OPENING_MISSING', id: first.productId }]);
  await assert.rejects(run(tx => setEnrollment(tx, scope, { productIds: ids, state: 'enabled' })),
    code('INVENTORY_RECONCILIATION_REQUIRED'));
  await assert.rejects(run(async tx => {
    await tx.query('UPDATE products SET stock=1 WHERE id=$1', [first.productId]);
    await repairOpening(tx, scope, repair);
  }), code('INVENTORY_RECONCILIATION_REQUIRED'));
  const restored = await run(tx => repairOpening(tx, scope, repair));
  assert.deepEqual(await run(tx => repairOpening(tx, scope, repair)), restored);
  assert.deepEqual(await run(tx => auditInventory(tx, scope, ids)), []);
  assert.deepEqual(await available(), ['0', '1000']);
  // Measurements include the local driver round trips. Keep setup and release
  // outside the measured section. No production threshold is inferred.
  const locks = [];
  const critical = [];
  for (let sample = 0; sample < 30; sample++) {
    const next = order([second]);
    let acquired;
    await run(async tx => {
      await lockInventoryScope(tx, scope);
      const start = performance.now();
      await tx.query('SELECT id FROM products WHERE id=$1 FOR UPDATE', [second.productId]);
      acquired = performance.now();
      locks.push(acquired - start);
      await reserve(tx, scope, next);
    });
    critical.push(performance.now() - acquired);
    await run(tx => release(tx, scope, { ...undo, reservationId: next.reservationId, effectId: randomUUID() }));
  }
  function stats(values) {
    values.sort((x, y) => x - y);
    const at = percentile => Number(values[Math.ceil(values.length * percentile) - 1].toFixed(2));
    return { p50: at(0.50), p95: at(0.95) };
  }
  console.log('Loopback, 30 samples (ms)', { productLock: stats(locks), reserveThroughCommit: stats(critical) });
  assert.deepEqual(await available(), ['0', '1000']);
  const indexes = new Set();
  const explain = async (sql, args) => {
    const [row] = await db.query('EXPLAIN (ANALYZE, FORMAT JSON) ' + sql, args);
    function collect(plan) {
      if (plan['Index Name']) indexes.add(plan['Index Name']);
      plan.Plans?.forEach(collect);
    }
    collect(row['QUERY PLAN'][0].Plan);
    return [];
  };
  await lockedPositions({ query: explain }, scope.businessId, [second.productId]);
  await new InventoryExpiryWorker({ query: explain }).runBatch();
  console.log('Indexes observed on positions and expiry', [...indexes]);
  return summary;
}
