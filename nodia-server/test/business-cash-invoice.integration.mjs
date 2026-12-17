// Run after build. CASH04_TEST_PORT selects an empty, marked loopback PG16 database.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { StorageModule } from '../dist/common/storage/storage.module.js';
import { StorageService } from '../dist/common/storage/storage.service.js';
import { InvoiceCashUploadService } from '../dist/invoice/invoice-cash-upload.js';
import { InvoiceController } from '../dist/invoice/invoice.controller.js';
import { InvoiceOcrDraftsController } from '../dist/invoice/invoice-ocr-drafts.controller.js';
import { OcrProductsController } from '../dist/invoice/ocr-products.controller.js';
import { invoiceOcrDraftBodyParser, INVOICE_OCR_DRAFT_HTTP_PATH } from '../dist/invoice/invoice-ocr-draft-body-parser.js';
import { InvoicePersistenceModule } from '../dist/invoice/invoice-persistence.module.js';
import { CreateInvoiceUseCase } from '../dist/invoice/use-case/create-invoice.use-case.js';
import { GetAllInvoicesUseCase } from '../dist/invoice/use-case/get-all-invoices.use-case.js';
import { GetInvoiceByIdUseCase } from '../dist/invoice/use-case/get-invoice-by-id.use-case.js';
import { InvoiceOcrDraftsUseCase } from '../dist/invoice/use-case/invoice-ocr-drafts.use-case.js';
import { SaveOcrProductUseCase } from '../dist/invoice/use-case/save-ocr-product.use-case.js';
import { SaveCashInvoiceUseCase } from '../dist/invoice/use-case/save-cash-invoice.use-case.js';
import { UpdateInvoiceUseCase } from '../dist/invoice/use-case/update-invoice.use-case.js';
import { CreateInvoiceUploads1791630000000 } from '../dist/migrations/1791630000000-CreateInvoiceUploads.js';
import { CreateBusinessCashCategories1793690000000 } from '../dist/migrations/1793690000000-CreateBusinessCashCategories.js';
import { CreateBusinessCashMovements1793700000000 } from '../dist/migrations/1793700000000-CreateBusinessCashMovements.js';
import { LinkBusinessCashInvoiceExpenses1793710000000 } from '../dist/migrations/1793710000000-LinkBusinessCashInvoiceExpenses.js';
import { LinkInvoiceUploadsToCashAttempts1793720000000 } from '../dist/migrations/1793720000000-LinkInvoiceUploadsToCashAttempts.js';
import { TrackProductStock1794030000000 } from '../dist/migrations/1794030000000-TrackProductStock.js';
import { AllowZeroStockProductSales1794160000000 } from '../dist/migrations/1794160000000-AllowZeroStockProductSales.js';
import { LinkProductPriceUpdateRules1794170000000 } from '../dist/migrations/1794170000000-LinkProductPriceUpdateRules.js';
import { RememberProductOcrPriceDivision1794180000000 } from '../dist/migrations/1794180000000-RememberProductOcrPriceDivision.js';
import { RememberProductOcrStockMultiplier1794240000000 } from '../dist/migrations/1794240000000-RememberProductOcrStockMultiplier.js';
import { AddProductPublication1794210000000 } from '../dist/migrations/1794210000000-AddProductPublication.js';
import { AddProductImageGallery1794220000000 } from '../dist/migrations/1794220000000-AddProductImageGallery.js';
import { AddProductDetailMutationRequests1794230000000 } from '../dist/migrations/1794230000000-AddProductDetailMutationRequests.js';
import { CreateInvoiceOcrDrafts1794560000000 } from '../dist/migrations/1794560000000-CreateInvoiceOcrDrafts.js';
import { AllowOcrProductReceipts1794570000000 } from '../dist/migrations/1794570000000-AllowOcrProductReceipts.js';
import { ProductImageModule } from '../dist/product-image/product-image.module.js';
import { ProductModule } from '../dist/product/product.module.js';
import { withBusinessCashHttpLab } from './fixtures/business-cash-http.fixture.mjs';
import { verifyProductDetail } from './business-product-detail.integration.mjs';
import { verifyProductDetailSave } from './business-product-detail-save.integration.mjs';

const business = randomUUID();
const otherBusiness = randomUUID();
const movements = '/business-cash-movements';
const ocr = '/invoices/ocr-confirmations';
const notFound = 'business:resource_not_found';
const reviewRequired = 'business:cash_invoice_review_required';
const transferNotAllowed = 'business:cash_invoice_transfer_not_allowed';
const testFile = '%PDF-1.7\nsynthetic cash integration\n%%EOF';
const month = new Intl.DateTimeFormat('en-CA', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  timeZone: 'America/Santiago',
})
  .format(new Date())
  .slice(0, 7);
const issueDate = month + '-01';
const updatedIssueDate = month + '-02';

function response(result, status, message) {
  assert.equal(result.status, status, JSON.stringify(result.body));
  if (message) assert.equal(result.body.message, message);
  return result.body;
}

function receipt(key) {
  return '/businesses/' + business + '/cash-mutation-requests/' + key;
}

function search(value) {
  return (
    movements +
    '?' +
    new URLSearchParams({
      'q[business_id_eq]': business,
      ...(value === undefined ? {} : { 'q[search]': value }),
    })
  );
}

function multipart(command, bytes = testFile, mimetype = 'application/pdf') {
  const body = new FormData();
  body.append(
    'command',
    typeof command === 'string' ? command : JSON.stringify(command),
  );
  body.append(
    'file',
    new Blob([bytes], { type: mimetype }),
    'ignored-filename.pdf',
  );
  return body;
}

function providerBody(overrides = {}) {
  return {
    business_id: business,
    request_key: randomUUID(),
    code: 'FOLIO-%_!',
    total_amount: 2500,
    data: { issue_date: issueDate, preserved: true },
    ...overrides,
  };
}

async function setup(source) {
  await source.query(`
    ALTER TABLE businesses ADD COLUMN sales_timezone varchar(64) NOT NULL DEFAULT 'America/Santiago';
    CREATE TABLE providers(
      id bigserial PRIMARY KEY, business_id uuid NOT NULL REFERENCES businesses(id),
      name varchar(255) NOT NULL, tax int NOT NULL DEFAULT 19, fields jsonb NOT NULL DEFAULT '{}',
      use_ocr boolean NOT NULL DEFAULT false, is_active boolean NOT NULL DEFAULT true,
      created_at timestamp NOT NULL DEFAULT now(), updated_at timestamp NOT NULL DEFAULT now()
    );
    CREATE TABLE invoices(
      id bigserial PRIMARY KEY, business_id uuid NOT NULL REFERENCES businesses(id),
      provider_id bigint REFERENCES providers(id), code varchar(255),
      total_amount integer NOT NULL DEFAULT 0, path_storage varchar(255) NOT NULL DEFAULT '',
      data jsonb NOT NULL DEFAULT '{}', is_active boolean NOT NULL DEFAULT true,
      created_at timestamp NOT NULL DEFAULT now(), updated_at timestamp NOT NULL DEFAULT now()
    );
    CREATE TABLE products(
      id bigserial PRIMARY KEY, business_id uuid NOT NULL REFERENCES businesses(id),
      provider_id bigint REFERENCES providers(id), code varchar(255), barcode varchar(255),
      name varchar(255) NOT NULL, alias varchar(255), measurement_unit varchar(16) NOT NULL DEFAULT 'unit',
      cost_price integer NOT NULL, cost_price_tax integer NOT NULL, sale_price integer NOT NULL,
      offer_price integer, is_offer_enabled boolean NOT NULL DEFAULT false, has_stock boolean,
      version integer NOT NULL DEFAULT 1, stock integer NOT NULL DEFAULT 0,
      is_active boolean NOT NULL DEFAULT true, created_at timestamp NOT NULL DEFAULT now(),
      updated_at timestamp NOT NULL DEFAULT now(),
      CONSTRAINT uq_business_product_code UNIQUE(business_id, code),
      CONSTRAINT uq_products_business_id_id UNIQUE(business_id, id)
    );
    CREATE UNIQUE INDEX uq_products_business_barcode ON products(business_id, barcode)
      WHERE barcode IS NOT NULL;
    CREATE TABLE product_images(
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES businesses(id),
      product_id bigint, uploaded_by bigint NOT NULL REFERENCES users(id),
      storage_key varchar(255) NOT NULL UNIQUE, mime_type varchar(80), width int, height int,
      byte_size int, is_current boolean NOT NULL DEFAULT false, status varchar(24) NOT NULL DEFAULT 'pending',
      sha256 char(64), product_version integer, reserved_product_version integer NOT NULL,
      created_at timestamptz NOT NULL DEFAULT clock_timestamp(), ready_at timestamptz,
      cleanup_after timestamptz NOT NULL DEFAULT clock_timestamp()+interval '10 minutes',
      retry_after timestamptz NOT NULL DEFAULT clock_timestamp()+interval '10 minutes',
      cleanup_attempts integer NOT NULL DEFAULT 0,
      FOREIGN KEY(business_id,product_id) REFERENCES products(business_id,id)
    );
    CREATE UNIQUE INDEX uq_product_images_current ON product_images(product_id) WHERE is_current;
    CREATE INDEX idx_product_images_cleanup ON product_images(retry_after,id) WHERE NOT is_current;
    CREATE TABLE product_logs(
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), product_id bigint NOT NULL REFERENCES products(id),
      code varchar(255), barcode varchar(255), name varchar(255) NOT NULL, alias varchar(255),
      measurement_unit varchar(16) NOT NULL DEFAULT 'unit', cost_price integer NOT NULL,
      cost_price_tax integer NOT NULL, sale_price integer NOT NULL, offer_price integer,
      is_offer_enabled boolean, has_stock boolean, product_version integer, stock integer NOT NULL DEFAULT 0,
      event_type varchar(40) NOT NULL DEFAULT 'legacy', source varchar(40) NOT NULL DEFAULT 'legacy',
      actor_id bigint, changed_fields jsonb NOT NULL DEFAULT '[]', image_id uuid,
      created_at timestamp NOT NULL DEFAULT now(), updated_at timestamp NOT NULL DEFAULT now()
    );
  `);
  const [legacy] = await source.query(
    "INSERT INTO invoices(business_id,code) VALUES($1,'pre-migration') RETURNING id",
    [business],
  );
  assert.equal((await source.runMigrations()).length, 15);
  const [migrated] = await source.query(
    'SELECT version,code FROM invoices WHERE id=$1',
    [legacy.id],
  );
  assert.deepEqual(migrated, { version: 1, code: 'pre-migration' });
  assert.deepEqual(
    await source.query('SELECT id FROM business_cash_movements'),
    [],
  );
  return legacy.id;
}

function storageRecorder() {
  const fetched = [];
  const signatures = [];
  const objects = new Map();
  const storage = {
    beforePut: undefined,
    beforeSign: undefined,
    async uploadFileOnce(key, bytes, mimetype) {
      fetched.push({ key, mimetype });
      objects.set(key, Buffer.from(bytes));
      await storage.beforePut?.(key);
    },
    async uploadFile(key, bytes, mimetype) {
      return storage.uploadFileOnce(key, bytes, mimetype);
    },
    async deleteFile(key) {
      objects.delete(key);
    },
    async downloadFile(key) {
      const bytes = objects.get(key);
      if (!bytes) throw Object.assign(new Error('Synthetic object missing'), { name: 'NoSuchKey' });
      return bytes;
    },
    async getSignedFileUrl(key, expiresIn) {
      signatures.push({ key, expiresIn });
      await storage.beforeSign?.(key);
      return 'https://storage.example.test/pd04-signed-cover';
    },
  };
  return { fetched, objects, storage, signatures };
}

function httpOptions(storage) {
  const active = [
    GetAllInvoicesUseCase,
    GetInvoiceByIdUseCase,
    CreateInvoiceUseCase,
    UpdateInvoiceUseCase,
    SaveCashInvoiceUseCase,
  ];
  const unused = Reflect.getMetadata('design:paramtypes', InvoiceController)
    .filter((token) => !active.includes(token))
    .map((provide) => ({
      provide,
      useValue: {
        execute() {
          throw new Error('Unexpected fixture endpoint');
        },
      },
    }));
  return {
    imports: [InvoicePersistenceModule, ProductModule, ProductImageModule, StorageModule],
    controllers: [InvoiceController, InvoiceOcrDraftsController, OcrProductsController],
    providers: [
      GetAllInvoicesUseCase,
      GetInvoiceByIdUseCase,
      SaveCashInvoiceUseCase,
      InvoiceCashUploadService,
      InvoiceOcrDraftsUseCase,
      SaveOcrProductUseCase,
      ...unused,
    ],
    overrides: [[StorageService, storage]],
    configureApp(app) {
      app.use(INVOICE_OCR_DRAFT_HTTP_PATH, invoiceOcrDraftBodyParser);
    },
  };
}

async function category(send, name, businessId = business, actor = '1') {
  return response(
    await send('POST', '/business-cash-categories', actor, {
      business_id: businessId,
      request_key: randomUUID(),
      name,
      description: name,
    }),
    201,
  ).result.category;
}

async function manualInvoices(
  source,
  send,
  legacyId,
  cash,
  replacement,
  alien,
) {
  response(await send('GET', '/invoices/' + legacyId, '2'), 404);
  response(await send('GET', '/invoices/' + legacyId, '4'), 403);
  const former = response(
    await send('PUT', '/invoice/' + legacyId, '1', { code: 'Legacy metadata' }),
    200,
  );
  assert.equal(former.version, undefined);
  assert.equal(
    response(await send('GET', '/invoices/' + legacyId), 200).version,
    2,
  );
  response(
    await send('POST', '/invoices', '1', {
      business_id: business,
      cash_category_id: cash.id,
    }),
    400,
  );
  response(
    await send('PUT', '/invoices/' + legacyId, '1', {
      request_key: randomUUID(),
    }),
    400,
  );

  const alienIntent = providerBody({ cash_category_id: alien.id });
  response(await send('POST', '/invoices', '1', alienIntent), 404, notFound);
  assert.equal(
    response(await send('GET', receipt(alienIntent.request_key)), 200).status,
    'rejected',
  );
  assert.equal(
    response(
      await send(
        'POST',
        '/invoices',
        '1',
        providerBody({
          cash_category_id: cash.id,
          total_amount: 0,
        }),
      ),
      400,
    ).message,
    'business:cash_invoice_invalid_amount',
  );
  const { request_key: requestKey, ...fields } = providerBody({
    cash_category_id: cash.id,
  });
  const intent = { ...fields, request_key: requestKey };
  const created = response(await send('POST', '/invoices', '1', intent), 201);
  assert.equal(created.operation, 'invoice_create');
  assert.equal(created.status, 'committed');
  const { invoice_id: invoiceId, cash_movement_id: movementId } =
    created.result;
  assert.ok(movementId);
  assert.deepEqual(
    response(await send('POST', '/invoice', '1', intent), 201),
    created,
  );
  response(
    await send('POST', '/invoices', '1', { ...intent, total_amount: 2501 }),
    409,
    'business:cash_request_key_conflict',
  );
  assert.equal(
    response(await send('GET', receipt(requestKey), '3'), 200).status,
    'unconfirmed',
  );
  const ownReceipt = await send('GET', receipt(requestKey));
  assert.equal(ownReceipt.headers.get('cache-control'), 'no-store');
  assert.deepEqual(response(ownReceipt, 200), created);
  const path = '/invoices/' + invoiceId;
  const expensePath = movements + '/' + movementId;
  const shown = response(await send('GET', path), 200);
  assert.equal(shown.version, 1);
  assert.deepEqual(shown.cash_expense, {
    movement_id: movementId,
    category: { id: cash.id, name: cash.name, is_active: true },
  });
  assert.ok(
    response(await send('GET', '/invoices?includes=false'), 200).data.some(
      ({ id, cash_expense }) =>
        id === invoiceId && cash_expense?.movement_id === movementId,
    ),
  );
  const expense = response(await send('GET', expensePath), 200);
  assert.equal(expense.source, 'invoice');
  assert.equal(expense.amount, '2500');
  assert.equal(expense.occurred_on, issueDate);
  assert.equal(expense.description, null);
  assert.deepEqual(expense.invoice, { id: invoiceId, code: fields.code });
  assert.equal(
    response(await send('GET', search('%_!')), 200).data[0].id,
    movementId,
  );
  assert.equal(
    response(await send('GET', search(invoiceId)), 200).summary.expense
      .total_amount,
    '2500',
  );
  response(
    await send('PUT', expensePath, '1', {
      request_key: randomUUID(),
      expected_version: 1,
      amount: '6000',
    }),
    400,
    'business:cash_invalid_command',
  );
  response(
    await send('PUT', expensePath, '1', {
      request_key: randomUUID(),
      expected_version: 1,
      is_active: false,
    }),
    200,
  );
  assert.equal(response(await send('GET', path), 200).version, 1);
  response(
    await send('PUT', path, '1', {
      is_active: false,
      code: 'FOLIO renombrado',
    }),
    200,
  );
  response(
    await send('PUT', path, '1', { total_amount: 2000 }),
    409,
    reviewRequired,
  );
  response(
    await send('PUT', path, '1', { data: { missing_issue_date: true } }),
    409,
    reviewRequired,
  );
  assert.equal(
    response(await send('GET', search('FOLIO renombrado')), 200).data[0].id,
    movementId,
  );
  const linked = response(await send('GET', path), 200);
  assert.equal(linked.version, 2);
  assert.deepEqual(linked.data, fields.data);
  assert.equal(linked.total_amount, 2500);
  response(
    await send('PUT', '/business-cash-categories/' + cash.id, '1', {
      request_key: randomUUID(),
      expected_version: cash.version,
      is_active: false,
    }),
    200,
  );
  const edit = {
    request_key: randomUUID(),
    expected_version: 2,
    total_amount: 3200,
    data: { issue_date: updatedIssueDate },
  };
  const edited = response(await send('PUT', path, '1', edit), 200);
  assert.deepEqual(edited.result, {
    invoice_id: invoiceId,
    invoice_version: 3,
    cash_movement_id: movementId,
  });
  assert.deepEqual(response(await send('PUT', path, '1', edit), 200), edited);
  response(
    await send('PUT', path, '1', { ...edit, request_key: randomUUID() }),
    409,
    'business:cash_version_conflict',
  );
  const synchronized = response(await send('GET', expensePath), 200);
  assert.equal(synchronized.amount, '3200');
  assert.equal(synchronized.occurred_on, updatedIssueDate);
  assert.equal(synchronized.is_active, false);
  assert.equal(synchronized.category.is_active, false);
  const withdrawal = response(
    await send('PUT', path, '1', {
      request_key: randomUUID(),
      expected_version: 3,
      total_amount: 0,
      cash_category_id: null,
    }),
    200,
  );
  assert.equal(withdrawal.result.cash_movement_id, null);
  assert.equal(response(await send('GET', path), 200).cash_expense, null);
  response(await send('GET', expensePath), 404, notFound);
  assert.equal(
    response(await send('GET', search()), 200).summary.expense.total_amount,
    '0',
  );
  response(
    await send('PUT', path, '3', { business_id: otherBusiness }),
    409,
    transferNotAllowed,
  );
  response(
    await send('PUT', path, '3', {
      request_key: randomUUID(),
      expected_version: 4,
      business_id: otherBusiness,
    }),
    409,
    transferNotAllowed,
  );
  const restore = {
    request_key: randomUUID(),
    expected_version: 4,
    total_amount: 4100,
    cash_category_id: cash.id,
  };
  response(
    await send('PUT', path, '1', restore),
    409,
    'business:cash_category_inactive',
  );
  const restored = response(
    await send('PUT', path, '1', {
      ...restore,
      request_key: randomUUID(),
      cash_category_id: replacement.id,
    }),
    200,
  );
  assert.deepEqual(restored.result, {
    invoice_id: invoiceId,
    invoice_version: 5,
    cash_movement_id: movementId,
  });
  const current = response(await send('GET', expensePath), 200);
  assert.equal(current.is_active, true);
  assert.equal(current.category.id, replacement.id);
  const [movementRow] = await source.query(
    'SELECT count(*)::int AS count FROM business_cash_movements WHERE invoice_id=$1',
    [invoiceId],
  );
  assert.equal(movementRow.count, 1);
  const events = await source.query(
    'SELECT operation FROM business_cash_movement_audit WHERE movement_id=$1 ORDER BY version',
    [movementId],
  );
  assert.deepEqual(
    events.map(({ operation }) => operation),
    [
      'invoice_create',
      'movement_update',
      'invoice_update',
      'invoice_withdraw',
      'invoice_restore',
    ],
  );
  const monthly = response(
    await send('GET', movements + '/monthly-summary?business_id=' + business),
    200,
  );
  assert.equal(monthly.summary.expense.total_amount, '4100');
  const edits = [4200, 4300].map((total_amount) => ({
    request_key: randomUUID(),
    expected_version: 5,
    total_amount,
  }));
  const competing = await Promise.all(
    edits.map((body) => send('PUT', path, '1', body)),
  );
  assert.deepEqual(competing.map(({ status }) => status).sort(), [200, 409]);
  const winner = competing.findIndex(({ status }) => status === 200);
  assert.equal(response(competing[winner], 200).result.invoice_version, 6);
  assert.equal(
    response(await send('GET', expensePath), 200).amount,
    String(edits[winner].total_amount),
  );
  const [last] = await source.query(
    'SELECT count(*)::int AS count FROM business_cash_movements WHERE invoice_id=$1',
    [invoiceId],
  );
  assert.equal(last.count, 1);
}

async function manualUpload(source, send, recorder) {
  const requestKey = randomUUID();
  const prepare = () => {
    const body = new FormData();
    body.append('business_id', business);
    body.append('request_key', requestKey);
    body.append('cash_category_id', 'null');
    body.append('total_amount', '0');
    body.append(
      'file',
      new Blob([testFile], { type: 'application/pdf' }),
      'ignored.pdf',
    );
    return body;
  };
  const beforePuts = recorder.fetched.length;
  const created = response(
    await send('POST', '/invoices', '1', prepare()),
    201,
  );
  assert.equal(created.result.cash_movement_id, null);
  assert.deepEqual(
    response(await send('POST', '/invoice', '1', prepare()), 201),
    created,
  );
  assert.equal(recorder.fetched.length, beforePuts + 1);
  const [saved] = await source.query(
    'SELECT path_storage,total_amount FROM invoices WHERE id=$1',
    [created.result.invoice_id],
  );
  assert.equal(saved.total_amount, 0);
  assert.equal(saved.path_storage, recorder.fetched.at(-1).key);
  assert.deepEqual(
    await source.query(
      'SELECT storage_key FROM invoice_uploads WHERE storage_key=$1',
      [saved.path_storage],
    ),
    [],
  );
}

function productInput(kind, label, target = {}) {
  const line = {
    invoice_code: 'SUP-' + label,
    name: 'Reviewed ' + label,
    alias: 'Alias ' + label,
    alias_reviewed: true,
    cost_price: 300,
    quantity: 1.25,
  };
  const product = {
    code: 'CAT-' + label,
    name: line.name,
    alias: line.alias,
    cost_price: 300,
    cost_price_tax: 357,
    sale_price: 685,
    is_active: true,
  };
  return {
    kind,
    line,
    ...(kind === 'manual_match'
      ? { changes: { sale_price: 684 } }
      : { product }),
    ...target,
  };
}

async function ocrDrafts(source, send, recorder, cash) {
  const path = '/businesses/' + business + '/ocr-drafts';
  const [provider] = await source.query(
    "INSERT INTO providers(business_id,name,use_ocr) VALUES($1,'Draft test supplier',true) RETURNING id",
    [business],
  );
  const snapshot = {
    schema_version: 1,
    provider: { id: provider.id, name: 'Draft test supplier', tax: 19 },
    invoice_code: 'DRAFT-001',
    invoice_total_amount: null,
    invoice_issue_date: '',
    category: { id: cash.id, name: cash.name, is_active: true },
    reviewed_price_rules: null,
    rows: [{
      code: '', name: 'Partial row', cost_price: 0, cost_price_tax: null, sale_price: null,
      quantity: 1.25, is_active: true, isUpdate: false,
    }],
  };
  const initial = { request_key: randomUUID(), name: 'Advance 50%_', snapshot };
  const create = async (input = initial) => response(await send('POST', path, '1', multipart(input)), 201);
  const [created, retried] = await Promise.all([create(), create()]);
  assert.deepEqual(retried, created);
  const draft = path + '/' + created.id;
  assert.equal(created.version, 1);
  response(await send('POST', path, '1', multipart({ ...initial, name: 'Changed' })),
    409, 'business:cash_request_key_conflict');
  response(await send('POST', path, '1', multipart({ ...initial, request_key: randomUUID(),
    snapshot: { ...snapshot, rows: [{ ...snapshot.rows[0], nestedSecrets: { any: 'synthetic' } }] } })),
  400, 'business:cash_invalid_command');
  const listing = response(await send('GET', path + '?search=' + encodeURIComponent('50%_')), 200);
  assert.deepEqual(listing, { items: [created], total: 1 });
  assert.deepEqual(response(await send('GET', draft), 200).snapshot, snapshot);
  assert.deepEqual(response(await send('GET', draft + '/file?version=1'), 200), Buffer.from(testFile));
  for (const actor of ['2', '3']) {
    response(await send('GET', draft, actor), 404, notFound);
    response(await send('GET', draft + '/file', actor), 404, notFound);
  }

  const patch = {
    version: 1, request_key: randomUUID(),
    snapshot: {
      ...snapshot, invoice_issue_date: issueDate, invoice_total_amount: 8000,
      rows: Array.from({ length: 120 }, (_, index) => ({
        ...snapshot.rows[0], code: 'row-' + index, name: 'A'.repeat(900),
      })),
    },
  };
  const updated = response(await send('PATCH', draft, '1', patch), 200);
  assert.equal(updated.version, 2);
  assert.deepEqual(response(await send('PATCH', draft, '1', patch), 200), updated);
  response(await send('GET', draft + '/file?version=1'), 409, 'business:cash_version_conflict');
  const isolatedWriteCount = recorder.fetched.length;
  const confirmation = {
    request_key: randomUUID(), business_id: business, draft_version: 2,
    invoice: {
      provider_id: provider.id, code: 'DRAFT-001', total_amount: 8000,
      issue_date: issueDate, cash_category_id: cash.id,
    },
    items: [productInput('create', 'draft-final')],
  };
  const stale = { ...confirmation, request_key: randomUUID(), draft_version: 1 };
  response(await send('POST', draft + '/confirm', '1', stale), 409, 'business:cash_version_conflict');
  assert.equal(recorder.fetched.length, isolatedWriteCount);

  await source.query('UPDATE providers SET use_ocr=false WHERE id=$1', [provider.id]);
  const unavailable = { ...confirmation, request_key: randomUUID() };
  response(await send('POST', draft + '/confirm', '1', unavailable),
    409, 'business:invoice_manual_draft.provider_unavailable');
  assert.equal(response(await send('GET', draft), 200).version, 2);
  assert.deepEqual(await source.query("SELECT id FROM invoices WHERE code='DRAFT-001'"), []);
  await source.query('UPDATE providers SET use_ocr=true WHERE id=$1', [provider.id]);
  const afterRejectedUpload = recorder.fetched.length;

  const committed = response(await send('POST', draft + '/confirm', '1', confirmation), 201);
  assert.equal(committed.status, 'committed');
  assert.ok(committed.result.cash_movement_id);
  response(await send('GET', draft), 404, notFound);
  response(await send('GET', draft + '/file'), 404, notFound);
  assert.deepEqual(response(await send('POST', draft + '/confirm', '1', confirmation), 201), committed);
  assert.deepEqual(response(await send('GET', receipt(confirmation.request_key)), 200), committed);
  assert.equal(recorder.fetched.length, afterRejectedUpload + 1);
  const [file] = await source.query('SELECT path_storage FROM invoices WHERE id=$1', [committed.result.invoice_id]);
  assert.deepEqual(recorder.objects.get(file.path_storage), Buffer.from(testFile));

  const removable = await create({ ...initial, request_key: randomUUID(), name: 'Discardable' });
  const removablePath = path + '/' + removable.id;
  const remove = removablePath + '?version=1&request_key=' + randomUUID();
  response(await send('DELETE', remove, '3'), 404, notFound);
  const entered = Promise.withResolvers();
  const release = Promise.withResolvers();
  recorder.storage.beforePut = async () => {
    entered.resolve();
    await release.promise;
  };
  const racing = {
    ...confirmation, request_key: randomUUID(), draft_version: 1,
    invoice: { ...confirmation.invoice, code: 'DRAFT-DELETED' },
    items: [productInput('create', 'draft-deleted')],
  };
  const pending = send('POST', removablePath + '/confirm', '1', racing);
  try {
    await Promise.race([entered.promise, pending.then(result => {
      throw new Error('Expected staged confirmation: ' + JSON.stringify(result.body));
    })]);
    response(await send('DELETE', remove), 204);
  } finally {
    recorder.storage.beforePut = undefined;
    release.resolve();
  }
  response(await pending, 404, notFound);
  response(await send('DELETE', remove), 204);
  assert.deepEqual(await source.query("SELECT id FROM invoices WHERE code='DRAFT-DELETED'"), []);
  assert.deepEqual(await source.query("SELECT id FROM products WHERE code='CAT-draft-deleted'"), []);
  assert.deepEqual(await source.query('SELECT draft_id FROM invoice_ocr_draft_files'), []);
}

async function saveIndividualOcrProducts(source, send, recorder) {
  const base = '/businesses/' + business;
  const draftPath = base + '/ocr-drafts';
  const savePath = base + '/ocr-products';
  const [provider] = await source.query(
    "INSERT INTO providers(business_id,name,use_ocr) VALUES($1,'Individual OCR supplier',true) RETURNING id",
    [business],
  );
  const counts = () => source.query(`SELECT
    (SELECT count(*)::integer FROM invoices) AS invoices,
    (SELECT count(*)::integer FROM business_cash_movements) AS expenses`);
  const originalCounts = await counts();
  const uploads = recorder.fetched.length;
  const row = {
    code: 'ROW', name: 'Original draft row', cost_price: 300, cost_price_tax: 357,
    sale_price: 685, quantity: 1, is_active: true, isUpdate: false,
  };
  const snapshot = {
    schema_version: 1,
    provider: { id: provider.id, tax: 19 },
    invoice_code: '', invoice_total_amount: null, invoice_issue_date: '', category: null,
    reviewed_price_rules: null,
    rows: [row, { ...row, code: 'ROW-OTHER', name: 'Pending edit retained' }],
  };
  const created = response(await send('POST', draftPath, '1', multipart({
    request_key: randomUUID(), name: 'Pending products', snapshot,
  })), 201);
  const path = draftPath + '/' + created.id;
  const command = (label, draft) => ({
    request_key: randomUUID(), provider_id: provider.id, item: productInput('create', label),
    ...(draft ? { draft: { id: created.id, ...draft } } : {}),
  });
  const first = command('individual-first', { version: 1, row_key: 'legacy-0' });
  response(await send('POST', savePath, '3', first), 404, notFound);
  response(await send('POST', savePath, '1', { ...first, invoice: {} }),
    400, 'business:cash_invalid_command');
  const repeated = await Promise.all([
    send('POST', savePath, '1', first), send('POST', savePath, '1', first),
  ]);
  const committed = response(repeated.find(result => result.status === 201), 201);
  for (const result of repeated) {
    if (result.status === 202) assert.equal(result.body.status, 'processing');
    else assert.deepEqual(response(result, 201), committed);
  }
  assert.equal(committed.status, 'committed');
  assert.equal(committed.operation, 'ocr_product_save');
  const afterFirst = response(await send('GET', path), 200);
  assert.deepEqual(committed.result.draft, {
    id: created.id, version: 2, product_count: 1, updated_at: afterFirst.updated_at,
  });
  assert.deepEqual(afterFirst.snapshot.rows, [{ ...snapshot.rows[1], row_key: 'legacy-1' }]);
  assert.deepEqual(response(await send('GET', path + '/file?version=2'), 200), Buffer.from(testFile));
  assert.deepEqual(response(await send('POST', savePath, '1', first), 201), committed);
  assert.deepEqual(response(await send('GET', receipt(first.request_key)), 200), committed);
  response(await send('POST', savePath, '1', { ...first, item: productInput('create', 'changed') }),
    409, 'business:cash_request_key_conflict');
  response(await send('POST', savePath, '1', command('stale', { version: 1, row_key: 'legacy-1' })),
    409, 'business:cash_version_conflict');
  response(await send('POST', savePath, '1', command('missing', { version: 2, row_key: 'legacy-0' })),
    409, 'business:cash_version_conflict');
  const collision = command('individual-first', { version: 2, row_key: 'legacy-1' });
  response(await send('POST', savePath, '1', collision), 409, 'product:code_conflict');
  const staleProduct = {
    ...command('stale-product', { version: 2, row_key: 'legacy-1' }),
    item: productInput('update', 'stale-product', {
      product_id: committed.result.product_id, expected_version: 2,
    }),
  };
  response(await send('POST', savePath, '1', staleProduct), 409, 'product:version_conflict');
  const stockInput = productInput('update', 'individual-first', {
    product_id: committed.result.product_id,
    expected_version: 1,
    stock_action: { mode: 'add', quantity: 1.25 },
  });
  const stockRejected = {
    ...command('stock-rejected', { version: 2, row_key: 'legacy-1' }),
    item: { ...stockInput, product: { ...stockInput.product, measurement_unit: 'kg' } },
  };
  response(await send('POST', savePath, '1', stockRejected), 400, 'product:stock_quantity_required');
  assert.deepEqual(response(await send('GET', path), 200), afterFirst);
  assert.deepEqual(response(await send('GET', path + '/file?version=2'), 200), Buffer.from(testFile));

  const last = command('individual-last', { version: 2, row_key: 'legacy-1' });
  const final = response(await send('POST', savePath, '1', last), 201);
  assert.equal(final.result.draft, null);
  response(await send('GET', path), 404, notFound);
  response(await send('GET', path + '/file'), 404, notFound);
  assert.deepEqual(await source.query('SELECT draft_id FROM invoice_ocr_draft_files WHERE draft_id=$1', [created.id]), []);
  assert.deepEqual(response(await send('POST', savePath, '1', last), 201), final);

  const standalone = response(await send('POST', savePath, '1', command('individual-standalone')), 201);
  assert.equal(standalone.result.draft, null);
  const stockCommand = { ...command('change-stock'), item: stockInput };
  const added = response(await send('POST', savePath, '1', stockCommand), 201);
  assert.deepEqual(added.result, { product_id: committed.result.product_id, draft: null });
  assert.deepEqual(response(await send('POST', savePath, '1', stockCommand), 201), added);
  assert.deepEqual(await source.query(
    'SELECT stock = 1.25 AS expected_stock, version FROM products WHERE id=$1', [committed.result.product_id],
  ), [{ expected_stock: true, version: 2 }]);
  assert.deepEqual(await source.query(
    'SELECT id, code FROM products WHERE id = ANY($1) ORDER BY id',
    [[committed.result.product_id, final.result.product_id, standalone.result.product_id]],
  ), [
    { id: committed.result.product_id, code: 'CAT-individual-first' },
    { id: final.result.product_id, code: 'CAT-individual-last' },
    { id: standalone.result.product_id, code: 'CAT-individual-standalone' },
  ]);
  assert.deepEqual(await counts(), originalCounts);
  assert.equal(recorder.fetched.length, uploads);
}

async function ocrRows(source, send, recorder, cash) {
  const providers = await source.query(
    "INSERT INTO providers(business_id,name) VALUES ($1,'Original'),($1,'Reviewed') RETURNING id",
    [business],
  );
  const products = await source.query(
    `
    INSERT INTO products(business_id,provider_id,code,name,alias,cost_price,cost_price_tax,sale_price,stock,has_stock,is_active,track_stock)
    VALUES($1,$2,'target-automatic','Auto','History',100,119,160,7,true,true,true),
          ($1,$2,'target-manual','Manual','Human',102,121,170,8,NULL,false,false)
    RETURNING id
  `,
    [business, providers[0].id],
  );
  const newProduct = productInput('create', 'new');
  newProduct.line_cost_divisor = 12;
  newProduct.product.cost_price = 25;
  newProduct.product.cost_price_tax = 30;
  const command = {
    request_key: randomUUID(),
    business_id: business,
    invoice: {
      provider_id: providers[1].id,
      code: 'OCR-1',
      total_amount: 8000,
      issue_date: issueDate,
      cash_category_id: cash.id,
    },
    items: [
      productInput('manual_match', 'manual', {
        product_id: products[1].id,
        expected_version: 1,
        track_stock: true,
        stock_action: { mode: 'replace', quantity: 0 },
      }),
      newProduct,
      productInput('update', 'auto', {
        product_id: products[0].id,
        expected_version: 1,
        stock_action: { mode: 'add', quantity: 0.125 },
      }),
    ],
  };
  response(await send('POST', ocr, '2', multipart(command)), 404, notFound);
  const beforePuts = recorder.fetched.length;
  const incorrectCost = structuredClone(command);
  incorrectCost.items[1].product.cost_price = 26;
  response(await send('POST', ocr, '1', multipart(incorrectCost)), 400,
    'business:cash_invalid_command');
  assert.equal(recorder.fetched.length, beforePuts);
  const entered = Promise.withResolvers();
  const release = Promise.withResolvers();
  recorder.storage.beforePut = async (key) => {
    entered.resolve(key);
    await release.promise;
  };
  const first = send('POST', ocr, '1', multipart(command));
  try {
    const storageKey = await Promise.race([
      entered.promise,
      first.then((result) => {
        throw new Error(
          'Expected staged PUT, received ' +
            result.status +
            ' ' +
            JSON.stringify(result.body),
        );
      }),
    ]);
    const [pending] = await source.query(
      'SELECT cash_attempt_id, uploaded_at, cleanup_started FROM invoice_uploads WHERE storage_key=$1',
      [storageKey],
    );
    assert.ok(pending.cash_attempt_id);
    assert.equal(pending.uploaded_at, null);
    assert.equal(pending.cleanup_started, false);
    const concurrent = response(
      await send('POST', '/invoice/ocr-confirmations', '1', multipart(command)),
      202,
    );
    assert.deepEqual(concurrent, {
      request_key: command.request_key,
      operation: 'invoice_ocr_confirm',
      status: 'processing',
    });
    assert.equal(
      response(await send('GET', receipt(command.request_key)), 200).status,
      'processing',
    );
  } finally {
    recorder.storage.beforePut = undefined;
    release.resolve();
  }
  const committed = response(await first, 201);
  assert.equal(recorder.fetched.length, beforePuts + 1);
  assert.equal(committed.operation, 'invoice_ocr_confirm');
  const {
    invoice_id: invoiceId,
    cash_movement_id: movementId,
    products: saved,
  } = committed.result;
  assert.deepEqual(
    saved.map(({ version }) => version),
    [2, 1, 2],
  );
  assert.deepEqual(
    [saved[0].id, saved[2].id],
    [products[1].id, products[0].id],
  );
  assert.deepEqual(
    response(
      await send('POST', '/invoice/ocr-confirmations', '1', multipart(command)),
      201,
    ),
    committed,
  );
  const changedAction = structuredClone(command);
  changedAction.items[2].stock_action.mode = 'replace';
  response(await send('POST', ocr, '1', multipart(changedAction)), 409,
    'business:cash_request_key_conflict');
  const changedDivisor = structuredClone(command);
  // Both 12 and 12.1 round the purchase cost to 25. The reviewed divisor
  // still participates in the receipt identity.
  changedDivisor.items[1].line_cost_divisor = 12.1;
  response(await send('POST', ocr, '1', multipart(changedDivisor)), 409,
    'business:cash_request_key_conflict');
  response(
    await send(
      'POST',
      ocr,
      '1',
      multipart(command, testFile + 'different bytes'),
    ),
    409,
    'business:cash_request_key_conflict',
  );
  assert.equal(recorder.fetched.length, beforePuts + 1);
  assert.equal(
    response(await send('GET', movements + '/' + movementId), 200).amount,
    '8000',
  );
  const invoice = response(await send('GET', '/invoices/' + invoiceId), 200);
  assert.equal(invoice.data.items_count, 3);
  assert.equal(invoice.data.extracted_items[0].quantity, 1.25);
  assert.equal(invoice.data.extracted_items[1].cost_price, 300);
  assert.equal(invoice.data.extracted_items[1].quantity, 1.25);
  assert.equal(
    invoice.data.extracted_items[0].matched_product_id,
    products[1].id,
  );
  assert.deepEqual(invoice.data.extracted_items[0].selected_update_fields, [
    'sale_price',
  ]);
  assert.equal(invoice.data.extracted_items[2].code, 'SUP-auto');
  assert.equal(invoice.path_storage, recorder.fetched.at(-1).key);
  assert.deepEqual(
    await source.query(
      'SELECT storage_key FROM invoice_uploads WHERE storage_key=$1',
      [invoice.path_storage],
    ),
    [],
  );
  const [manual] = await source.query(
    'SELECT provider_id, name, alias, has_stock, track_stock, stock::float8 AS stock, is_active, sale_price FROM products WHERE id=$1',
    [saved[0].id],
  );
  assert.deepEqual(manual, {
    provider_id: providers[0].id,
    name: 'Manual',
    alias: 'Human',
    has_stock: null,
    track_stock: true,
    stock: 0,
    is_active: false,
    sale_price: 680,
  });
  const [created] = await source.query(
    'SELECT provider_id, has_stock, track_stock, stock::float8 AS stock, cost_price, cost_price_tax, sale_price FROM products WHERE id=$1',
    [saved[1].id],
  );
  assert.deepEqual(created, {
    provider_id: providers[1].id,
    has_stock: null,
    track_stock: true,
    stock: 0,
    cost_price: 25,
    cost_price_tax: 30,
    sale_price: 690,
  });
  const [updated] = await source.query(
    'SELECT provider_id, has_stock, track_stock, stock::float8 AS stock, sale_price FROM products WHERE id=$1',
    [saved[2].id],
  );
  assert.deepEqual(updated, {
    provider_id: providers[0].id,
    has_stock: true,
    track_stock: true,
    stock: 7.125,
    sale_price: 690,
  });
  const logs = await source.query(
    'SELECT product_id, source, product_version, actor_id FROM product_logs WHERE product_id=ANY($1::bigint[])',
    [saved.map(({ id }) => id)],
  );
  assert.deepEqual(
    new Set(
      logs.map(
        ({ product_id, source, product_version, actor_id }) =>
          `${product_id}:${source}:${product_version}:${actor_id}`,
      ),
    ),
    new Set([
      `${saved[0].id}:update:2:1`,
      `${saved[1].id}:create:1:1`,
      `${saved[2].id}:update:2:1`,
    ]),
  );
  const filter = {
    'q[business_id_eq]': business,
    'q[tracked_stock_lteq]': '0',
  };
  const thresholdPath = (q) => '/products?' + new URLSearchParams({ includes: 'false', ...q });
  const filtered = response(await send('GET', thresholdPath(filter), '1'), 200);
  assert.deepEqual(filtered.data.map(({ id, stock, track_stock }) => ({ id, stock, track_stock })).sort((a, b) => Number(a.id) - Number(b.id)),
    [saved[0], saved[1]].map(({ id }) => ({ id, stock: 0, track_stock: true })));
  assert.equal(filtered.meta.total_items, 2);
  assert.equal(response(await send('GET', thresholdPath({
    ...filter,
    'q[tracked_stock_lteq]': '',
  }), '1'), 200).meta.total_items, 3);
  assert.equal(response(await send('GET', thresholdPath({
    ...filter,
    'q[tracked_stock_lteq]': '1.0001',
  }), '1'), 400).statusCode, 400);
  const sellable = response(await send('GET', thresholdPath({
    'q[business_id_eq]': business,
    'q[sellable_stock_eq]': 'true',
    'q[is_active_eq]': 'true',
  }), '1'), 200);
  assert.deepEqual(sellable.data.map(({ id }) => id), [saved[2].id]);
  return command;
}

async function invalidMultipart(send, recorder, command) {
  const beforePuts = recorder.fetched.length;
  const extra = multipart(command);
  extra.append('unexpected', 'field');
  response(await send('POST', ocr, '1', extra), 400);
  const duplicate = multipart(command);
  duplicate.append('command', JSON.stringify(command));
  response(await send('POST', ocr, '1', duplicate), 400);
  const duplicateFile = multipart(command);
  duplicateFile.append(
    'file',
    new Blob([testFile], { type: 'application/pdf' }),
    'duplicate.pdf',
  );
  response(await send('POST', ocr, '1', duplicateFile), 400);
  response(
    await send('POST', ocr, '1', multipart(command, testFile, 'image/png')),
    400,
  );
  response(
    await send('POST', ocr, '1', multipart(' '.repeat(1024 * 1024 + 1))),
    413,
  );
  const oversizedFile = Buffer.alloc(10 * 1024 * 1024 + 1);
  oversizedFile.write(testFile);
  response(
    await send('POST', ocr, '1', multipart(command, oversizedFile)),
    413,
  );
  assert.equal(recorder.fetched.length, beforePuts);
}

async function counts(source) {
  return (
    await source.query(`SELECT
     (SELECT count(*)::int FROM invoices) AS invoices,
     (SELECT count(*)::int FROM products) AS products,
     (SELECT count(*)::int FROM product_logs) AS logs,
     (SELECT count(*)::int FROM business_cash_movements) AS movements,
     (SELECT count(*)::int FROM business_cash_movement_audit) AS audit`)
  )[0];
}

async function ocrPublication(source, send, recorder, cash) {
  const actor = '3';
  const [supplier] = await source.query(
    "INSERT INTO providers(business_id,name) VALUES($1,'PD-03 supplier') RETURNING id",
    [business],
  );
  const [automatic, manual, omitted] = await source.query(
    `INSERT INTO products(business_id,name,cost_price,cost_price_tax,sale_price,stock,track_stock,is_publish,publication_version)
     VALUES($1,'PD-03 automatic',100,119,160,5,true,false,1),
           ($1,'PD-03 manual',102,121,170,8,true,true,4),
           ($1,'PD-03 omitted',103,123,180,4,true,true,7)
     RETURNING id`,
    [business],
  );
  const invoice = (items, code) => ({
    request_key: randomUUID(),
    business_id: business,
    invoice: { provider_id: supplier.id, code, total_amount: 8000, issue_date: issueDate, cash_category_id: cash.id },
    items,
  });
  const confirm = async (command, status, message) =>
    response(await send('POST', ocr, actor, multipart(command)), status, message);
  const read = async (id) => (await source.query(
    `SELECT is_publish, publication_version, version, sale_price, stock::float8 AS stock
       FROM products WHERE id=$1`,
    [id],
  ))[0];
  const request = (key) => send('GET', receipt(key), actor);

  const auto = productInput('update', 'pub-auto', {
    product_id: automatic.id, expected_version: 1, expected_publication_version: 1,
    stock_action: { mode: 'add', quantity: 1.25 },
  });
  auto.product.is_publish = true;
  const matched = productInput('manual_match', 'pub-manual', {
    product_id: manual.id, expected_version: 1, expected_publication_version: 4,
    changes: { is_publish: false },
  });
  const untouched = productInput('update', 'pub-omitted', {
    product_id: omitted.id, expected_version: 1,
  });
  const created = productInput('create', 'pub-new');
  const command = invoice([auto, matched, untouched, created], 'PD-03-1');

  assert.equal(response(await request(command.request_key), 200).status, 'unconfirmed');
  assert.equal((await read(automatic.id)).is_publish, false);
  assert.equal((await read(manual.id)).is_publish, true);
  const beforeUploads = recorder.fetched.length;
  for (const invalidEdit of [
    items => { items[3].product.is_publish = true; },
    items => { items[1].changes.is_publish = 'false'; },
    items => { delete items[0].expected_publication_version; },
    items => { items[2].expected_publication_version = 7; },
  ]) {
    const invalid = structuredClone(command);
    invalidEdit(invalid.items);
    await confirm(invalid, 400, 'business:cash_invalid_command');
  }
  assert.equal(recorder.fetched.length, beforeUploads);
  const result = await confirm(command, 201);
  assert.deepEqual(response(await request(command.request_key), 200), result);
  assert.deepEqual(await confirm(command, 201), result);
  const conflict = structuredClone(command);
  conflict.items[0].product.is_publish = false;
  await confirm(conflict, 409, 'business:cash_request_key_conflict');
  assert.equal(recorder.fetched.length, beforeUploads + 1);

  const [autoSaved, manualSaved, untouchedSaved, createdSaved] = result.result.products;
  assert.deepEqual(result.result.products.map(row => Object.keys(row).sort()), Array(4).fill(['id', 'version']));
  assert.deepEqual([autoSaved.id, manualSaved.id, untouchedSaved.id], [automatic.id, manual.id, omitted.id]);
  assert.deepEqual(await read(automatic.id), {
    is_publish: true, publication_version: 2, version: 2, sale_price: 690, stock: 6.25,
  });
  assert.deepEqual(await read(manual.id), {
    is_publish: false, publication_version: 5, version: 1, sale_price: 170, stock: 8,
  });
  assert.deepEqual(await read(omitted.id), {
    is_publish: true, publication_version: 7, version: 2, sale_price: 690, stock: 4,
  });
  assert.equal((await read(createdSaved.id)).is_publish, false);
  const stored = response(await send('GET', '/invoices/' + result.result.invoice_id, actor), 200);
  assert.deepEqual(stored.data.extracted_items[1].selected_update_fields, ['is_publish']);
  assert.equal(stored.data.extracted_items[0].quantity, 1.25);
  assert.equal(stored.data.extracted_items[0].cost_price, 300);
  assert.ok(stored.data.extracted_items.every(row => !Object.hasOwn(row, 'is_publish')));
  assert.equal(response(await send('GET', movements + '/' + result.result.cash_movement_id, actor), 200).amount, '8000');
  const audit = await source.query(
    "SELECT product_id,is_publish,source,changed_fields ? 'is_publish' AS changed FROM product_logs WHERE product_id=ANY($1::bigint[])",
    [[automatic.id, manual.id, omitted.id]],
  );
  assert.deepEqual(new Set(audit.map(row => `${row.product_id}:${row.is_publish}:${row.changed}:${row.source}`)),
    new Set([`${automatic.id}:true:true:update`, `${manual.id}:false:true:publication`, `${omitted.id}:true:false:update`]));

  const beforeSameValue = await counts(source);
  await confirm(invoice([productInput('manual_match', 'pub-same', {
    product_id: manual.id, expected_version: 1, expected_publication_version: 5, changes: { is_publish: false },
  })], 'PD-03-SAME'), 201);
  assert.equal((await counts(source)).logs, beforeSameValue.logs);
  assert.deepEqual(await read(manual.id), {
    is_publish: false, publication_version: 5, version: 1, sale_price: 170, stock: 8,
  });

  const stale = invoice([
    productInput('manual_match', 'pub-first', {
      product_id: manual.id, expected_version: 1, expected_publication_version: 5, changes: { is_publish: true },
    }),
    productInput('manual_match', 'pub-stale', {
      product_id: automatic.id, expected_version: 2, expected_publication_version: 2, changes: { is_publish: false },
    }),
  ], 'PD-03-STALE');
  const next = response(await send('PUT', '/products/' + automatic.id, actor, {
    is_publish: false, expected_version: 2, expected_publication_version: 2,
  }), 200);
  assert.deepEqual([next.version, next.publication_version], [2, 3]);
  const beforeConflict = await counts(source);
  const beforeConflictedProducts = await Promise.all([read(manual.id), read(automatic.id)]);
  await confirm(stale, 409, 'product:version_conflict');
  assert.equal(response(await request(stale.request_key), 200).status, 'rejected');
  assert.deepEqual(await counts(source), beforeConflict);
  assert.deepEqual(await Promise.all([read(manual.id), read(automatic.id)]), beforeConflictedProducts);
}

async function ocrCatalogFields(source, send, cash) {
  const [supplier, invoiceProvider, foreign] = await source.query(
    `INSERT INTO providers(business_id,name)
     VALUES($1,'Catalog supplier'),($1,'Invoice supplier'),($2,'Foreign supplier') RETURNING id`,
    [business, otherBusiness],
  );
  const input = (items) => ({
    request_key: randomUUID(),
    business_id: business,
    invoice: {
      provider_id: invoiceProvider.id,
      total_amount: 750,
      issue_date: issueDate,
      cash_category_id: cash.id,
    },
    items,
  });
  const confirm = async (command, status, message) =>
    response(await send('POST', ocr, '1', multipart(command)), status, message);
  const readProduct = async (id) => (await source.query(
    `SELECT code,barcode,measurement_unit,provider_id,offer_price,is_offer_enabled,is_active,
       stock::float8 AS stock,track_stock,version FROM products WHERE id=$1`,
    [id],
  ))[0];
  const create = productInput('create', 'catalog-options');
  Object.assign(create.product, {
    barcode: '0000008721',
    measurement_unit: 'kg',
    provider_id: supplier.id,
    offer_price: 655,
    is_offer_enabled: true,
  });
  create.track_stock = true;
  create.stock_action = { mode: 'replace', quantity: 2.5 };
  const withoutProvider = productInput('create', 'no-provider');
  withoutProvider.product.provider_id = null;
  const command = input([create, withoutProvider]);
  const committed = await confirm(command, 201);
  const [tracked, unassigned] = committed.result.products;
  const captured = await readProduct(tracked.id);
  assert.deepEqual(captured, {
    code: 'CAT-catalog-options',
    barcode: '0000008721',
    measurement_unit: 'kg',
    provider_id: supplier.id,
    offer_price: 655,
    is_offer_enabled: true,
    is_active: true,
    stock: 2.5,
    track_stock: true,
    version: 1,
  });
  assert.deepEqual(await readProduct(unassigned.id), {
    code: 'CAT-no-provider',
    barcode: null,
    measurement_unit: 'unit',
    provider_id: null,
    offer_price: null,
    is_offer_enabled: false,
    is_active: true,
    stock: 0,
    track_stock: true,
    version: 1,
  });
  assert.deepEqual(await confirm(command, 201), committed);
  const changedIntent = structuredClone(command);
  changedIntent.items[0].product.barcode = '0000008722';
  await confirm(changedIntent, 409, 'business:cash_request_key_conflict');

  const match = (changes, intent = {}) => productInput('manual_match', 'catalog-options', {
    product_id: tracked.id,
    expected_version: 1,
    changes,
    ...intent,
  });
  const baseline = await counts(source);
  const invalidProvider = productInput('create', 'foreign-provider');
  invalidProvider.product.provider_id = foreign.id;
  await confirm(input([invalidProvider]), 404, notFound);
  await confirm(input([match({ provider_id: foreign.id })]), 404, notFound);
  const duplicate = productInput('create', 'duplicate-barcode');
  duplicate.product.barcode = create.product.barcode;
  await confirm(input([productInput('create', 'rolled-back'), duplicate]), 409, 'product:barcode_conflict');
  await confirm(input([match({ offer_price: null })]), 400, 'product:selected_price_missing');
  await confirm(input([match({ measurement_unit: 'g' })]), 400, 'product:stock_quantity_required');
  await confirm(input([match({ measurement_unit: 'g' }, {
    stock_action: { mode: 'add', quantity: 10 },
  })]), 400, 'product:stock_quantity_required');
  assert.deepEqual(await counts(source), baseline);
  assert.deepEqual(await readProduct(tracked.id), captured);

  const update = productInput('update', 'catalog-options', {
    product_id: tracked.id,
    expected_version: 1,
  });
  Object.assign(update.product, {
    barcode: null,
    provider_id: invoiceProvider.id,
    offer_price: 613,
  });
  await confirm(input([update]), 201);
  assert.deepEqual(await readProduct(tracked.id), {
    ...captured, barcode: null, provider_id: invoiceProvider.id, offer_price: 613, version: 2,
  });

  const review = match({
    measurement_unit: 'g', provider_id: null, offer_price: null,
    is_offer_enabled: false, is_active: false,
  }, { expected_version: 2, stock_action: { mode: 'replace', quantity: 2500 } });
  const manual = await confirm(input([review]), 201);
  const invoice = response(await send('GET', '/invoices/' + manual.result.invoice_id), 200);
  assert.equal(invoice.provider_id, invoiceProvider.id);
  assert.equal(invoice.data.extracted_items[0].quantity, 1.25);
  assert.deepEqual(invoice.data.extracted_items[0].selected_update_fields, Object.keys(review.changes));
  assert.deepEqual(await readProduct(tracked.id), {
    ...captured,
    barcode: null,
    measurement_unit: 'g',
    provider_id: null,
    offer_price: null,
    is_offer_enabled: false,
    is_active: false,
    stock: 2500,
    version: 3,
  });
}

async function recovery(source, send, recorder, prior) {
  const command = {
    ...prior,
    request_key: randomUUID(),
    items: [productInput('create', 'rollback')],
  };
  const baseline = await counts(source);
  await source.query(`
    CREATE FUNCTION fail_cash04_receipt() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      IF NEW.request_key='${command.request_key}'::uuid AND NEW.status='committed' THEN
        RAISE EXCEPTION USING ERRCODE='40001', MESSAGE='synthetic terminal receipt failure';
      END IF;
      RETURN NEW;
    END;
    $$;
    CREATE TRIGGER fail_cash04_receipt BEFORE UPDATE ON business_cash_mutation_requests
    FOR EACH ROW EXECUTE FUNCTION fail_cash04_receipt();
  `);
  response(
    await send('POST', ocr, '1', multipart(command)),
    503,
    'business:cash_mutation_unavailable',
  );
  const previousKey = recorder.fetched.at(-1).key;
  assert.deepEqual(await counts(source), baseline);
  const [staged] = await source.query(
    'SELECT storage_key,uploaded_at FROM invoice_uploads WHERE storage_key=$1',
    [previousKey],
  );
  assert.ok(staged.uploaded_at);
  assert.equal(
    response(await send('GET', receipt(command.request_key)), 200).status,
    'processing',
  );
  await source.query(
    'DROP TRIGGER fail_cash04_receipt ON business_cash_mutation_requests',
  );
  await source.query(
    "UPDATE business_cash_mutation_requests SET lease_expires_at=clock_timestamp()-interval '1 second' WHERE request_key=$1",
    [command.request_key],
  );
  assert.equal(
    response(await send('GET', receipt(command.request_key)), 200).status,
    'retryable',
  );
  const recovered = response(
    await send('POST', ocr, '1', multipart(command)),
    201,
  );
  assert.notEqual(recorder.fetched.at(-1).key, previousKey);
  assert.deepEqual(
    response(await send('GET', receipt(command.request_key)), 200),
    recovered,
  );
  assert.deepEqual(
    await counts(source),
    Object.fromEntries(
      Object.entries(baseline).map(([key, value]) => [key, value + 1]),
    ),
  );

  const failedPut = {
    ...prior,
    request_key: randomUUID(),
    items: [productInput('create', 'failed-put')],
  };
  const beforeFailure = await counts(source);
  recorder.storage.beforePut = () => {
    throw new Error('synthetic failed PUT acknowledgement');
  };
  try {
    response(
      await send('POST', ocr, '1', multipart(failedPut)),
      503,
      'business:cash_mutation_unavailable',
    );
  } finally {
    recorder.storage.beforePut = undefined;
  }
  assert.deepEqual(await counts(source), beforeFailure);
  const failedKey = recorder.fetched.at(-1).key;
  assert.equal(
    response(await send('GET', receipt(failedPut.request_key)), 200).status,
    'retryable',
  );
  const retried = response(
    await send('POST', ocr, '1', multipart(failedPut)),
    201,
  );
  assert.notEqual(recorder.fetched.at(-1).key, failedKey);
  assert.ok(
    recorder.objects.has(failedKey),
    'A possibly stored object stays quarantined for the worker',
  );
  assert.equal(retried.result.products.length, 1);
  assert.equal(retried.status, 'committed');
}

async function priceRules(source, send) {
  const [target, downstream] = await source.query(`
    INSERT INTO products(business_id,code,name,cost_price,cost_price_tax,sale_price)
    VALUES ($1,'COOKIE','Cookie',100,119,400),($1,'SAMPLE','Sample',10,12,100)
    RETURNING id::text
  `, [business]);
  const fetch = async ({ id }) => {
    const query = new URLSearchParams({ includes: 'false', 'q[id_in]': id });
    const { data } = response(await send('GET', '/products?' + query, '1'), 200);
    assert.equal(data.length, 1);
    return data[0];
  };
  const update = ({ id }, fields) => send('PUT', '/products/' + id, '1', fields);
  const rule = (product, fields = ['sale_price']) => ({ target_product_id: product.id, fields });
  const nested = response(await update(target, {
    expected_version: 1, price_update_rule: rule(downstream),
  }), 200);
  const command = {
    request_key: randomUUID(),
    business_id: business,
    invoice: { provider_id: null, code: 'PRICE-RULE-1', total_amount: 50 },
    items: [productInput('create', 'cookie-box', {
      price_update_rule: {
        ...rule(target, ['sale_price', 'cost_price']),
        divisor: 6, target_expected_version: nested.version,
        rule_scope: 'session', divisor_scope: 'permanent',
      },
    })],
  };
  const first = response(await send('POST', ocr, '1', multipart(command)), 201);
  assert.deepEqual(
    (await send('POST', ocr, '1', multipart(command))).body.result, first.result,
  );
  const [origin] = first.result.products;
  assert.equal(first.result.products.length, 1);
  const afterOcr = await fetch(target);
  assert.equal(afterOcr.version, nested.version + 1);
  assert.equal(afterOcr.sale_price, 120);
  assert.equal(afterOcr.cost_price, 50);
  assert.equal((await fetch(downstream)).version, 1);
  assert.equal((await fetch(origin)).price_update_rule, null);
  assert.equal((await fetch(origin)).price_update_divisor, 6);
  const [derived] = await source.query(`
    SELECT source, changed_fields, sale_price FROM product_logs WHERE product_id=$1
    AND source='price_rule' ORDER BY product_version DESC LIMIT 1
  `, [target.id]);
  assert.deepEqual(new Set(derived.changed_fields), new Set(['sale_price', 'cost_price']));
  assert.equal(derived.sale_price, 120);

  const configured = response(await update(origin, {
    expected_version: origin.version, price_update_rule: rule(target),
  }), 200);
  assert.equal(configured.price_update_divisor, 6);
  assert.equal((await fetch(target)).version, afterOcr.version);
  const observed = { expected_version: configured.version, sale_price: 1350 };
  response(await update(origin, { ...observed, price_update_target_expected_version: nested.version }),
    409, 'product:price_update_target_conflict');
  assert.equal((await fetch(origin)).sale_price, 690);
  const changed = response(await update(origin, {
    ...observed, price_update_target_expected_version: afterOcr.version,
  }), 200);
  const afterNative = await fetch(target);
  assert.equal(afterNative.sale_price, 230);
  assert.equal(afterNative.version, afterOcr.version + 1);
  response(await update(downstream, { expected_version: 1, price_update_rule: rule(origin) }),
    409, 'product:price_update_cycle');

  const temporaryDivisor = {
    request_key: randomUUID(),
    business_id: business,
    invoice: { provider_id: null, code: 'PRICE-RULE-2', total_amount: 50 },
    items: [productInput('manual_match', 'cookie-box', {
      product_id: origin.id,
      expected_version: changed.version,
      changes: {},
      price_update_rule: {
        ...rule(target, ['cost_price']), divisor: 12, target_expected_version: afterNative.version,
        rule_scope: 'permanent', divisor_scope: 'session',
      },
    })],
  };
  const second = response(await send('POST', ocr, '1', multipart(temporaryDivisor)), 201);
  assert.deepEqual(second.result.products, [{ id: origin.id, version: changed.version + 1 }]);
  assert.deepEqual((await fetch(origin)).price_update_rule, rule(target, ['cost_price']));
  assert.equal((await fetch(origin)).price_update_divisor, 6);
  assert.equal((await fetch(target)).cost_price, 25);
}

async function catalogSearch(source, send) {
  const seeded = await source.query(`
    INSERT INTO products(business_id, code, barcode, name, alias, cost_price, cost_price_tax, sale_price, is_active)
    VALUES
      ($1, 'CAT-%_000007', NULL, 'Código de factura', NULL, 10, 12, 15, true),
      ($1, NULL, '000007123', 'Código de barras', NULL, 10, 12, 15, true),
      ($1, 'CAT-ALTERNATIVE', NULL, 'Nombre de origen', 'Alias 000007', 10, 12, 15, true),
      ($1, NULL, NULL, 'Producto 000007', NULL, 10, 12, 15, true),
      ($1, 'CAT-A000007', NULL, 'Inactivo 000007', NULL, 10, 12, 15, false)
    RETURNING id, name
  `, [business]);
  const ids = new Map(seeded.map(({ id, name }) => [name, id]));
  const list = (q) => send('GET', '/products?' + new URLSearchParams({
    includes: 'false',
    'q[business_id_eq]': business,
    'q[is_active_eq]': 'true',
    'q[s]': 'id asc',
    ...q,
  }));
  const hits = [];
  for (const page of ['1', '2']) {
    const result = response(await list({ 'q[catalog_search]': ' 000007 ', limit: '2', page }), 200);
    assert.equal(result.meta.total_items, 4);
    assert.equal(result.data.length, 2);
    hits.push(...result.data.map(({ id }) => id));
  }
  assert.deepEqual(new Set(hits), new Set([
    ids.get('Código de factura'), ids.get('Código de barras'), ids.get('Nombre de origen'), ids.get('Producto 000007'),
  ]));
  const literal = response(await list({ 'q[catalog_search]': 'cAt-%_' }), 200);
  assert.deepEqual(literal.data.map(({ id }) => id), [ids.get('Código de factura')]);
  const nameOrAlias = response(await list({ 'q[search]': '000007' }), 200);
  assert.deepEqual(new Set(nameOrAlias.data.map(({ id }) => id)), new Set([ids.get('Nombre de origen'), ids.get('Producto 000007')]));
  response(await list({ 'q[catalog_search]': 'x'.repeat(256) }), 400);
}

async function rememberOcrPriceDivision(source, send) {
  const [provider] = await source.query(
    "SELECT id FROM providers WHERE business_id=$1 AND name='Reviewed'",
    [business],
  );
  const preference = { divisor: 12, fields: ['cost_price', 'cost_price_tax'] };
  const create = productInput('create', 'remembered-division', {
    line_cost_divisor: 12,
    ocr_price_division: preference,
  });
  create.product.cost_price = 25;
  create.product.cost_price_tax = 30;
  const command = (item, code) => ({
    request_key: randomUUID(),
    business_id: business,
    invoice: { provider_id: provider.id, code, total_amount: 1200 },
    items: [item],
  });
  const first = command(create, 'remember-division');
  const saved = response(await send('POST', ocr, '1', multipart(first)), 201);
  const [target] = saved.result.products;
  const read = async () => response(await send('GET', '/products/' + target.id, '1'), 200);
  assert.deepEqual((await read()).ocr_price_division, preference);
  const query = new URLSearchParams({ includes: 'false', 'q[id_in]': target.id });
  assert.deepEqual(response(await send('GET', '/products?' + query, '1'), 200).data[0].ocr_price_division, preference);
  const edited = structuredClone(first);
  edited.items[0].ocr_price_division.divisor = 6;
  response(await send('POST', ocr, '1', multipart(edited)), 409);
  const reordered = structuredClone(first);
  reordered.items[0].ocr_price_division.fields.reverse();
  assert.deepEqual(response(await send('POST', ocr, '1', multipart(reordered)), 201), saved);

  const nextItem = {
    kind: 'update',
    product_id: target.id,
    expected_version: target.version,
    line: { ...create.line, cost_price: 360 },
    product: { ...create.product, cost_price: 30, cost_price_tax: 36 },
    line_cost_divisor: 12,
  };
  const savedNext = response(await send('POST', ocr, '1', multipart(command(nextItem, 'reuse-division'))), 201);
  const [afterReuse] = await source.query('SELECT cost_price, ocr_price_division FROM products WHERE id=$1', [target.id]);
  assert.deepEqual(afterReuse, { cost_price: 30, ocr_price_division: preference });
  const [invoice] = await source.query('SELECT data FROM invoices WHERE id=$1', [savedNext.result.invoice_id]);
  assert.equal(invoice.data.extracted_items[0].cost_price, 360);
  assert.equal(invoice.data.extracted_items[0].ocr_price_division, undefined);

  const nextPreference = { divisor: 6, fields: ['cost_price'] };
  const updated = response(await send('POST', ocr, '1', multipart(command({
    ...nextItem,
    expected_version: savedNext.result.products[0].version,
    ocr_price_division: nextPreference,
  }, 'update-division'))), 201);
  assert.deepEqual((await read()).ocr_price_division, nextPreference);

  const forget = productInput('manual_match', 'forget-division', {
    product_id: target.id,
    expected_version: updated.result.products[0].version,
    changes: {},
    ocr_price_division: null,
  });
  response(await send('POST', ocr, '1', multipart(command({ ...forget, expected_version: target.version }, 'stale-division'))), 409);
  assert.deepEqual((await read()).ocr_price_division, nextPreference);
  const cleared = response(await send('POST', ocr, '1', multipart(command(forget, 'forget-division'))), 201);
  assert.equal((await read()).ocr_price_division, null);
  const [snapshot] = await source.query(
    'SELECT ocr_price_division, changed_fields FROM product_logs WHERE product_id=$1 AND product_version=$2',
    [target.id, cleared.result.products[0].version],
  );
  assert.equal(snapshot.ocr_price_division, null);
  assert.ok(snapshot.changed_fields.includes('ocr_price_division'));
}

async function configureCatalogOcrDivision(source, send) {
  const base = {
    business_id: business, cost_price: 2400, cost_price_tax: 2856,
    sale_price: 3000, stock: 3, track_stock: true,
  };
  const target = response(await send('POST', '/products', '1', {
    ...base, code: 'CATALOG-RULE-TARGET', name: 'Linked target',
  }), 201);
  const price_update_rule = { target_product_id: target.id, fields: ['sale_price'] };
  const origin = response(await send('POST', '/products', '1', {
    ...base, code: 'CATALOG-OCR-PREFERENCE', name: 'Product with preference',
    price_update_rule, price_update_divisor: 3,
  }), 201);
  const path = '/products/' + origin.id;
  const ocr_price_division = { divisor: 12, fields: ['cost_price', 'sale_price'] };
  const command = { expected_version: origin.version, ocr_price_division };
  response(await send('PUT', path, '2', command), 404);
  response(await send('PUT', path, '1', { ocr_price_division }), 400, 'product:version_required');
  response(await send('PUT', '/products/bulk', '1', { items: [{ id: origin.id, ...command }] }), 400);
  assert.equal(response(await send('GET', path, '1'), 200).version, origin.version);
  const configured = response(await send('PUT', path, '1', command), 200);
  const preference = { divisor: 12, fields: ['sale_price', 'cost_price'] };
  assert.deepEqual(configured.ocr_price_division, preference);
  assert.equal(configured.version, origin.version + 1);
  assert.equal(configured.cost_price, origin.cost_price);
  assert.equal(configured.cost_price_tax, origin.cost_price_tax);
  assert.equal(configured.sale_price, origin.sale_price);
  assert.equal(configured.stock, origin.stock);
  assert.deepEqual(configured.price_update_rule, price_update_rule);
  assert.equal(configured.price_update_divisor, 3);
  assert.equal(response(await send('GET', '/products/' + target.id, '1'), 200).version, target.version);
  const query = new URLSearchParams({ includes: 'false', 'q[id_in]': origin.id });
  assert.deepEqual(response(await send('GET', '/products?' + query, '1'), 200).data[0].ocr_price_division, preference);
  const [log] = await source.query(
    'SELECT ocr_price_division, changed_fields FROM product_logs WHERE product_id=$1 AND product_version=$2',
    [origin.id, configured.version],
  );
  assert.deepEqual(log, { ocr_price_division: preference, changed_fields: ['ocr_price_division'] });
  const renamed = response(await send('PUT', path, '1', { name: 'Still remembers OCR division' }), 200);
  assert.deepEqual(renamed.ocr_price_division, preference);
  response(await send('PUT', path, '1', { ...command, ocr_price_division: null }), 409, 'product:version_conflict');
  const cleared = response(await send('PUT', path, '1', {
    expected_version: renamed.version, ocr_price_division: null,
  }), 200);
  assert.equal(cleared.ocr_price_division, null);
  assert.equal(cleared.cost_price, origin.cost_price);
}

async function rememberOcrStockMultiplier(source, send, recorder, cashCategory) {
  const [provider] = await source.query(
    "SELECT id FROM providers WHERE business_id=$1 AND name='Reviewed'",
    [business],
  );
  const command = (item, code, cash_category_id = null) => ({
    request_key: randomUUID(),
    business_id: business,
    invoice: { provider_id: provider.id, code, total_amount: 9600, issue_date: issueDate, cash_category_id },
    items: [item],
  });
  const confirm = async (input, status = 201, message) =>
    response(await send('POST', ocr, '1', multipart(input)), status, message);
  const divided = { divisor: 4, fields: ['cost_price'] };
  const create = productInput('create', 'remembered-stock', {
    line_cost_divisor: 4,
    ocr_price_division: divided,
    line_stock_multiplier: 4,
    ocr_stock_multiplier: 4,
    stock_action: { mode: 'add', quantity: 16 },
  });
  create.line.quantity = 4;
  create.line.cost_price = 2400;
  create.product.cost_price = 600;
  const first = command(create, 'remembered-stock', cashCategory.id);
  const invalid = structuredClone(first);
  invalid.items[0].stock_action.quantity = 15;
  const uploadedBefore = recorder.fetched.length;
  await confirm(invalid, 400, 'business:cash_invalid_command');
  assert.equal(recorder.fetched.length, uploadedBefore);
  const saved = await confirm(first);
  assert.deepEqual(await confirm(first), saved);
  assert.equal(recorder.fetched.length, uploadedBefore + 1);
  const changed = structuredClone(first);
  changed.items[0].ocr_stock_multiplier = 5;
  await confirm(changed, 409);

  const [target] = saved.result.products;
  const path = '/products/' + target.id;
  const get = async () => response(await send('GET', path, '1'), 200);
  const product = await get();
  assert.equal(product.stock, 16);
  assert.equal(product.cost_price, 600);
  assert.equal(product.ocr_stock_multiplier, 4);
  assert.deepEqual(product.ocr_price_division, divided);
  const list = new URLSearchParams({ includes: 'false', 'q[id_in]': target.id });
  assert.equal(response(await send('GET', '/products?' + list, '1'), 200).data[0].ocr_stock_multiplier, 4);
  const detail = '/businesses/' + business + path + '/detail';
  assert.equal(response(await send('GET', detail, '1'), 200).product.ocr_stock_multiplier, 4);
  const [fiscal] = await source.query(
    'SELECT total_amount, data FROM invoices WHERE id=$1',
    [saved.result.invoice_id],
  );
  assert.equal(fiscal.total_amount, 9600);
  assert.deepEqual(fiscal.data.extracted_items[0], {
    code: create.line.invoice_code, name: create.line.name, alias: create.line.alias,
    alias_reviewed: true, cost_price: 2400, quantity: 4, is_update: false,
  });
  assert.equal(response(await send('GET', movements + '/' + saved.result.cash_movement_id, '1'), 200).amount, '9600');

  const reuse = productInput('manual_match', 'reuse-stock', {
    product_id: target.id,
    expected_version: target.version,
    changes: {},
    line_stock_multiplier: 4,
    stock_action: { mode: 'add', quantity: 10 },
  });
  reuse.line.quantity = 2.5;
  const savedNext = await confirm(command(reuse, 'reuse-stock'));
  const next = await get();
  assert.equal(next.stock, 26);
  assert.equal(next.ocr_stock_multiplier, 4);
  assert.equal(next.cost_price, 600);

  const edit = { expected_version: savedNext.result.products[0].version, ocr_stock_multiplier: 2.5 };
  response(await send('PUT', path, '2', edit), 404);
  response(await send('PUT', path, '1', { ocr_stock_multiplier: 2.5 }), 400, 'product:version_required');
  const edited = response(await send('PUT', path, '1', edit), 200);
  assert.equal(edited.ocr_stock_multiplier, 2.5);
  assert.equal(edited.stock, 26);
  assert.deepEqual(edited.ocr_price_division, divided);
  const [log] = await source.query(
    'SELECT ocr_stock_multiplier, changed_fields FROM product_logs WHERE product_id=$1 AND product_version=$2',
    [target.id, edited.version],
  );
  assert.deepEqual(log, { ocr_stock_multiplier: 2.5, changed_fields: ['ocr_stock_multiplier'] });
  const forget = productInput('manual_match', 'forget-stock', {
    product_id: target.id,
    expected_version: edited.version,
    changes: {},
    ocr_stock_multiplier: null,
  });
  await confirm(command({ ...forget, expected_version: target.version }, 'stale-stock-factor'), 409);
  assert.equal((await get()).ocr_stock_multiplier, 2.5);
  await confirm(command(forget, 'forget-stock'));
  const cleared = await get();
  assert.equal(cleared.ocr_stock_multiplier, null);
  assert.equal(cleared.stock, 26);
  assert.deepEqual(cleared.ocr_price_division, divided);
  await source.transaction(async (manager) => {
    const migration = new RememberProductOcrStockMultiplier1794240000000();
    await assert.rejects(() => migration.down(manager.queryRunner), /ocr_stock_multiplier_rollback_would_lose_data/);
  });
}

await withBusinessCashHttpLab(
  {
    database: 'cash04_test',
    port: process.env.CASH04_TEST_PORT,
    marker: 'nodia-disposable:cash-04',
    migrations: [
      CreateInvoiceUploads1791630000000,
      CreateBusinessCashCategories1793690000000,
      CreateBusinessCashMovements1793700000000,
      LinkBusinessCashInvoiceExpenses1793710000000,
      LinkInvoiceUploadsToCashAttempts1793720000000,
      TrackProductStock1794030000000,
      AllowZeroStockProductSales1794160000000,
      LinkProductPriceUpdateRules1794170000000,
      RememberProductOcrPriceDivision1794180000000,
      AddProductPublication1794210000000,
      AddProductImageGallery1794220000000,
      AddProductDetailMutationRequests1794230000000,
      RememberProductOcrStockMultiplier1794240000000,
      CreateInvoiceOcrDrafts1794560000000,
      AllowOcrProductReceipts1794570000000,
    ],
    business,
    otherBusiness,
  },
  async ({ source, startHttp }) => {
    const legacyId = await setup(source);
    const recorder = storageRecorder();
    const send = await startHttp(httpOptions(recorder.storage));
    const cash = await category(send, 'Original');
    const replacement = await category(send, 'Replacement');
    const alien = await category(send, 'Other business', otherBusiness, '2');
    await manualInvoices(source, send, legacyId, cash, replacement, alien);
    await manualUpload(source, send, recorder);
    const command = await ocrRows(source, send, recorder, replacement);
    await invalidMultipart(send, recorder, command);
    await recovery(source, send, recorder, command);
    await catalogSearch(source, send);
    await priceRules(source, send);
    await ocrCatalogFields(source, send, replacement);
    await ocrPublication(source, send, recorder, replacement);
    await rememberOcrPriceDivision(source, send);
    await configureCatalogOcrDivision(source, send);
    await rememberOcrStockMultiplier(source, send, recorder, replacement);
    await ocrDrafts(source, send, recorder, replacement);
    await saveIndividualOcrProducts(source, send, recorder);
    await verifyProductDetailSave({ source, send, recorder, business, otherBusiness });
    await verifyProductDetail({ source, send, recorder, business, otherBusiness });
    console.log(
      JSON.stringify({
        task: 'business_cash_invoice',
        status: 'passed',
        checks: [
          'migrations_preserve_legacy_invoice_revision_without_backfill',
          'real_scoped_http_legacy_compatibility_and_identified_invoice_receipts',
          'single_link_sync_activity_withdraw_restore_history_version_and_totals',
          'atomic_ocr_create_update_and_manual_match_with_logs',
          'ocr_line_cost_preserved_with_divided_catalog_cost_and_exact_receipt_identity',
          'ocr_remembers_product_division_across_invoices_and_clears_it_with_exact_revision',
          'ocr_personal_drafts_keep_original_and_partial_snapshot_replay_version_and_confirm_atomically',
          'ocr_single_product_receipt_is_atomic_with_draft_row_removal_and_no_invoice_expense_or_upload',
          'catalog_sets_and_clears_ocr_division_without_changing_prices_stock_or_linked_target',
          'ocr_converts_and_remembers_stock_independently_of_prices_invoice_and_expense_with_exact_replay',
          'catalog_sets_and_ocr_clears_stock_multiplier_with_authority_revision_and_history',
          'ocr_reviewed_catalog_fields_scope_uniqueness_offer_and_unit_balance',
          'ocr_explicit_publication_create_default_omission_exact_replay_and_atomic_editorial_conflict',
          'stock_add_replace_and_tracked_native_http_filters',
          'native_and_ocr_price_rules_persist_independent_scopes_and_apply_one_hop_with_exact_target_revision',
          'catalog_search_or_filters_four_fields_before_count_and_pagination',
          'same_key_concurrent_202_no_duplicate_effect_or_upload',
          'multipart_validation_before_external_storage',
          'receipt_failure_rolls_back_products_invoice_cash_and_logs',
          'expired_or_failed_upload_reclaim_uses_new_attempt',
          'private_detail_atomic_gallery_save_exact_receipt_concurrency_and_legacy_cover',
          'product_detail_owner_super_admin_guards_private_projection_and_owner_revocation',
        ],
        limits: [
          'Compiled HTTP and isolated PostgreSQL 16.',
          'Synthetic storage, no OCR provider or external I/O.',
        ],
      }),
    );
  },
);
