// Runs in a disposable worker thread. Exit after a committed lease, before recording any read result.
import assert from 'node:assert/strict';
import { workerData } from 'node:worker_threads';
import { DataSource } from 'typeorm';
import { FintocReconciliation } from '../../dist/ecommerce/checkout/fintoc/fintoc-reconciliation.js';

const { database, port, password, connection } = workerData;
assert.equal(database, 'ecommerce_fintoc_test');
const source = await new DataSource({
  type: 'postgres', host: '127.0.0.1', port, database, username: database, password,
  synchronize: false, installExtensions: false,
}).initialize();
const worker = new FintocReconciliation(source, {
  connection: () => ({ ...connection, key: Buffer.from(connection.key) }),
}, {
  observePayment() {
    process.exit(0);
  },
});
await worker.runOne();
assert.fail('Expected the observer to exit mid-read');
