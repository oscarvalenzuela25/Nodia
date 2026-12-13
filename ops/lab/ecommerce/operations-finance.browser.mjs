import assert from "node:assert/strict";
import { readFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const output = new URL("../../../output/playwright/ec-f1-18/", import.meta.url);
const button = (scope, name) => scope.getByRole("button", { name, exact: true });

async function section(page, name) {
  const menu = button(page, "Sección de Ecommerce");
  if (await menu.isVisible()) {
    await menu.click();
    await page.getByRole("option", { name, exact: true }).click();
  } else {
    await page.getByRole("tab", { name, exact: true }).click();
  }
}

async function defaultCapture(page, filename) {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), filename);
  await page.screenshot({ path: fileURLToPath(new URL(filename + ".png", output)), fullPage: true });
}

export async function runFinance(page, { connectionId, runSettlement, calls, faults, capture = defaultCapture }) {
  if (capture === defaultCapture) await mkdir(output, { recursive: true });
  const current = new URL(page.url());
  assert.ok(current.searchParams.get("section") === "ecommerce");

  await section(page, "Informes");
  const reportResponse = page.waitForResponse(response =>
    new URL(response.url()).pathname.endsWith("/reports/financial-summary") && response.ok());
  await button(page, "Generar informe").click();
  const reply = await (await reportResponse).json();
  assert.equal(reply.axis, "ordersCreated");
  assert.equal(reply.currency, "CLP");
  await page.getByText("Pedidos y pagos web", { exact: true }).first().waitFor();
  await capture(page, "finance-report");
  const [exported] = await Promise.allSettled([
    page.waitForEvent("download",{timeout:7000}),button(page, "Descargar CSV").click(),
  ]);
  if (exported.status === "rejected") {
    console.log("Export alerts", await page.getByRole("alert").allTextContents());
    console.log("Export button", await button(page,"Descargar CSV").evaluate(node=>node.outerHTML.slice(0,290)));
    throw exported.reason;
  }
  const file = exported.value;
  assert.equal(file.suggestedFilename(), "ecommerce-financial-report.csv");
  const csv = await readFile(await file.path(), "utf8");
  assert.match(csv, /^source,kind,orderNumber,occurredAt,postedAt,currency,amount,fee,withholding,net,matchKind,entryKey,batchId\r?\n/);
  assert.doesNotMatch(csv, /@.*\.invalid|#token=/);
  await file.delete();

  await section(page, "Conciliación");
  await button(page, "Liquidaciones").click();
  await button(page, "Importar liquidación").click();
  const upload = page.getByRole("dialog", { name: "Importar liquidación" });
  await button(upload, "Cuenta de conciliación").click();
  await page.getByRole("option", { name: new RegExp(connectionId + "$") }).click();
  const now = Date.now();
  const time = offset => new Date(now + offset * 3600000).toISOString();
  const entryKey = "PANEL-QA";
  const entry = [connectionId, "lab", time(2), time(5), "QA-BATCH", entryKey, "adjustment", "", "CLP", "150",
    "0", "0", "150", time(3), time(4)].join(",");
  const header = "connectionId,environment,windowFrom,windowTo,batchId,entryKey,kind,providerId,"
    + "currency,amount,fee,withholding,net,occurredAt,postedAt";
  await upload.getByLabel("Extracto CSV").setInputFiles({
    name: "ecommerce-lab.csv", mimeType: "text/csv", buffer: Buffer.from(header + "\n" + entry + "\n"),
  });
  const accepted = page.waitForResponse(response => response.request().method() === "POST"
    && new URL(response.url()).pathname.endsWith("/settlement-imports"));
  await button(upload, "Enviar extracto").click();
  const admission = await accepted;
  assert.equal(admission.status(), 202);
  const receipt = await admission.json();
  assert.equal(receipt.status, "queued");
  await page.getByText("La liquidación está pendiente.", { exact: false }).waitFor();
  assert.equal(await runSettlement(), "applied_with_issues");
  const refresh = button(page, "Actualizar estado");
  if (await refresh.isVisible()) await refresh.click();
  await page.getByText("Aplicada con diferencias", { exact: true }).waitFor({ timeout: 26_000 });
  await page.getByText(entryKey, { exact: true }).waitFor();
  await capture(page, "finance-statement");
  await button(page, "Ver diferencias de esta liquidación").click();
  await page.getByLabel("Referencia exacta de la fila").fill(entryKey);
  await button(page, "Aplicar filtros").click();
  await button(page, "Ver diferencia").click();
  await page.getByRole("heading", { name: "Detalle de la diferencia" }).waitFor();
  await button(page, "Revisar diferencia").click();
  const dialog = page.getByRole("dialog", { name: "Revisar diferencia" });
  const reason = "Observación del operador de ensayo";
  await dialog.getByLabel("Motivo", { exact: false }).fill(reason);
  faults.financeLost = true;
  await button(dialog,"Registrar decisión").click();
  const recover = dialog.getByRole("button", { name: /Recuperar/ });
  await recover.waitFor();
  assert.equal(faults.financeStatus, 200);
  assert.equal(await dialog.getByLabel("Motivo", { exact: false }).inputValue(), reason);
  await recover.click();
  await dialog.waitFor({ state: "hidden" });
  const keys = calls.filter(item => item.path.includes("/reconciliation/cases/") && item.path.endsWith("/resolve")).map(item => item.key);
  assert.equal(keys.length, 2);
  assert.ok(keys[0] && keys[0] === keys[1]);
  await page.getByText(reason, { exact: true }).waitFor();
  await capture(page, "finance-reconciliation");
  console.log("Finance browser verified report CSV, statement admission and rows, scoped discrepancy and observation replay");
}
