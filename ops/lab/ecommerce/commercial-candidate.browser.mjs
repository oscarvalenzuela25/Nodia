// Run the compiled storefront and Market against one disposable Server and database.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, realpath, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { isAbsolute, join, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { admin, prepareCommunicationsLab, response } from '../../../nodia-server/test/fixtures/business-ecommerce-communications.fixture.mjs';
import { seedActors } from '../../../nodia-server/test/fixtures/business-ecommerce-cart-store.fixture.mjs';
import { origin } from '../../../nodia-server/test/fixtures/business-ecommerce-checkout.fixture.mjs';
import { startPurchasePreview } from '../../../nodia-server/test/fixtures/business-ecommerce-purchase-http.fixture.mjs';
import { startCheckoutLab } from './fintoc.fixture.mjs';
import { marketShellForLab, runMarketOperations } from './market-operations.browser.mjs';
import { verifyPackagedCatalog, verifyStagingCsrf, verifyStagingTls } from './commercial-staging.mjs';
import {
  openConfirmed, placeStorefrontOrder, storefrontMetrics, storefrontProfile,
  verifyAftercare, verifyPending, verifyServiceLink,
} from './commercial-storefront.browser.mjs';

const root = new URL('../../../', import.meta.url);
const client = new URL('nodia-client/', root);
const checkoutStorefront = new URL('nodia-ecommerce/', root);
const storefrontDirectory = process.env.EC20_STOREFRONT_DIR;
const packaged = storefrontDirectory !== undefined;
const output = fileURLToPath(new URL(packaged ? 'output/playwright/ec-f1-20/' : 'output/playwright/ec-f1-19/', root));
const requireLab = createRequire(import.meta.url);
const requireClient = createRequire(new URL('package.json', client));
let playwright = requireLab;
try { playwright.resolve('playwright'); } catch { playwright = requireClient; }
const { chromium } = playwright('playwright');
const { preview } = await import(new URL('node_modules/vite/dist/node/index.js', client));
const { withBusinessHttpLab } = await import('../../../nodia-server/test/fixtures/business-cash-http.fixture.mjs');
const dist = name => import(new URL('nodia-server/dist/' + name + '.js', root));
const [
  { EcommerceModule }, { ProductModule }, { PrivacyPilot }, { AttemptWorker },
  { FintocReconciliation }, { FintocSettlement }, { openFintocSession },
] = await Promise.all([
  'ecommerce/ecommerce.module', 'product/product.module', 'ecommerce/privacy/privacy-pilot',
  'ecommerce/checkout/attempt.worker', 'ecommerce/checkout/fintoc/fintoc-reconciliation',
  'ecommerce/checkout/fintoc/fintoc-settlement', 'ecommerce/checkout/attempt-pilot',
].map(dist));

const desktop = { width: 1440, height: 900 };
const mobile = { width: 390, height: 844 };
const builtFiles = [
  'nodia-server/dist/ecommerce/ecommerce.module.js',
  'nodia-server/dist/ecommerce/checkout/attempt.worker.js',
  'nodia-server/dist/ecommerce/checkout/fintoc/fintoc-settlement.js',
  'nodia-server/dist/ecommerce/aftercare/refund-worker.js',
  'nodia-client/dist/pwa-release.json',
];

async function selectedStorefront() {
  if (!packaged) return checkoutStorefront;
  assert.ok(isAbsolute(storefrontDirectory), 'EC20_STOREFRONT_DIR must identify the absolute artifact app directory');
  const location = await realpath(storefrontDirectory);
  assert.notEqual(location, await realpath(checkoutStorefront), 'EC-F1-20 requires an extracted storefront artifact');
  return pathToFileURL(location + sep);
}

async function artifacts(storefront) {
  const label = packaged ? 'app/' : 'nodia-ecommerce/';
  const build = 'build/server/index.js';
  const paths = [
    ...builtFiles.map(path => [path, new URL(path, root)]),
    [label + build, new URL(build, storefront)],
  ];
  if (packaged) {
    const manifest = 'ecommerce-commercial-release.json';
    paths.push([manifest, new URL('../' + manifest, storefront)]);
    for (const path of ['package.json', 'package-lock.json', 'runtime/start.mjs', 'runtime/render.mjs']) {
      paths.push([label + path, new URL(path, storefront)]);
    }
  }
  const receipts = await Promise.all(paths.map(async ([path, file]) => [
    path, createHash('sha256').update(await readFile(file)).digest('hex'),
  ]));
  const assetPath = 'build/client/assets/';
  const assetRoot = new URL(assetPath, storefront);
  const assetNames = (await readdir(assetRoot, { withFileTypes: true }))
    .filter(entry => entry.isFile()).map(entry => entry.name).sort();
  assert.ok(assetNames.length, 'Missing compiled storefront assets');
  const assetHash = createHash('sha256');
  for (const name of assetNames) {
    const digest = createHash('sha256').update(await readFile(new URL(name, assetRoot))).digest('hex');
    assetHash.update(name + '\0' + digest + '\n');
  }
  return Object.fromEntries([...receipts, [label + assetPath, assetHash.digest('hex')]]);
}

async function candidate(source, browser, components) {
  const git = args => execFileSync('git', args, { cwd: fileURLToPath(root), encoding: 'utf8', windowsHide: true }).trim();
  const [{ version }] = await source.query("SELECT current_setting('server_version') AS version");
  const [{ name: latestMigration, timestamp: migrationVersion }] = await source.query(
    'SELECT name,timestamp::text FROM migrations ORDER BY timestamp DESC LIMIT 1',
  );
  return {
    head: git(['rev-parse', 'HEAD']),
    worktreeChanges: Boolean(git(['status', '--porcelain'])),
    ciRun: process.env.GITHUB_RUN_ID ?? null,
    ciRunAttempt: process.env.GITHUB_RUN_ATTEMPT ?? null,
    startedAt: new Date().toISOString(),
    node: process.version,
    chromium: browser.version(),
    postgres: version,
    schema: { latestMigration, migrationVersion },
    transport: 'synthetic checkout, statements and notices over loopback',
    components,
  };
}

async function settleBrowserOrder(store, placed, method, page) {
  const { app, shop, account, connection } = store;
  const { source } = shop;
  const { admitted, quote } = placed;
  const attempt = admitted.attemptId;
  await app.get(AttemptWorker).runBatch();
  const [check] = await source.query(`
    SELECT x.sealed_session FROM ecommerce_fintoc_checks x
    JOIN ecommerce_payment_attempts a ON a.id=x.attempt_id
    WHERE a.id=$1 AND a.business_id=$2 AND a.store_id=$3 AND a.order_id=$4`,
  [attempt, shop.scope.businessId, shop.scope.storeId, admitted.orderId]);
  assert.ok(check, 'Browser attempt is missing from its own queue');
  const payment = account.startPayment(openFintocSession(connection, attempt, check.sealed_session), method);
  account.advancePayment(payment, 'pending');
  const makeDue = () => source.query(`
    UPDATE ecommerce_fintoc_checks SET due_at=clock_timestamp() WHERE attempt_id=$1`, [attempt]);
  const reconciliation = app.get(FintocReconciliation);
  await makeDue();
  assert.equal(await reconciliation.runOne(), 'scheduled');
  await verifyPending(page, placed);
  const [before] = await source.query('SELECT count(*)::int AS total FROM ecommerce_fintoc_captures WHERE attempt_id=$1', [attempt]);
  assert.equal(before.total, 0, 'Pending payment created a capture');
  account.advancePayment(payment, 'succeeded');
  await makeDue();
  assert.equal(await reconciliation.runOne(), 'observed');
  assert.equal(await app.get(FintocSettlement).runOne(), 'confirmed');

  const [effect] = await source.query(`
    SELECT recorded.status AS order_status, captured.amount_minor::text AS total, captured.currency,
      count(m.id)::int AS movements, coalesce(sum(m.delta_millis),0)::text AS stock_delta,
      count(DISTINCT captured.effect_id)::int AS captures
    FROM ecommerce_orders recorded
    JOIN ecommerce_payment_attempts a ON a.order_id=recorded.id
    JOIN ecommerce_fintoc_captures captured ON captured.attempt_id=a.id
    LEFT JOIN ecommerce_inventory_movements m ON m.origin_id=recorded.id AND m.kind='checkout_capture'
    WHERE recorded.id=$1 AND recorded.business_id=$2 AND recorded.store_id=$3
    GROUP BY recorded.status,captured.amount_minor,captured.currency`,
  [admitted.orderId, shop.scope.businessId, shop.scope.storeId]);
  assert.deepEqual(effect, {
    order_status: 'confirmed', total: quote.totals.totalMinor, currency: 'CLP', movements: 1, captures: 1,
    stock_delta: String(-quote.lines[0].quantity * 1000),
  });
  const management = admin(shop, admitted.orderId);
  const order = response(await management.read('', '3'));
  assert.equal(order.orderId, admitted.orderId);
  assert.deepEqual(order.totals, quote.totals);
  assert.equal(order.paymentState, 'paid');
  return {
    store, shop, payment, orderId: admitted.orderId, email: 'qa@' + shop.name + '.invalid',
    orderNumber: order.orderNumber, totals: order.totals, ...management,
  };
}

async function verifyReports(ownOrders, foreignOrders, expectedRefund) {
  const { shop } = ownOrders[0];
  const now = Date.now();
  const iso = days => new Date(now + days * 86400000).toISOString();
  const query = new URLSearchParams({ businessId: shop.scope.businessId, axis: 'ordersCreated',
    currency: 'CLP', from: iso(-1), to: iso(1) });
  const report = name => shop.send('GET', shop.path + '/reports/financial-' + name + '?' + query, '3');
  const summary = response(await report('summary'));
  const captured = ownOrders.reduce((total, order) => total + BigInt(order.totals.totalMinor), 0n).toString();
  assert.deepEqual(summary.captures, { count: ownOrders.length, amount: captured });
  assert.deepEqual(summary.refunds, { count: 1, amount: expectedRefund });

  const exported = await report('export');
  const csv = response(exported);
  assert.match(exported.headers.get('content-type') ?? '', /^text\/csv/);
  assert.match(exported.headers.get('cache-control') ?? '', /no-store/);
  const captureRef = ({ orderNumber, totals }) => orderNumber + ':' + totals.totalMinor;
  const captureRows = csv.split(/\r?\n/).filter(line => line.startsWith('web,capture,'));
  const captureRefs = captureRows.map(line => {
    const [, , number, , , , amount] = line.split(',');
    return number + ':' + amount;
  }).sort();
  assert.deepEqual(captureRefs, ownOrders.map(captureRef).sort());
  for (const order of foreignOrders) assert.ok(!captureRefs.includes(captureRef(order)));
  assert.doesNotMatch(csv, /qa@|Calle Sintetica|#token=/);
  return { store: shop.name, captured: summary.captures, refunded: summary.refunds };
}

async function prepareServiceNotice(lab, order) {
  const [notice] = await lab.source.query(`
    SELECT id,job_id AS "jobId" FROM ecommerce_notifications
    WHERE business_id=$1 AND store_id=$2 AND order_id=$3 AND kind='order_confirmed'`,
  [order.shop.scope.businessId, order.shop.scope.storeId, order.orderId]);
  assert.ok(notice, 'Order is missing its service notice');
  const makeDue = () => lab.source.query(`
    UPDATE ecommerce_notifications SET next_observation_at=clock_timestamp()-interval '1 day' WHERE id=$1`, [notice.id]);
  await makeDue();
  assert.equal(await lab.worker.runOne(), 'submitted');
  const message = lab.mail.sent.find(value => value.reference === notice.jobId);
  assert.ok(message?.text.includes('Copia del contrato'));
  assert.equal(message.to, order.email);
  await makeDue();
  assert.equal(await lab.worker.runOne(), 'delivered');
  return message.text.split('\n').at(-1);
}

async function assertPaused(lab) {
  for (const { shop } of [lab.a, lab.b]) {
    const read = await shop.send('GET', '/ecommerce/storefront/bootstrap', null, undefined, shop.viewer);
    assert.equal(response(read).acceptsNewOrders, false);
  }
}

async function run() {
  const storefront = await selectedStorefront();
  await mkdir(output, { recursive: true });
  const components = await artifacts(storefront);
  const shell = await marketShellForLab();
  await withBusinessHttpLab({
    database: 'ecommerce_commercial_candidate', seedAuthority: false,
    modules: [EcommerceModule, ProductModule, ...shell.modules],
    migrations: [fileURLToPath(new URL('nodia-server/dist/migrations/*.js', root)).replaceAll('\\', '/')],
  }, async ({ source, startHttp }) => {
    await source.runMigrations({ transaction: 'all' });
    await seedActors(source);
    const payments = await startCheckoutLab();
    let tls;
    let market;
    let browser;
    const profiles = [];
    try {
      let auth;
      const lab = await prepareCommunicationsLab(source, startHttp, payments, {
        overrides: [[PrivacyPilot, { enabled: true }], ...shell.overrides],
        liveCalendar: true, onReady: context => { auth = context; },
      });
      const { a, b } = lab;
      const hosts = [origin(a.shop), origin(b.shop)];
      lab.cart.enabled = false;
      await assertPaused(lab);
      assert.equal(payments.counters.created, 0);
      const upstream = new URL(auth.base).origin;
      const staging = packaged ? {
        catalog: await verifyPackagedCatalog({
          storefront, origins: hosts, upstream, rendererKey: process.env.NODIA_STOREFRONT_INTERNAL_TOKEN,
        }),
      } : null;
      tls = await startPurchasePreview(hosts, upstream, storefront);
      if (staging) {
        staging.tls = await verifyStagingTls(storefront, tls, hosts);
        console.log('Packaged Node runtime and TLS staging verified for Naranjo and Bruma.');
      }
      market = await preview({ root: fileURLToPath(client), mode: 'ec-f1-19', preview: {
        host: '127.0.0.1', port: 0, strictPort: true,
      } });
      const marketOrigin = 'http://127.0.0.1:' + market.httpServer.address().port;
      const channel = process.env.PW_CHANNEL || (process.platform === 'win32' ? 'chrome' : 'chromium');
      browser = await chromium.launch({
        ...(channel !== 'chromium' ? { channel } : {}),
        args: ['--host-resolver-rules=MAP *.example.test:443 127.0.0.1:' + tls.port + ',MAP * ~NOTFOUND,EXCLUDE 127.0.0.1',
          '--no-proxy-server'],
      });
      const receipt = await candidate(source, browser, components);
      const measure = await storefrontMetrics(browser, [
        { origin: hosts[0], sku: 'leche-1l', name: a.shop.name },
        { origin: hosts[1], sku: 'cojin-arena', name: b.shop.name },
      ], hosts);

      lab.cart.enabled = true;
      if (staging) staging.purchaseControls = await verifyStagingCsrf(tls, hosts[0]);
      async function checkout(store, sku, units, shipping, total, method, size, loseReceipt = false) {
        const profile = await storefrontProfile(browser, hosts, size);
        profiles.push(profile);
        const placed = await placeStorefrontOrder(profile.page, {
          origin: origin(store.shop), name: store.shop.name, sku, units, shipping, total,
        }, { loseReceipt, output });
        const order = await settleBrowserOrder(store, placed, method, profile.page);
        const orderUrl = await openConfirmed(profile.page, placed);
        measure.push(placed.timing);
        return { profile, order, orderUrl };
      }
      const shipment = await checkout(a, 'leche-1l', 3, true, '5860', 'card', desktop, true);
      const pickup = await checkout(a, 'pan-500g', 1, false, '2290', 'card', mobile);
      const bruma = await checkout(b, 'cojin-arena', 1, true, '17980', 'bank_transfer', mobile);
      assert.equal(payments.counters.created, 3, 'Checkout creation was duplicated');
      lab.cart.enabled = false;
      await assertPaused(lab);
      console.log('Storefront created and verified three orders. Naranjo card and pickup, Bruma bank transfer. Both stores paused.');

      const link = await prepareServiceNotice(lab, shipment.order);
      const visitor = await storefrontProfile(browser, hosts, mobile);
      profiles.push(visitor);
      await verifyServiceLink(visitor, hosts, hosts[0], link, shipment.orderUrl);
      await runMarketOperations({
        browser, origin: marketOrigin, auth, source, a, b,
        shipment: shipment.order, pickup: pickup.order, foreign: bruma.order, worker: lab.worker,
        realShell: true, output,
      });
      await verifyAftercare(
        { buyer: visitor.page, pickup: pickup.profile.page, other: bruma.profile.page },
        [{ page: shipment.profile.page, origin: hosts[0] }, { page: bruma.profile.page, origin: hosts[1] }],
        output,
      );
      for (const profile of profiles) profile.verify();
      const reports = [
        await verifyReports([shipment.order, pickup.order], [bruma.order], '1290'),
        await verifyReports([bruma.order], [shipment.order, pickup.order], '17980'),
      ];
      assert.equal(payments.counters.created, 3, 'Market operation created a second payment');
      await assertPaused(lab);
      assert.deepEqual(await artifacts(storefront), components, 'Build artifacts changed during the candidate');
      await writeFile(join(output, 'candidate.json'), JSON.stringify({
        ...receipt, verifiedAt: new Date().toISOString(), storefronts: 2, verifiedOrders: 3, hosts, reports,
        ...(staging && { staging }),
        flows: ['guest checkout', 'market order and finance operations', 'privacy intake', 'guest aftercare', 'closed purchases'],
      }, null, 2) + '\n');
      await writeFile(join(output, 'navigation.json'), JSON.stringify(measure, null, 2) + '\n');
      console.log('Commercial candidate passed across one built Server, Market and storefront. Guest aftercare matches Market.');
    } finally {
      try {
        await browser?.close();
      } finally {
        await Promise.all([market?.close(), tls?.close(), payments.close()]);
      }
    }
  });
}

try {
  await run();
} catch (error) {
  // Diagnostic strings may include a navigated URL. Keep the one-use fragment out of logs.
  console.error(String(error?.stack ?? error).replace(/#token=[a-f0-9]{64}/g, '#token=[redacted]'));
  process.exitCode = 1;
}
