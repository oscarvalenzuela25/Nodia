import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join, resolve } from 'node:path';
import { createRequire } from 'node:module';
import { randomBytes, randomUUID } from 'node:crypto';
import { instant, prepareCommunicationsLab, purchase, response } from '../../../nodia-server/test/fixtures/business-ecommerce-communications.fixture.mjs';
import { seedActors } from '../../../nodia-server/test/fixtures/business-ecommerce-cart-store.fixture.mjs';
import { startCheckoutLab } from './fintoc.fixture.mjs';
import { runFinance } from './operations-finance.browser.mjs';
import { runPrivacy } from './operations-privacy.browser.mjs';
import { marketRequestRouting } from './market-operations-routing.mjs';

const root = new URL('../../../', import.meta.url);
const client = new URL('nodia-client/', root);
const dist = name => import(new URL('nodia-server/dist/' + name + '.js',root));
const { withBusinessHttpLab } = await import('../../../nodia-server/test/fixtures/business-cash-http.fixture.mjs');
const [
  { EcommerceModule }, { ProductModule }, { SettlementWorker }, { RefundWorker }, { PrivacyPilot },
] = await Promise.all(['ecommerce/ecommerce.module','product/product.module','ecommerce/settlements/settlement-worker',
  'ecommerce/aftercare/refund-worker','ecommerce/privacy/privacy-pilot'].map(dist));
const defaultOutput = new URL('output/playwright/ec-f1-18/', root);
const viewport = { width: 1440, height: 938 };
const businessPath = shop => '/business/' + shop.scope.businessId;
const urlFor = (shop, view, id) => businessPath(shop) + '?section=ecommerce&ecommerceView=' + view +
  (id ? '&ecommerceOrder=' + id : '');
const buttons = (page,name) => page.getByRole('button',{name,exact:true});
const tabs = (page,name) => page.getByRole('tab',{name,exact:true});
const headingOrder = (page,num) => page.getByRole('heading',{name:'Pedido #' + num,exact:true});
const waitCall = (page,suffix,method = 'POST') => {
  const pending = page.waitForResponse(res => new URL(res.url()).pathname.endsWith(suffix) && res.request().method() === method);
  void pending.catch(() => undefined);
  return pending;
};
async function screenshot(output,page,name) {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + ' horizontal overflow');
  await page.screenshot({ path: join(output, name + '.png'), animations:'disabled', fullPage:true });
}

function businessData(shop) {
  return { id:shop.scope.businessId, name: shop.name, owner_id:shop.actor, user_role:'owner',
    is_active:true, has_description:false, products_count:0, total_providers_count:0, collaborators:[], translates:[] };
}

const shellPaths = new Set(['/api/v1/auth/me', '/api/v1/authorization/context', '/api/v1/business']);
const belongsToShell = pathname => shellPaths.has(pathname)
  || /^\/api\/v1\/business\/[\da-f-]+$/i.test(pathname);

async function profile(browser, origin, auth, shops, faults, {
  width = viewport.width, height = viewport.height, lang = 'es', theme = 'light', realShell, marketApiBase,
} = {}) {
  const plan = marketRequestRouting(origin, auth.base, marketApiBase);
  const context = await browser.newContext({ viewport:{width,height}, locale:lang === 'es' ? 'es-CL' : 'en-US',
    timezoneId:'America/Santiago', colorScheme:theme, serviceWorkers:'block', acceptDownloads:true });
  const session = auth.session('3');
  await context.addInitScript(({session,lang,theme,origin}) => {
    if (location.origin !== origin) return;
    localStorage.setItem('authStore', JSON.stringify({version:1,state:session}));
    localStorage.setItem('app_language',lang);
    localStorage.setItem('configStore',JSON.stringify({version:0,state:{themeType:theme}}));
  },{session,lang,theme,origin});
  const records = shops.map(businessData);
  const shellResponses = new Map();
  const calls = [];
  const assets = new Set();
  await context.route('**/*',async route => {
    const req = route.request();
    const action = plan(req.url());
    if (!action) return route.abort();
    if (!action.target) {
      const { pathname } = new URL(req.url());
      if (pathname.startsWith('/assets/')) assets.add(pathname);
      return route.continue();
    }
    const { pathname, target, cors } = action;
    const fulfill = options => route.fulfill(cors ? {
      ...options, headers: { ...options.response?.headers(), ...options.headers, ...cors },
    } : options);
    if (cors && req.method() === 'OPTIONS') return fulfill({status:204});
    const forward = () => route.fetch({url:target, maxRetries:0, maxRedirects:0});
    if (pathname.startsWith('/api/v1/ecommerce/')) {
      const key = req.headers()['idempotency-key'];
      calls.push({path:pathname,method:req.method(),key});
      if (pathname.endsWith('/orders') && faults.listError) {
        faults.listError = false;
        return fulfill({ status: 503, json: { message:'business:ecommerce.busy' } });
      }
      if (pathname.endsWith('/orders') && faults.listInvalid) {
        faults.listInvalid = false;
        return fulfill({ json: { items:[null],nextCursor:null } });
      }
      const result = await forward();
      if (pathname.includes('/reconciliation/cases/') && pathname.endsWith('/resolve') && faults.financeLost && result.ok()) {
        faults.financeLost = false;
        faults.financeStatus = result.status();
        return route.abort('connectionreset');
      }
      if (pathname.endsWith('/fulfillment/dispatch') && faults.dispatchLost && result.ok()) {
        faults.dispatchLost = false;
        return route.abort('connectionreset');
      }
      return fulfill({response:result});
    }
    if (realShell && req.method() === 'GET' && belongsToShell(pathname)) {
      const response = await forward();
      shellResponses.set(pathname, response.status());
      return fulfill({response});
    }
    if (pathname.endsWith('/auth/me')) return fulfill({json:session.user});
    if (pathname.endsWith('/authorization/context')) return fulfill({json:{
      roles: ['super_admin'],
      actions: [],
      modules:[{module_group_key:'fixture',translates:[],modules:[{key:'business',link:'/business',translates:[]}]}],
    }});
    if (pathname.startsWith('/api/v1/business/')) {
      const match = records.find(row=>pathname === '/api/v1/business/' + row.id);
      if (match) return fulfill({json:match});
    }
    if (pathname.endsWith('/ai-providers/health')) return fulfill({json:{
      timestamp:new Date().toISOString(),overallStatus:'unknown',alerts:[],engines:null,providers:[],
      summary:{totalProviders:0,activeProviders:0,readyProviders:0,warningProviders:0,
        criticalProviders:0,operationalModes:0,incidentsCount:0},
    }});
    if (pathname.endsWith('/monthly-summary')) {
      const empty = { count:0,total_amount:'0' };
      return fulfill({json:{period:{from:'2026-12-01',to:'2027-01-01',time_zone:'America/Santiago'},
        summary:{currency:'CLP',income:empty,expense:empty}}});
    }
    if (pathname.endsWith('/availability-summary')) return fulfill({json:{
      activity:'active',total:0,tracked:0,untracked:0,in_stock:0,out_of_stock:0,
    }});
    const list = pathname === '/api/v1/business' ? records : [];
    return fulfill({json:{data:list,items:list,meta:{page:1,limit:25,total_items:list.length,total_pages:1}}});
  });
  const page = await context.newPage();
  page.setDefaultTimeout(16_000);
  page.on('console', message => {
    if (message.type() === 'error' && /React|Mui|Maximum update/.test(message.text())) console.log('Browser diagnostic',message.text().slice(0,190));
  });
  page.on('pageerror', error => console.log('Page error',error.message.slice(0,190)));
  return {context,page,calls,assets,shellResponses};
}

async function orderActions(page,source,ship,num,faults,calls,shot) {
  await headingOrder(page,num).waitFor();
  await tabs(page,'Preparación y entrega').click();
  await buttons(page,'Iniciar preparación').click();
  await buttons(page,'Confirmar').click();
  await page.getByText('En preparación',{exact:true}).first().waitFor();

  await buttons(page,'Registrar despacho').click();
  const modal = page.getByRole('dialog');
  await modal.getByLabel('Transportista').fill('Operador sintético');
  await modal.getByLabel('Código de seguimiento').fill('LAB-F18');
  await source.query('UPDATE ecommerce_orders SET version=version+1 WHERE id=$1',[ship.orderId]);
  const conflict = waitCall(page,'/fulfillment/dispatch');
  await buttons(modal,'Confirmar').click();
  assert.equal((await conflict).status(),409);
  await buttons(modal,'Revisar versión vigente').click();
  assert.equal(await modal.getByLabel('Código de seguimiento').inputValue(),'LAB-F18');
  await shot(page,'orders-dispatch-review');

  faults.dispatchLost = true;
  await buttons(modal,'Confirmar').click();
  await buttons(modal,'Recuperar guardado').click();
  await modal.waitFor({state:'hidden'});
  const dispatches = calls.filter(c => c.path.endsWith('/fulfillment/dispatch'));
  assert.equal(dispatches.length,3);
  assert.equal(dispatches[1].key,dispatches[2].key);
  assert.notEqual(dispatches[0].key,dispatches[1].key);
  const [counts] = await source.query("SELECT count(*)::int AS count FROM ecommerce_order_events WHERE order_id=$1 AND kind='dispatched'",[ship.orderId]);
  assert.equal(counts.count,1);
  await buttons(page,'Confirmar entrega').click();
  await buttons(modal,'Usar hora actual').click();
  const arrival = waitCall(page,'/fulfillment/deliver');
  await buttons(modal,'Confirmar').click();
  assert.equal((await arrival).status(),200);
  await modal.waitFor({state:'hidden'});
  await page.getByText('Entregado',{exact:true}).first().waitFor();
  await tabs(page,'Historial').click();
  await page.getByRole('heading',{name:'Entrega confirmada',exact:true}).waitFor();
  console.log('Dispatch and delivery. Stale version kept the draft, lost acknowledgment reused the same key and one event.');
}

async function fiscalAndNotice(page,shipment,source,worker,shot) {
  await tabs(page,'Documentos fiscales').click();
  await page.getByRole('heading',{name:'Boleta',exact:true}).waitFor();
  const { items } = response(await shipment.read('/fiscal-documents','3'));
  const item = items[0];
  const { shop, store, orderId } = shipment;
  const issuedAt = await instant(source);
  const evidenceReference = 'LAB-' + randomUUID();
  store.evidence.set(evidenceReference, {
    ...shop.scope, orderId, environment:'lab', kind:item.kind, issuerTaxId:item.issuerTaxId,
    evidenceReference, currency:item.currency, totalMinor:item.totalMinor, netMinor:item.netMinor, taxMinor:item.taxMinor,
    issuedAt, deliveredAt:issuedAt, folio:'1805',
  });
  await buttons(page,'Registrar documento').click();
  const modal = page.getByRole('dialog');
  await modal.getByLabel('Folio').fill('1805');
  await modal.getByLabel('Fecha de emisión').fill(issuedAt);
  await modal.getByLabel('Referencia de evidencia').fill('LAB-sin-prueba');
  const invalid = waitCall(page,'/fiscal-documents');
  await buttons(modal,'Confirmar').click();
  assert.equal((await invalid).status(),409);
  assert.equal(await modal.getByLabel('Folio').inputValue(),'1805');
  await modal.getByLabel('Referencia de evidencia').fill(evidenceReference);
  const saved = waitCall(page,'/fiscal-documents');
  await buttons(modal,'Confirmar').click();
  assert.equal((await saved).status(),201);
  await modal.waitFor({state:'hidden'});
  await page.getByText('Documentado',{exact:true}).waitFor();
  await shot(page,'orders-fiscal');

  await tabs(page,'Avisos').click();
  const confirm = page.getByRole('heading',{name:'Pedido confirmado',exact:true})
    .locator("xpath=ancestor::*[contains(@class,'MuiPaper-root')][1]");
  await buttons(confirm,'Reenviar aviso').click();
  await modal.getByLabel('Motivo').fill('Copia de ensayo solicitada');
  const resent = waitCall(page,'/resend');
  await buttons(modal,'Confirmar').click();
  assert.equal((await resent).status(),202);
  await modal.waitFor({state:'hidden'});
  await confirm.getByText('En cola',{exact:true}).waitFor();
  assert.ok(worker);
  console.log('Fiscal evidence rejected and corrected in the same dialog. Notice resend queued with its receipt.');
}

async function pickupAndAftercare(page,origin,pickup,shipment,shot) {
  const modal = page.getByRole('dialog');
  await page.goto(origin + urlFor(pickup.shop,'orders',pickup.orderId));
  await tabs(page,'Preparación y entrega').click();
  for (const action of ['Iniciar preparación','Marcar listo para retirar','Confirmar retiro']) {
    await buttons(page,action).click();
    if (action === 'Confirmar retiro') {
      await buttons(modal,'Usar hora actual').click();
      await modal.getByLabel('Referencia de evidencia').fill('LAB-RETIRO-F18');
    }
    await buttons(modal,'Confirmar').click();
    await modal.waitFor({state:'hidden'});
  }
  await page.getByText('Retirado',{exact:true}).first().waitFor();

  await page.goto(origin + urlFor(shipment.shop,'orders',shipment.orderId));
  await tabs(page,'Posventa').click();
  await buttons(page,'Abrir devolución').click();
  await buttons(modal,'Tipo de devolución').click();
  await page.getByRole('option',{name:'Garantía',exact:true}).click();
  await modal.getByLabel(/Cantidad de/).fill('1');
  await modal.getByLabel('Motivo').fill('Garantía sintética');
  await buttons(modal,'Revisar').click();
  const creation = waitCall(page,'/returns');
  await buttons(modal,'Confirmar').click();
  assert.equal((await creation).status(),201);
  await modal.waitFor({state:'hidden'});
  await buttons(page,'Registrar recepción').click();
  await buttons(modal,'Usar hora actual').click();
  await modal.getByLabel(/Cantidad de/).fill('1');
  await modal.getByRole('button',{name:/Disposición de/}).click();
  await page.getByRole('option',{name:'Reintegrar a stock',exact:true}).click();
  await buttons(modal,'Revisar').click();
  const receipt = waitCall(page,'/receive');
  await buttons(modal,'Confirmar').click();
  assert.equal((await receipt).status(),200);
  await modal.waitFor({state:'hidden'});
  await buttons(page,'Cotizar reembolso').click();
  await modal.getByLabel(/Cantidad de/).fill('1');
  await modal.getByLabel('Motivo').fill('Reembolso de ensayo');
  const quote = waitCall(page,'/refunds/quotes');
  await buttons(modal,'Revisar').click();
  assert.equal((await quote).status(),201);
  await shot(page,'orders-refund-quote');
  const request = waitCall(page,'/refunds');
  await buttons(modal,'Solicitar reembolso').click();
  const result = await request;
  assert.equal(result.status(),202);
  const { refundId } = await result.json();
  await modal.waitFor({state:'hidden'});
  await applyRefund(shipment,refundId);
  await buttons(page,'Actualizar estado').click();
  await page.getByText('Confirmado',{exact:true}).last().waitFor();
  assert.equal(response(await shipment.read()).paymentState,'partially_refunded');
  console.log('Pickup, return request, restock and confirmed partial refund through a Server quote.');
}

async function applyRefund(order,refundId) {
  order.store.account.finance(order.payment,{ fee:0,balance:0,refundFee:0 });
  assert.equal(await order.store.app.get(RefundWorker).runOne(),'pending');
  const remote = order.store.account.statement(order.payment).refunds[0];
  order.store.account.advanceRefund(remote.id,'succeeded');
  await order.shop.source.query('UPDATE ecommerce_refund_jobs SET next_observation_at=clock_timestamp() WHERE refund_id=$1',[refundId]);
  assert.equal(await order.store.app.get(RefundWorker).runOne(),'confirmed');
}

async function cancelAndSettle(page,origin,order) {
  await page.goto(origin + urlFor(order.shop,'orders',order.orderId));
  await tabs(page,'Posventa').click();
  const modal = page.getByRole('dialog');
  const commit = async (label,suffix,status) => {
    const receipt = waitCall(page,suffix);
    await buttons(modal,label).click();
    const res = await receipt;
    assert.equal(res.status(),status);
    return res.json();
  };
  await buttons(page,'Cancelar pedido').click();
  await modal.getByLabel('Motivo').fill('Cancelación con cobro de ensayo');
  await buttons(modal,'Revisar').click();
  const requested = await commit('Confirmar','/cancellation',202);
  assert.equal(requested.orderState,'cancellation_pending');
  await modal.waitFor({state:'hidden'});
  await buttons(page,'Abrir devolución').click();
  await modal.getByLabel(/Cantidad de/).fill('1');
  await modal.getByLabel('Motivo').fill('Reintegrar unidad de ensayo');
  await buttons(modal,'Revisar').click();
  await commit('Confirmar','/returns',201);
  await modal.waitFor({state:'hidden'});
  await buttons(page,'Registrar recepción').click();
  await buttons(modal,'Usar hora actual').click();
  await modal.getByLabel(/Cantidad de/).fill('1');
  await modal.getByRole('button',{name:/Disposición de/}).click();
  await page.getByRole('option',{name:'Reintegrar a stock',exact:true}).click();
  await buttons(modal,'Revisar').click();
  await commit('Confirmar','/receive',200);
  await modal.waitFor({state:'hidden'});
  await buttons(page,'Cotizar reembolso').click();
  await modal.getByLabel(/Cantidad de/).fill('1');
  await modal.getByLabel('Motivo').fill('Reembolso total de ensayo');
  await modal.getByRole('checkbox',{name:'Incluir costo de despacho'}).check();
  const quote = await commit('Revisar','/refunds/quotes',201);
  assert.equal(quote.amount,order.totals.totalMinor);
  const accepted = await commit('Solicitar reembolso','/refunds',202);
  await modal.waitFor({state:'hidden'});
  await applyRefund(order,accepted.refundId);
  await buttons(page,'Actualizar estado').click();
  assert.equal(response(await order.read()).orderState,'cancellation_pending');
  await buttons(page,'Cerrar devolución').click();
  await modal.getByLabel('Motivo').fill('Stock y reembolso verificados');
  await buttons(modal,'Revisar').click();
  await commit('Confirmar','/resolve',200);
  await modal.waitFor({state:'hidden'});
  const result = response(await order.read());
  assert.equal(result.orderState,'cancelled');
  assert.equal(result.paymentState,'refunded');
  console.log('Paid cancellation only closed after the verified full refund and stock disposition.');
}

// Use the compiled Auth and Negocios controllers with the isolated JWT guard from the test harness.
export async function marketShellForLab() {
  const [{ AuthModule }, { BusinessModule }, { AUTH_CONFIG, readAuthConfig }, { RedisService }] = await Promise.all([
    dist('auth/auth.module'), dist('business/business.module'), dist('auth/auth.config'), dist('common/redis/redis.service'),
  ]);
  return {
    modules: [AuthModule, BusinessModule],
    overrides: [
      [AUTH_CONFIG, readAuthConfig({
        AUTH_JWT_SECRET: randomBytes(32).toString('hex'),
        GOOGLE_CLIENT_ID: 'synthetic.apps.googleusercontent.com',
        NODE_ENV: 'test',
      })],
      [RedisService, { get: async () => null, set: async () => undefined }],
    ],
  };
}

export async function runMarketOperations({
  browser, origin, auth, source, a, b, shipment, pickup, foreign, worker,
  flow = 'all', output = defaultOutput, realShell = false, marketApiBase = process.env.EC19_MARKET_API_BASE,
}) {
  assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/);
  assert.match(auth.base, /^http:\/\/127\.0\.0\.1:\d+\/api\/v1$/);
  assert.ok(['all', 'orders', 'finance', 'privacy'].includes(flow));
  const directory = output instanceof URL ? fileURLToPath(output) : resolve(output);
  await mkdir(directory, { recursive: true });
  const shot = (page, name) => screenshot(directory,page,name);
  const initial = response(await shipment.read());
  assert.equal(initial.paymentState, 'paid');
  const num = initial.orderNumber;
  const faults = {};
  const desktop = await profile(browser,origin,auth,[a.shop,b.shop],faults,{realShell,marketApiBase});
  let small;
  try {
    const { page, calls, assets, shellResponses } = desktop;
    if (flow === 'all' || flow === 'orders') {
      console.log('Opening Negocios and Market.');
      await page.goto(origin + '/business');
      if (realShell) await page.getByLabel('Ver todos los negocios', { exact:true }).click();
      await page.getByText(a.shop.name,{exact:true}).first().click();
      await page.waitForURL('**' + businessPath(a.shop) + '*');
      await tabs(page,'Market').click();
      await tabs(page,'Ecommerce').click();
      await tabs(page,'Pedidos').waitFor();
      if (realShell) {
        for (const path of ['/auth/me', '/authorization/context', '/business', businessPath(a.shop)]) {
          assert.equal(shellResponses.get('/api/v1' + path), 200, path);
        }
      }
      assert.equal(calls.filter(call=>call.path.endsWith('/orders')).length,0);
      assert.equal([...assets].filter(path=>/\/(Operations|Finance|Privacy)-/.test(path)).length,0);
      faults.listError = true;
      await tabs(page,'Pedidos').click();
      await page.getByRole('alert').filter({has:buttons(page,'Reintentar')}).waitFor();
      faults.listInvalid = true;
      await buttons(page,'Reintentar').last().click();
      await page.getByRole('alert').filter({has:buttons(page,'Reintentar')}).waitFor();
      await buttons(page,'Reintentar').last().click();
      await page.getByRole('table',{name:'Pedidos',exact:true}).waitFor();
      await page.getByLabel('Número de pedido').fill(num);
      const filtered = waitCall(page,'/orders','GET');
      await buttons(page,'Aplicar filtros').click();
      assert.equal(new URL((await filtered).url()).searchParams.get('orderNumber'),num);
      const selected = buttons(page,'Pedido #' + num);
      await selected.focus();
      await selected.press('Enter');
      await headingOrder(page,num).waitFor();
      await buttons(page,'Volver a pedidos').click();
      await selected.waitFor();
      await page.waitForFunction(id => document.activeElement?.id === id,await selected.getAttribute('id'));
      assert.equal(await page.getByLabel('Número de pedido').inputValue(),num);
      assert.equal(await page.getByRole('table').getByRole('row').count(),2);
      await shot(page,'orders-desktop-filter');
      await selected.click();
      await orderActions(page,source,shipment,num,faults,calls,shot);
      await fiscalAndNotice(page,shipment,source,worker,shot);
      await pickupAndAftercare(page,origin,pickup,shipment,shot);
      await cancelAndSettle(page,origin,foreign);
      const denied = waitCall(page,'/orders/' + shipment.orderId,'GET');
      await page.goto(origin + urlFor(b.shop,'orders',shipment.orderId));
      assert.equal((await denied).status(),404);
      await page.getByRole('alert').first().waitFor();
      assert.equal(await page.getByText(shipment.email,{exact:true}).count(),0);
      await page.goto(origin + urlFor(b.shop,'orders',foreign.orderId));
      await headingOrder(page,response(await foreign.read()).orderNumber).waitFor();
      await shot(page,'orders-store-bruma');
    }
    await page.goto(origin + urlFor(a.shop,'overview'));
    await tabs(page,'Pedidos').waitFor();
    if (flow === 'all' || flow === 'finance') await runFinance(page,{
      origin,businessId:a.shop.scope.businessId,source,connectionId:a.connection.connectionId,
      runSettlement:()=>a.app.get(SettlementWorker).runOne(), calls,faults, capture:shot,
    });
    if (flow === 'all' || flow === 'privacy') await runPrivacy(page,{ businessId:a.shop.scope.businessId,source,capture:shot });
    small = await profile(browser,origin,auth,[a.shop,b.shop],{}, {width:390,height:844,lang:'en',theme:'dark',realShell,marketApiBase});
    await small.page.goto(origin + urlFor(a.shop,'orders'));
    await small.page.getByRole('heading',{name:'Orders',exact:true}).waitFor();
    await small.page.getByRole('button',{name:'Order #' + num,exact:true}).waitFor();
    await shot(small.page,'orders-mobile-en-dark');
    await small.page.setViewportSize({width:320,height:844});
    assert.ok(await small.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await small.page.setViewportSize({width:599,height:844});
    await small.page.getByRole('button',{name:'Order #' + num,exact:true}).waitFor();
    assert.equal(await small.page.getByRole('table',{name:'Orders',exact:true}).count(),0);
    await small.page.setViewportSize({width:600,height:844});
    await small.page.getByRole('table',{name:'Orders',exact:true}).waitFor();
    await small.page.setViewportSize({width:768,height:844});
    await shot(small.page,'orders-tablet-en-dark');

    console.log('Mobile cards, English/dark, 599/600 breakpoint and 768 px table.');
  } finally {
    await Promise.all([desktop.context.close(), small?.context.close()]);
  }
}

async function runStandalone() {
  const { chromium } = createRequire(new URL('package.json',client))('playwright');
  const { preview } = await import(new URL('node_modules/vite/dist/node/index.js',client));
  const flow = process.env.EC18_SCENARIO ?? 'all';
  const realShell = process.env.EC18_REAL_SHELL === '1';
  const shell = realShell ? await marketShellForLab() : { modules: [], overrides: [] };
  await withBusinessHttpLab({
    database:'ecommerce_operations_browser', seedAuthority:false, modules:[EcommerceModule,ProductModule,...shell.modules],
    migrations:[fileURLToPath(new URL('nodia-server/dist/migrations/*.js',root)).replaceAll('\\','/')],
  }, async ({source,startHttp}) => {
    await source.runMigrations({transaction:'all'});
    await seedActors(source);
    const payments = await startCheckoutLab();
    let clientServer;
    let browser;
    try {
      let auth;
      const {a,b,cart,worker} = await prepareCommunicationsLab(source,startHttp,payments,{
        overrides:[[PrivacyPilot,{enabled:true}],...shell.overrides],onReady:context=>{auth=context;},
      });
      const shipment = await purchase(a,'leche-1l',3);
      const pickup = await purchase(a,'pan-500g',1,'pickup');
      const foreign = await purchase(b,'cojin-arena',1);
      cart.enabled = false;
      assert.equal(await worker.runOne(),'submitted');
      const [row] = await source.query("SELECT id FROM ecommerce_notifications WHERE order_id=$1 AND kind='order_confirmed'",[shipment.orderId]);
      await source.query("UPDATE ecommerce_notifications SET next_observation_at=clock_timestamp()-interval '1 day' WHERE id=$1",[row.id]);
      assert.equal(await worker.runOne(),'delivered');
      for (const {shop} of [a,b]) {
        const shopBoot = response(await shop.send('GET','/ecommerce/storefront/bootstrap',null,undefined,shop.viewer));
        assert.equal(shopBoot.acceptsNewOrders,false);
      }
      process.env.VITE_API_URL = '';
      const port = Number(process.env.EC18_PORT ?? (flow === 'finance' ? 5187 : flow === 'privacy' ? 5186 : 5188));
      assert.ok(Number.isInteger(port) && port > 1023 && port < 65536);
      clientServer = await preview({ root:fileURLToPath(client),mode:'ec-f1-18',
        preview:{ host:'127.0.0.1',port,strictPort:true } });
      const origin = 'http://127.0.0.1:' + port;
      browser = await chromium.launch({channel:process.env.PW_CHANNEL || 'chrome'});
      await runMarketOperations({
        browser, origin, auth, source, a, b, shipment, pickup, foreign, worker, flow, realShell,
        output: process.env.EC18_OUTPUT,
      });
    } finally {
      await browser?.close();
      await clientServer?.close();
      await payments.close();
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  await runStandalone();
}
