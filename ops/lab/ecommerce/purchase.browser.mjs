import { createRequire } from 'node:module';
import { readFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const root = new URL('../../../', import.meta.url);
const { chromium } = createRequire(new URL('nodia-client/package.json', root))('playwright');
const info = JSON.parse(await readFile(new URL('.tmp/ec-f1-13/purchase-lab.json', root)));
const dir = fileURLToPath(new URL('output/playwright/ec-f1-13/', root));
await mkdir(dir, { recursive: true });
const { naranjo: A, bruma: B } = info.stores;
assert.match(info.control, /^http:\/\/127\.0\.0\.1:\d+\/$/);
const ctrl = async (action, attemptId, extra = {}) => {
  const response = await fetch(info.control, {
    method: 'POST', redirect: 'error', headers: { Authorization: 'Bearer ' + info.token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, attemptId, ...extra }),
  });
  assert.equal(response.status, 200, action);
  return response.json();
};
const browser = await chromium.launch({
  channel: process.env.PW_CHANNEL || 'chrome',
  args: ['--host-resolver-rules=MAP *.example.test:443 127.0.0.1:' + info.port, '--no-proxy-server'],
});
let launches = 0;
const errors = [];
const pages = [];
async function profile(mobile = false) {
  const context = await browser.newContext({
    ignoreHTTPSErrors: true, locale: 'es-CL', isMobile: mobile, hasTouch: mobile,
    viewport: mobile ? { width: 375, height: 812 } : { width: 1366, height: 850 },
  });
  await context.route('**/*', route => {
    const req = route.request();
    if ([A.origin, B.origin].includes(new URL(req.url()).origin)) return route.continue();
    if (req.url() === 'https://payments.invalid/launch' && req.method() === 'POST' &&
        /^token_ws=[0-9a-f]{64}$/.test(req.postData() ?? '')) {
      launches++;
      return route.fulfill({ contentType: 'text/html', body: '<h1>Pasarela local</h1>' });
    }
    errors.push('unexpected origin');
    return route.abort();
  });
  context.on('page', page => {
    pages.push(page);
    page.setDefaultTimeout(6500);
    page.on('pageerror', () => errors.push('page error'));
    page.on('response', res => {
      const path = new URL(res.url()).pathname;
      if (path.startsWith('/api/')) {
        if (!/private, no-store/.test(res.headers()['cache-control'])) errors.push('API cache');
      }
    });
  });
  return context.newPage();
}
const button = (page, name) => page.getByRole('button', { name });
const see = (page, value) => page.getByText(value).first().waitFor();
const snap = async (page, name) => {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name);
  await page.screenshot({ path: dir + name + '.png', fullPage: true });
};
async function reviewTerms(page, name) {
  const summary = page.locator('details summary', { hasText: 'Condiciones de compra' });
  await summary.focus();
  await summary.press('Enter');
  const terms = page.locator('details p[lang="es"]');
  await terms.waitFor();
  const text = await terms.innerText();
  assert.match(text, /La compra de ensayo/);
  const uri = await page.getByRole('link', { name: 'Guardar condiciones' }).getAttribute('href');
  assert.ok(decodeURIComponent(uri).endsWith(text));
  const [file] = await Promise.all([page.waitForEvent('download'),
    page.getByRole('link', { name: 'Guardar condiciones' }).click()]);
  assert.equal(await readFile(await file.path(), 'utf8'), decodeURIComponent(uri.split(',')[1]));
  await file.delete();
  assert.equal(await page.getByRole('checkbox').isChecked(), false);
  await snap(page, name);
  await summary.press('Enter');
}
async function add(page, store) {
  await page.goto(store.origin + (store === A ? '/productos/pan-500g' : '/productos/bandeja'));
  await button(page, 'Añadir al carrito').click();
  await page.waitForURL('**/carrito');
  await see(page, 'Continuar a la entrega');
}
async function checkout(page, shipping = false) {
  await page.getByRole('link', { name: 'Continuar a la entrega' }).click();
  const fill = (field, value) => page.locator('#checkout-' + field).fill(value);
  if (shipping) {
    await fill('regionCode', 'R1');
    await fill('communeCode', 'C1');
  }
  await button(page, 'Buscar opciones').click();
  await page.getByRole('radio', { name: shipping ? /Envío/ : /Retiro/ }).first().check();
  if (shipping) {
    await fill('street', 'Calle de prueba');
    await fill('houseNumber', '42');
  } else assert.equal(await page.locator('#checkout-street').count(), 0);
  await fill('name', 'Persona Laboratorio');
  await fill('email', 'qa@naranjo.invalid');
  assert.equal(await page.locator('#checkout-email').getAttribute('autocomplete'), 'email');
  await button(page, 'Revisar pedido').click();
  await page.getByRole('checkbox').waitFor();
}
async function confirm(page) {
  await page.getByRole('checkbox').check();
  await button(page, 'Confirmar pedido de prueba').click();
  await page.waitForURL('**/checkout/estado/*');
  return new URL(page.url()).pathname.split('/').at(-1);
}
const check = async page => button(page, 'Volver a consultar').click();
try {
  const paused = await profile();
  await ctrl('pause', null, { enabled: true });
  try {
    await paused.goto(A.origin + '/carrito');
    await see(paused,'Las compras están en pausa');
    assert.equal(await paused.getByText('Continuar a la entrega').count(), 0);
  } finally {
    await ctrl('pause', null, { enabled: false });
  }
  await add(paused, A);
  await paused.getByText('Continuar a la entrega').click();
  await paused.locator('#checkout-regionCode').fill('R9');
  await paused.locator('#checkout-communeCode').fill('C9');
  await button(paused, 'Buscar opciones').click();
  await see(paused, /No hay envíos|no admite envío/);
  assert.equal(await paused.getByRole('radio', { name: /Envío/ }).count(), 0);
  await paused.getByRole('radio', { name: /Retiro/ }).waitFor();
  console.log('Purchases paused, no coverage, pickup available.');
  await paused.locator('#checkout-name').fill('Cliente de prueba');
  await paused.locator('#checkout-email').fill('invalido');
  await button(paused, 'Revisar pedido').click();
  assert.equal(await paused.locator('#checkout-email').getAttribute('aria-invalid'), 'true');
  await paused.locator('#checkout-email').fill('prueba@example.test');
  await paused.route('**/checkout/quotes', route => route.abort(), { times: 1 });
  await button(paused, 'Revisar pedido').click();
  await see(paused, 'No pudimos completar la consulta');
  assert.equal(await paused.locator('#checkout-name').inputValue(), 'Cliente de prueba');
  await button(paused, 'Revisar pedido').click();
  await paused.getByRole('checkbox').waitFor();
  await reviewTerms(paused, 'conditions-paused');
  await paused.locator('#checkout-regionCode').fill('R1');
  assert.equal(await paused.getByRole('checkbox').count(), 0);
  await paused.context().close();
  console.log('Invalid input, offline quote, retry and address change verified.');
  await ctrl('price', null, {store:'naranjo', sku:'pan-500g', amount:2290});
  const p = await profile();
  await add(p, A);
  const second = await p.context().newPage();
  await second.goto(A.origin + '/carrito');
  await see(second, 'Continuar a la entrega');
  await button(p, /Aumentar cantidad/).click();
  await p.locator('output').getByText('2').waitFor();
  await ctrl('price', null, {store:'naranjo', sku:'pan-500g', amount:2400});
  await button(second, /Quitar/).click();
  await see(second, 'El carrito cambió');
  await see(second, 'Antes');
  await snap(second, 'conflict');
  await button(second, /Aplicar de nuevo/).click();
  await see(second, 'Tu carrito está vacío');
  await second.close();
  await add(p, A);
  await checkout(p, true);
  await reviewTerms(p, 'conditions-p');
  await ctrl('price', null, {store:'naranjo', sku:'pan-500g', amount:2500});
  await p.getByRole('checkbox').check();
  await button(p, 'Confirmar pedido de prueba').click();
  await see(p, 'El pedido cambió');
  assert.equal(await p.getByRole('checkbox').isChecked(),false);
  assert.equal(await p.locator('#checkout-name').inputValue(),'Persona Laboratorio');
  await see(p,'$4.490');
  await snap(p,'shipping');
  const stale = await p.context().newPage();
  await stale.goto(A.origin + '/carrito');
  await checkout(stale);
  console.log('Conflict and reacceptance verified.');
  const before = (await ctrl('inspect')).attempts.length;
  let accepted = 0;
  p.on('response', response => {
    if (response.url().endsWith('/checkout/attempts') && response.status() === 202) accepted++;
  });
  await p.evaluate(() => {
    const transport = window.fetch;
    window.fetch = async (...args) => {
      const response = await transport(...args);
      if (response.url.endsWith('/checkout/attempts') && response.status === 202) {
        await response.text();
        throw new TypeError('Simulated loss of receipt');
      }
      return response;
    };
  });
  const id = await confirm(p);
  await see(p, 'Estamos preparando');
  assert.equal(accepted, 1);
  assert.equal((await ctrl('inspect')).attempts.length, before + 1);
  await stale.getByRole('checkbox').check();
  await button(stale, 'Confirmar pedido de prueba').click();
  await see(stale, /Consultar intento|Estamos preparando|El carrito cambió/);
  assert.equal((await ctrl('inspect')).attempts.length, before + 1);
  await stale.close();
  const pending = await ctrl('pending', id);
  assert.equal(pending.captures, 0);
  const statusUrl = p.url();
  await p.goto(statusUrl + '?result=success');
  await see(p, 'Estamos verificando');
  assert.equal(p.url(), statusUrl);
  await p.goto(A.origin + '/carrito');
  await p.getByText('Consultar intento').click();
  await see(p, 'Estamos verificando');
  const result = await ctrl('confirm', id);
  assert.equal(result.captures, 1);
  assert.equal(result.moves, 1);
  assert.equal(result.totalMinor, '4490');
  await check(p);
  await see(p, 'Pedido confirmado');
  await p.getByText('Ver mi pedido').click();
  await see(p, 'Pago · Pagado');
  await see(p, '$4.490');
  await see(p, 'soporte@naranjo.invalid');
  await snap(p, 'order');
  const orderUrl = p.url();
  const orderPage = await p.reload();
  assert.equal(orderPage.headers()['cache-control'], 'private, no-store');
  assert.equal(orderPage.headers()['x-robots-tag'], 'noindex');
  assert.ok(!(await orderPage.text()).includes('Persona Laboratorio'));
  await see(p, 'Pago · Pagado');
  assert.equal(await p.evaluate(() => /qa@naranjo|Calle de prueba|csrfToken/i.test(
    JSON.stringify([localStorage, sessionStorage]))), false);
  console.log('Dropped receipt, pending, false return, one capture and one stock movement, CLP 4490.');
  const guest = await profile(true);
  await guest.goto(orderUrl);
  await see(guest, 'El acceso no está disponible');
  const { token } = await ctrl('access', id);
  const link = '/pedido/acceso#token=' + token;
  async function redeem(page, origin) {
    await page.goto(origin + link);
    await button(page, 'Canjear enlace').click();
    assert.equal(new URL(page.url()).hash, '');
  }
  await redeem(guest, B.origin);
  await see(guest, 'El acceso no está disponible');
  await redeem(guest, A.origin);
  await see(guest, 'Pago · Pagado');
  assert.equal(guest.url(), orderUrl);
  await snap(guest, 'mobile-order');
  assert.equal((await ctrl('ship', id)).state, 'dispatched');
  await check(guest);
  await see(guest, 'Entrega · En camino');
  const courier = guest.getByRole('link', { name: 'LAB-102' });
  assert.equal(await courier.getAttribute('href'), 'https://tracking.example.test/track/LAB-102');
  assert.equal(await courier.getAttribute('rel'), 'noreferrer');
  await snap(guest, 'mobile-dispatch');
  assert.equal((await ctrl('deliver', id)).state, 'delivered');
  await p.reload();
  await see(p, 'Pedido completado');
  await see(p, 'Entrega · Entregado');
  await snap(p, 'delivered');
  console.log('Administrative shipping, tracking in the guest profile and delivery verified.');
  assert.equal((await ctrl('return', id)).state, 'received');
  await check(guest);
  await see(guest, 'Devolución · Recibida');
  await see(guest, 'Pago · Pagado');
  assert.equal((await ctrl('refund', id)).state, 'confirmed');
  for (const page of [guest, p]) {
    await page.reload();
    await see(page, 'Pago · Reembolso parcial');
    await see(page, 'Devolución · Recibida');
    await see(page, 'Reembolso confirmado');
    await snap(page, page === guest ? 'mobile-aftercare' : 'aftercare');
  }
  console.log('Guest return, independent payment and confirmed partial refund after reload verified.');
  const stranger = await profile();
  await redeem(stranger, A.origin);
  await see(stranger, 'El acceso no está disponible');
  await ctrl('expireAccess', id);
  await guest.reload();
  await see(guest, 'El acceso no está disponible');
  console.log('Access isolated across profiles and stores. Reuse and expiry denied.');
  for (const [action, label] of [['reject', 'No se completó el pago'], ['expire', 'Vencido'], ['review', 'Necesitamos revisar']]) {
    const customer = await profile(true);
    await add(customer, A);
    await checkout(customer);
    if (action === 'reject') await snap(customer, 'pickup');
    const attemptId = await confirm(customer);
    const row = await ctrl(action, attemptId);
    assert.equal(row.captures, 0);
    assert.equal(row.moves, 0);
    await customer.reload();
    await see(customer, label);
    await customer.getByText('Volver al carrito').click();
    await see(customer, action === 'review' ? 'Consultar intento' : 'Continuar a la entrega');
    console.log(action, row.cartStatus, row.hold);
    await customer.context().close();
  }
  const pickup = await profile(true);
  await add(pickup, A);
  await checkout(pickup);
  await reviewTerms(pickup, 'conditions-mobile');
  console.log('Conditions opened by keyboard and downloaded on desktop and mobile.');
  const pickupId = await confirm(pickup);
  await ctrl('confirm', pickupId);
  assert.equal((await ctrl('collect', pickupId)).state, 'collected');
  await pickup.reload();
  await pickup.getByText('Ver mi pedido').click();
  await see(pickup, 'Entrega · Retirado');
  await see(pickup, 'Listo para retirar');
  assert.doesNotMatch(await pickup.locator('body').innerText(), /LAB-MANUAL/);
  await snap(pickup, 'mobile-collected');
  console.log('Administrative pickup and guest history verified.');
  const mobile = await profile(true);
  await add(mobile, B);
  await button(mobile, /Aumentar cantidad/).click();
  await see(mobile, 'No hay unidades suficientes');
  assert.equal(await mobile.locator('output').textContent(), '1');
  await snap(mobile, 'mobile-cart');
  await checkout(mobile, true);
  await snap(mobile, 'mobile-shipping');
  const other = await confirm(mobile);
  await ctrl('ready', other);
  await mobile.reload();
  await button(mobile, 'Abrir pasarela').waitFor();
  assert.equal(launches, 0);
  await snap(mobile, 'ready');
  await button(mobile, 'Abrir pasarela').click();
  await see(mobile, 'Pasarela local');
  assert.equal(launches, 1);
  await mobile.goBack();
  await see(mobile, /Estamos verificando|Necesitamos revisar/);
  await mobile.reload();
  await see(mobile, /Estamos verificando|Necesitamos revisar/);
  assert.equal(await button(mobile, 'Abrir pasarela').count(), 0);
  assert.equal(launches, 1);
  console.log('One top-level POST, no replay after back and reload.');
  assert.deepEqual(errors, []);
} finally {
  try {
    await browser.close();
  } finally {
    await ctrl('stop');
  }
}
