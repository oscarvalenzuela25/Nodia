import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const output = new URL('../../../output/playwright/ec-f1-18/', import.meta.url);
const privacyPath = url => new URL(url).pathname;
const button = (page, name) => page.getByRole('button', { name, exact:true });

async function choose(page, trigger, option) {
  await button(page, trigger).click();
  await page.getByRole('option', { name:option, exact:true }).click();
}

async function submitted(page, suffix, expectedStatus, submit) {
  const posted = page.waitForResponse(response => response.request().method() === 'POST'
    && privacyPath(response.url()).endsWith(suffix));
  const [response] = await Promise.all([posted, submit()]);
  assert.equal(response.status(), expectedStatus, await response.text());
  assert.match(response.headers()['cache-control'], /private, no-store/);
  return response.json();
}

async function defaultCapture(page, file) {
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, file);
  await page.screenshot({ path:fileURLToPath(new URL(file + '.png', output)), fullPage:true });
}

export async function runPrivacy(page, { businessId, source, capture = defaultCapture }) {
  if (capture === defaultCapture) await mkdir(output, { recursive:true });
  const tab = page.getByRole('tab', { name:'Privacidad', exact:true });
  const select = button(page, 'Sección de Ecommerce');
  await tab.or(select).first().waitFor();
  if (await tab.isVisible()) await tab.click();
  else await choose(page, 'Sección de Ecommerce', 'Privacidad');
  await page.getByRole('heading', { name:'Solicitudes de privacidad' }).waitFor();
  await button(page, 'Nueva solicitud').click();
  const create = page.getByRole('dialog', { name:'Nueva solicitud' });
  await create.getByRole('button', { name:'Tipo de solicitud' }).click();
  await page.getByRole('option', { name:'Eliminación', exact:true }).click();
  const subjectReference = randomUUID();
  await create.getByLabel('Referencia del expediente').fill(subjectReference);
  const deadline = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
  const local = new Date(deadline.getTime() - deadline.getTimezoneOffset() * 60_000).toISOString().slice(0,16);
  await create.getByLabel('Plazo de respuesta en hora local').fill(local);
  const created = await submitted(page, '/privacy-requests', 201, () => button(create, 'Registrar solicitud').click());
  assert.equal(created.state, 'received');
  if (businessId) assert.equal(created.businessId, businessId);
  await page.getByText(subjectReference, { exact:true }).waitFor();

  async function transition(name, reason, choice, expected) {
    await button(page, name).click();
    const dialog = page.getByRole('dialog', { name });
    if (choice) {
      await button(dialog, choice[0]).click();
      await page.getByRole('option', { name:choice[1], exact:true }).click();
    }
    await button(dialog, 'Motivo').click();
    await page.getByRole('option', { name:reason, exact:true }).click();
    await dialog.getByLabel('Referencia de evidencia').fill(randomUUID());
    const result = await submitted(page, '/privacy-requests/' + created.requestId + '/transitions', 200,
      () => button(dialog,name).click());
    assert.equal(result.state, expected);
    assert.equal(result.requestId, created.requestId);
    await dialog.waitFor({ state:'hidden' });
  }

  await transition('Registrar verificación', 'Identidad constatada',
    ['Medio de verificación','Canal de contacto confirmado'], 'verified');
  await transition('Iniciar revisión', 'Revisión del alcance', undefined, 'in_review');
  await transition('Registrar decisión', 'Alcance confirmado',
    ['Decisión','Autorizar la tramitación'], 'decision_recorded');
  await page.getByText('La ejecución de la decisión queda pendiente.', { exact:true }).waitFor();
  assert.equal(await page.getByText('Sin artefacto emitido', { exact:true }).count(), 1);
  assert.equal(await button(page, 'Cerrar solicitud').count(), 0);

  if (source) {
    const [row] = await source.query(`SELECT state,decision,
      (SELECT count(*)::int FROM ecommerce_privacy_request_events WHERE request_id=$1) AS events
      FROM ecommerce_privacy_requests WHERE id=$1 AND business_id=$2 AND store_id=$3`,
      [created.requestId,created.businessId,created.storeId]);
    assert.deepEqual(row, { state:'decision_recorded', decision:'proceed', events:4 });
  }

  const initialSize = page.viewportSize();
  if (initialSize && initialSize.width >= 900) await capture(page, 'privacy-decision');
  await button(page, 'Volver a solicitudes').click();
  await choose(page, 'Estado', 'Decisión registrada');
  const row = button(page, 'Ver solicitud ' + created.requestId.slice(0,8));
  await row.click();
  await button(page, 'Volver a solicitudes').click();
  await row.waitFor();
  await page.waitForFunction(id => document.activeElement?.id === id, await row.getAttribute('id'));
  if (initialSize) {
    try {
      await page.setViewportSize({ width:390,height:844 });
      await page.getByRole('heading', { name:'Eliminación', exact:true }).waitFor();
      assert.equal(await page.getByRole('table', { name:'Solicitudes de privacidad' }).count(), 0);
      await capture(page, 'privacy-mobile');
    } finally {
      await page.setViewportSize(initialSize);
    }
  }
  console.log('Privacidad en Market: registro, verificación, revisión, decisión pendiente, filtro, foco y tarjetas móviles.');
}
