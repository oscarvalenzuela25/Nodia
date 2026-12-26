import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { join } from 'node:path';

const checkoutPath = '/api/v1/ecommerce/storefront/checkout/';
const orderLink = page => page.getByRole('link', { name: 'Ver mi pedido', exact: true });
const control = (page, name) => page.getByRole('button', { name, exact: true });
const see = (page, name) => page.getByText(name, { exact: typeof name === 'string' }).first().waitFor();

export async function storefrontProfile(browser, origins, viewport, { measureCache = false } = {}) {
  const context = await browser.newContext({
    viewport, hasTouch: viewport.width < 600, deviceScaleFactor: measureCache ? 3 : 1, ignoreHTTPSErrors: true,
    serviceWorkers: 'block', locale: 'es-CL', timezoneId: 'America/Santiago',
  });
  const failures = [];
  const inScope = request => origins.includes(new URL(request.url()).origin);
  // The browser DNS rules contain both modes. Routing additionally blocks outbound requests in functional tests.
  if (!measureCache) await context.route('**/*', route => inScope(route.request()) ? route.continue() : route.abort());
  context.on('request', request => {
    if (!inScope(request)) failures.push('out-of-scope browser request');
  });
  await context.addInitScript(() => {
    const lab = { lcp: null, shift: 0 };
    window.__commerceNavigationSample = lab;
    if (PerformanceObserver.supportedEntryTypes.includes('largest-contentful-paint')) {
      new PerformanceObserver(list => {
        lab.lcp = list.getEntries().at(-1)?.startTime ?? lab.lcp;
      }).observe({ type: 'largest-contentful-paint', buffered: true });
    }
    if (PerformanceObserver.supportedEntryTypes.includes('layout-shift')) {
      new PerformanceObserver(list => {
        lab.shift += list.getEntries().filter(entry => !entry.hadRecentInput).reduce((sum, entry) => sum + entry.value, 0);
      }).observe({ type: 'layout-shift', buffered: true });
    }
  });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror', () => failures.push('storefront page error'));
  page.on('response', response => {
    if (new URL(response.url()).pathname.startsWith('/api/')
        && !/private, no-store/.test(response.headers()['cache-control'] ?? '')) {
      failures.push('storefront API shared-cache header');
    }
  });
  return { context, page, verify: () => assert.deepEqual(failures, []) };
}

export async function screenshot(page, output, label) {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), label + ' overflow');
  await page.screenshot({ path: join(output, label + '.png'), fullPage: true, animations: 'disabled' });
}

async function navigationSample(page) {
  // The completed render and the next two frames use the same browser cache state.
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  return page.evaluate(() => {
    const [nav] = performance.getEntriesByType('navigation');
    const resources = performance.getEntriesByType('resource');
    const { lcp, shift } = window.__commerceNavigationSample;
    return {
      ttfbMs: Math.round(nav.responseStart),
      lcpSampleMs: lcp === null ? null : Math.round(lcp),
      layoutShiftSample: Number(shift.toFixed(3)),
      readyMs: Math.round(nav.domContentLoadedEventEnd),
      jsTransferBytes: resources.filter(resource => new URL(resource.name).pathname.endsWith('.js'))
        .reduce((sum, resource) => sum + resource.transferSize, 0),
      resourceRequests: resources.length,
    };
  });
}

export async function storefrontMetrics(browser, stores, origins) {
  const rows = [];
  for (const { origin, sku, name } of stores) {
    const profile = await storefrontProfile(browser, origins, { width: 390, height: 844 }, { measureCache: true });
    try {
      const { page } = profile;
      const cdp = await profile.context.newCDPSession(page);
      await cdp.send('Network.enable');
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      await cdp.send('Network.emulateNetworkConditions', {
        offline: false, latency: 150, downloadThroughput: 1_600_000 / 8, uploadThroughput: 750_000 / 8,
      });
      const routes = [['home', '/'], ['product', '/productos/' + sku], ['cart', '/carrito'], ['checkout-paused', '/checkout']];
      for (const [surface, path] of routes) {
        for (const round of [1, 2, 3]) {
          await cdp.send('Network.clearBrowserCache');
          for (const cache of ['cold', 'warm']) {
            const html = await page.goto(origin + path, { waitUntil: 'load' });
            assert.equal(html.status(), 200, name + ' ' + surface);
            const facts = await navigationSample(page);
            rows.push({ store: name, surface, round, cache, ...facts });
            if (surface === 'home' || surface === 'product') {
              assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'), origin + path);
              assert.equal(html.headers()['set-cookie'], undefined, 'Public HTML issued a private cookie');
            } else {
              assert.match(html.headers()['cache-control'] ?? '', /private, no-store/);
            }
          }
        }
      }
      profile.verify();
    } finally {
      await profile.context.close();
    }
  }
  return rows;
}

async function addAndReview(page, { origin, sku, name, units, shipping }) {
  const productPage = await page.goto(origin + '/productos/' + sku);
  assert.equal(productPage.status(), 200);
  assert.ok(await page.locator('link[rel="canonical"]').getAttribute('href') === origin + '/productos/' + sku);
  await control(page, 'Añadir al carrito').click();
  await page.waitForURL('**/carrito');
  for (let current = 2; current <= units; current++) {
    await page.getByRole('button', { name: /Aumentar cantidad/ }).click();
    await page.locator('output').getByText(String(current), { exact: true }).waitFor();
  }
  await page.getByRole('link', { name: 'Continuar a la entrega' }).click();
  await page.waitForURL('**/checkout');
  const entry = await page.reload({ waitUntil: 'load' });
  assert.match(entry.headers()['cache-control'] ?? '', /private, no-store/);
  const navigation = await navigationSample(page);
  const fill = (field, value) => page.locator('#checkout-' + field).fill(value);
  if (shipping) {
    await fill('regionCode', 'R1');
    await fill('communeCode', 'C1');
  }
  await control(page, 'Buscar opciones').click();
  await page.getByRole('radio', { name: shipping ? /Envío/ : /Retiro/ }).first().check();
  if (shipping) {
    await fill('street', 'Calle Sintetica');
    await fill('houseNumber', '42');
  } else {
    assert.equal(await page.locator('#checkout-street').count(), 0);
  }
  await fill('name', 'Cliente sintético');
  await fill('email', 'qa@' + name + '.invalid');
  const start = performance.now();
  const [response] = await Promise.all([
    page.waitForResponse(res => new URL(res.url()).pathname === checkoutPath + 'quotes'),
    control(page, 'Revisar pedido').click(),
  ]);
  assert.ok(response.ok(), 'Checkout quote HTTP ' + response.status());
  const quote = await response.json();
  const quoteMs = Math.round(performance.now() - start);
  await page.getByRole('checkbox').waitFor();
  assert.equal(await page.getByRole('checkbox').isChecked(), false);
  return { quote, navigation, quoteMs };
}

export async function placeStorefrontOrder(page, input, { loseReceipt = false, output } = {}) {
  const { quote, navigation, quoteMs } = await addAndReview(page, input);
  assert.equal(quote.totals.totalMinor, input.total);
  const terms = page.locator('details summary', { hasText: 'Condiciones de compra' });
  await terms.focus();
  await terms.press('Enter');
  await see(page, /La compra de ensayo/);
  await terms.press('Enter');
  if (output) await screenshot(page, output, input.name + '-' + (input.shipping ? 'shipping' : 'pickup'));

  if (loseReceipt) {
    await page.evaluate(attemptPath => {
      const transport = window.fetch;
      window.fetch = async (...args) => {
        const response = await transport(...args);
        if (response.status === 202 && new URL(response.url).pathname === attemptPath) {
          await response.text();
          throw new TypeError('Simulated lost receipt');
        }
        return response;
      };
    }, checkoutPath + 'attempts');
  }
  await page.getByRole('checkbox').check();
  const [res] = await Promise.all([
    page.waitForResponse(response => new URL(response.url()).pathname === checkoutPath + 'attempts'),
    control(page, 'Confirmar pedido de prueba').click(),
  ]);
  assert.equal(res.status(), 202, 'Checkout attempt was not admitted');
  await page.waitForURL('**/checkout/estado/*');
  await see(page, /Estamos preparando/);
  const attemptId = new URL(page.url()).pathname.split('/').at(-1);
  const orderPath = await orderLink(page).getAttribute('href');
  assert.match(attemptId, /^[a-f0-9-]{36}$/);
  assert.match(orderPath ?? '', /^\/pedido\/[a-f0-9-]{36}$/);
  const admitted = { attemptId, orderId: orderPath.split('/').at(-1) };
  return { admitted, quote, timing: { store: input.name, surface: 'checkout', sample: 'purchase', ...navigation, quoteMs } };
}

export async function verifyPending(page, { admitted }) {
  const url = new URL('/checkout/estado/' + admitted.attemptId, page.url()).href;
  await page.goto(url + '?result=success');
  await see(page, /Estamos verificando/);
  assert.equal(page.url(), url, 'An unverified return stayed in the URL');
  assert.equal(await page.getByText('Pedido confirmado', { exact: true }).count(), 0);
}

export async function openConfirmed(page, { admitted }) {
  await page.reload();
  await see(page, 'Pedido confirmado');
  await orderLink(page).click();
  await page.waitForURL('**/' + admitted.orderId);
  await see(page, 'Pago · Pagado');
  const response = await page.reload();
  assert.match(response.headers()['cache-control'] ?? '', /private, no-store/);
  assert.match(response.headers()['x-robots-tag'] ?? '', /noindex/);
  assert.doesNotMatch(await response.text(), /Cliente sintético|qa@|Calle Sintetica/);
  return page.url();
}

export async function verifyServiceLink(profile, storefronts, primary, link, orderUrl) {
  const { page } = profile;
  const response = await page.goto(orderUrl);
  assert.equal(response.headers()['x-robots-tag'], 'noindex, nofollow');
  await see(page, /El acceso no está disponible/);
  const target = new URL(link);
  assert.equal(target.origin, primary);
  assert.equal(target.pathname, '/pedido/acceso');
  assert.match(target.hash, /^#token=[a-f0-9]{64}$/);
  assert.equal(target.search, '');
  const redeem = async origin => {
    await page.goto(origin + target.pathname + target.hash).catch(() => {
      throw new Error('Unable to open the temporary order link');
    });
    await control(page, 'Canjear enlace').click();
    assert.equal(new URL(page.url()).hash, '');
  };
  const other = storefronts.find(origin => origin !== primary);
  await redeem(other);
  await see(page, /El acceso no está disponible/);
  await redeem(primary);
  await see(page, 'Pago · Pagado');
  assert.equal(page.url(), orderUrl);
  profile.verify();
}

export async function verifyAftercare(profiles, stores, output) {
  const { buyer, pickup, other } = profiles;
  await buyer.reload();
  await see(buyer, 'Pago · Reembolso parcial');
  await see(buyer, 'Entrega · Entregado');
  await buyer.getByRole('listitem').filter({ hasText: /^Reembolso confirmado ·/ }).waitFor();
  await screenshot(buyer, output, 'storefront-refund');
  await pickup.reload();
  await see(pickup, 'Entrega · Retirado');
  await pickup.getByRole('listitem').filter({ hasText: /^Listo para retirar ·/ }).waitFor();
  await screenshot(pickup, output, 'storefront-pickup');
  await other.reload();
  await see(other, 'Pago · Reembolsado');
  await see(other, 'Cancelado');
  await screenshot(other, output, 'storefront-cancellation');
  for (const { page, origin } of stores) {
    await page.goto(origin + '/carrito');
    await see(page, 'Las compras están en pausa.');
    assert.equal(await page.getByRole('link', { name: 'Continuar a la entrega' }).count(), 0);
  }
}
