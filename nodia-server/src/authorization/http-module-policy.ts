import { NODIA_CV_CONTROLLER, NODIA_CV_ROUTE } from '../nodia-cv/types/nodia-cv-profile.types.js';
import { ecommerceReferenceSettingsRoute } from '../ecommerce/reference/reference-settings.constants.js';

export type HttpModulePolicy = {
  routes: readonly string[];
  match: 'all' | 'any';
};

const USERS = '/users';
const ROLES = '/roles';
const ACTIONS = '/actions';
const MODULES = '/modules';
const AI = '/ai-providers';
const BUSINESS = '/business';

const productDetailOperations = new Set([
  'GET :productId/detail',
  'PUT :productId/detail',
  'GET :productId/detail/changes/:intentId',
  'POST :productId/detail/image-uploads',
  'GET :productId/detail/image-uploads/:id',
  'PUT :productId/detail/image-uploads/:id/content',
]);

const ecommerceOperations = new Set([
  'GET stores',
  'POST stores',
  'GET stores/creation-receipts/:requestKey',
  'GET stores/:storeId/receipts/:requestKey',
  'GET stores/:storeId',
  'PATCH stores/:storeId',
  'POST stores/:storeId/transitions',
  'PUT stores/:storeId/reference-activation',
  'GET stores/:storeId/inventory',
  'GET stores/:storeId/orders',
  'GET stores/:storeId/orders/:orderId',
  'POST stores/:storeId/orders/:orderId/fulfillment/start',
  'POST stores/:storeId/orders/:orderId/fulfillment/dispatch',
  'POST stores/:storeId/orders/:orderId/fulfillment/deliver',
  'POST stores/:storeId/orders/:orderId/fulfillment/ready-for-pickup',
  'POST stores/:storeId/orders/:orderId/fulfillment/collect',
  'POST stores/:storeId/orders/:orderId/cancellation',
  'POST stores/:storeId/orders/:orderId/returns',
  'POST stores/:storeId/orders/:orderId/returns/:returnId/receive',
  'POST stores/:storeId/orders/:orderId/returns/:returnId/resolve',
  'POST stores/:storeId/orders/:orderId/refunds/quotes',
  'POST stores/:storeId/orders/:orderId/refunds',
  'POST stores/:storeId/refunds/:refundId/reconcile',
  'GET stores/:storeId/orders/:orderId/notifications',
  'POST stores/:storeId/orders/:orderId/notifications/:notificationId/resend',
  'GET stores/:storeId/orders/:orderId/fiscal-documents',
  'POST stores/:storeId/orders/:orderId/fiscal-documents',
  'GET stores/:storeId/privacy-requests',
  'POST stores/:storeId/privacy-requests',
  'GET stores/:storeId/privacy-requests/:requestId',
  'POST stores/:storeId/privacy-requests/:requestId/transitions',
  'GET stores/:storeId/settlement-accounts',
  'POST stores/:storeId/settlement-imports',
  'GET stores/:storeId/settlement-imports',
  'GET stores/:storeId/settlement-imports/:importId',
  'GET stores/:storeId/reconciliation/cases',
  'POST stores/:storeId/reconciliation/cases/:caseId/resolve',
  'GET stores/:storeId/reports/financial-summary',
  'GET stores/:storeId/reports/financial-export',
  'GET stores/:storeId/delivery-config',
  'GET stores/:storeId/delivery-config/locations',
  'PUT stores/:storeId/delivery-config',
  'POST stores/:storeId/delivery-config/publications',
  'GET stores/:storeId/tax-config',
  'PUT stores/:storeId/tax-config',
  'POST stores/:storeId/tax-config/publications',
  'GET stores/:storeId/staff',
  'PUT stores/:storeId/staff/:userId',
  'GET stores/:storeId/domains',
  'POST stores/:storeId/domains',
  'POST stores/:storeId/domains/:domainId/verify',
  'POST stores/:storeId/domains/:domainId/canonical',
  'POST stores/:storeId/domains/:domainId/revoke',
  'POST stores/:storeId/domains/:domainId/renew',
  'GET stores/:storeId/content',
  'PUT stores/:storeId/content/draft',
  'GET stores/:storeId/content/preview',
  'GET stores/:storeId/content/publications',
  'POST stores/:storeId/content/publications',
  'GET stores/:storeId/content/brand-images',
  'GET stores/:storeId/content/brand-images/:imageId',
  'GET stores/:storeId/categories',
  'GET stores/:storeId/collections',
  'GET stores/:storeId/collections/:collectionId',
  'GET stores/:storeId/collections/:collectionId/preview',
  'POST stores/:storeId/collections',
  'PUT stores/:storeId/collections/:collectionId',
  'POST stores/:storeId/collections/:collectionId/publications',
  'GET stores/:storeId/attributes',
  'PUT stores/:storeId/attributes',
  'POST stores/:storeId/attributes/publications',
  'GET stores/:storeId/listings/:listingId/attributes',
  'PUT stores/:storeId/listings/:listingId/attributes',
  'POST stores/:storeId/categories',
  'GET stores/:storeId/categories/:categoryId',
  'PATCH stores/:storeId/categories/:categoryId',
  'PATCH stores/:storeId/categories/:categoryId/status',
  'GET stores/:storeId/sku-candidates',
  'GET stores/:storeId/imports',
  'POST stores/:storeId/imports',
  'GET stores/:storeId/imports/:importId',
  'GET stores/:storeId/imports/:importId/groups',
  'POST stores/:storeId/imports/:importId/confirm',
  'GET stores/:storeId/imports/:importId/products-csv',
  'GET stores/:storeId/catalog-exports',
  'GET stores/:storeId/listings',
  'POST stores/:storeId/listings',
  'GET stores/:storeId/listings/:listingId',
  'PUT stores/:storeId/listings/:listingId',
  'GET stores/:storeId/listings/:listingId/media',
  'PUT stores/:storeId/listings/:listingId/media',
  'GET stores/:storeId/listings/:listingId/product-images',
  'POST stores/:storeId/listings/:listingId/media-uploads',
  'PUT stores/:storeId/listings/:listingId/media-uploads/:uploadId/content',
  'GET stores/:storeId/listings/:listingId/media-uploads/:uploadId',
  'GET stores/:storeId/listings/:listingId/media-uploads/:uploadId/preview',
  'GET stores/:storeId/listings/:listingId/publications',
  'POST stores/:storeId/listings/:listingId/publications',
  'POST stores/:storeId/listings/:listingId/archive',
  'GET stores/:storeId/listings/:listingId/publications/:publicationRequestId',
]);
const ecommerceAssignmentPath = 'ecommerce/businesses/:businessId/products/:productId/category-assignment';

const ecommerceReferenceOperations = new Set([
  'GET settings',
  'PUT settings/scenario',
  'GET storefront',
  'GET storefront/media/:id/:digest',
]);

const nodiaCvOperations = new Set([
  'GET profiles',
  'GET profiles/:id',
  'POST profiles',
  'PUT profiles/:id',
  'GET profiles/:id/linkedin-content',
  'PUT profiles/:id/linkedin-content',
  'GET linkedin-generation-prompts',
  'POST profiles/:id/linkedin-generations',
  'GET profiles/:id/linkedin-generations/current',
  'GET profiles/:id/linkedin-generations/requests/:key',
  'GET profiles/:id/linkedin-generations/:generationId',
  'POST profiles/:id/linkedin-translations',
  'GET profiles/:id/linkedin-translations/current',
  'GET profiles/:id/linkedin-translations/requests/:key',
  'DELETE profiles/:id',
  'GET ai-selection/catalog',
  'GET ai-selection/eligibility',
  'POST generations',
  'GET generations/:id',
  'GET generations/requests/:key',
  'POST drafts/from-profile',
  'PUT drafts/:id',
  'POST drafts/:id/ai-edits',
  'POST drafts/:id/pdf',
  'POST drafts/:id/application-documents/pdf',
  'GET drafts/:id/pdf/:artifactId',
  'GET versions',
  'GET versions/next-number',
  'POST versions',
  'GET versions/:id',
  'PATCH versions/:id',
  'POST versions/:id/draft-copy',
  'DELETE versions/:id',
  'GET versions/:id/pdf',
  'GET versions/:id/preview',
  'GET versions/:id/content',
  'PATCH versions/:id/content',
  'POST versions/:id/replace',
  'POST versions/:id/duplicate',
  'POST versions/:id/sync',
  'PATCH versions/:id/publication',
]);

const ownWebPushOperations = new Set([
  'GET config',
  'GET installations/:installationId',
  'PUT installations/:installationId',
  'DELETE installations/:installationId',
]);

const invoiceOcrDraftOperations = new Set([
  'GET ',
  'POST ',
  'GET :id',
  'GET :id/file',
  'PATCH :id',
  'DELETE :id',
  'POST :id/confirm',
]);

const moduleByControllerPath: Readonly<Record<string, string>> = {
  user: USERS,
  users: USERS,
  role: ROLES,
  roles: ROLES,
  action: ACTIONS,
  actions: ACTIONS,
  module: MODULES,
  modules: MODULES,
  'module-group': MODULES,
  'module-groups': MODULES,
  'ai-provider': AI,
  'ai-providers': AI,
  'ai-api-key': AI,
  'ai-api-keys': AI,
  'ai-provider-event': AI,
  'ai-provider-events': AI,
  business: BUSINESS,
  businesses: BUSINESS,
  'businesses/:businessId': BUSINESS,
  'businesses/:businessId/lists': BUSINESS,
  'business-cash-categories': BUSINESS,
  'business-cash-movements': BUSINESS,
  'business-action': BUSINESS,
  'business-actions': BUSINESS,
  provider: BUSINESS,
  providers: BUSINESS,
  'providers/:providerId/contacts': BUSINESS,
  invoice: BUSINESS,
  invoices: BUSINESS,
  product: BUSINESS,
  products: BUSINESS,
  'product-log': BUSINESS,
  'product-logs': BUSINESS,
};

const auxiliaryCatalogReaders: Readonly<Record<string, readonly string[]>> = {
  role: [ROLES, USERS],
  roles: [ROLES, USERS],
  action: [ACTIONS, ROLES],
  actions: [ACTIONS, ROLES],
  module: [MODULES, USERS],
  modules: [MODULES, USERS],
};

const normalize = (path: string) => path.replace(/^\/+|\/+$/g, '');

function policyForPath(
  controllerPath: string,
  handlerPaths: readonly string[],
  method: string,
): HttpModulePolicy | undefined {
  const path = normalize(controllerPath);
  if (path === 'auth') return { routes: [], match: 'all' };
  if (path === 'notifications/web-push') {
    return handlerPaths.length === 1 &&
      ownWebPushOperations.has(`${method} ${normalize(handlerPaths[0])}`)
      ? { routes: [], match: 'all' }
      : undefined;
  }
  if (path === 'businesses/:businessId/notification-preferences') {
    return handlerPaths.length === 1 &&
      normalize(handlerPaths[0]) === 'provider-visits' &&
      (method === 'GET' || method === 'PUT')
      ? { routes: [BUSINESS], match: 'all' }
      : undefined;
  }
  if (path === NODIA_CV_CONTROLLER) {
    return handlerPaths.length === 1 &&
      nodiaCvOperations.has(`${method} ${normalize(handlerPaths[0])}`)
      ? { routes: [NODIA_CV_ROUTE], match: 'all' }
      : undefined;
  }
  if (path === 'teacher' || path.startsWith('teacher/')) {
    return { routes: ['/nodia-teacher'], match: 'all' };
  }
  if (
    path === 'authorization' &&
    method === 'GET' &&
    handlerPaths.length > 0 &&
    handlerPaths.every((value) => normalize(value) === 'context')
  ) {
    return { routes: [], match: 'all' };
  }
  if (path === 'nodia-ai' || path.startsWith('nodia-ai/')) {
    return { routes: ['/nodia-ai'], match: 'all' };
  }
  if (path.startsWith('finance/')) {
    return { routes: ['/finances-personal'], match: 'all' };
  }
  if (path.startsWith('rental/')) {
    return { routes: ['/reservations'], match: 'all' };
  }
  if (path === 'businesses/:businessId/cash-mutation-requests') {
    return method === 'GET' && handlerPaths.length === 1 && normalize(handlerPaths[0]) === ':key'
      ? { routes: [BUSINESS], match: 'all' }
      : undefined;
  }
  if (path === 'businesses/:businessId/ocr-drafts') {
    return handlerPaths.length === 1 &&
      invoiceOcrDraftOperations.has(`${method} ${normalize(handlerPaths[0])}`)
      ? { routes: [BUSINESS], match: 'all' }
      : undefined;
  }
  if (path === 'businesses/:businessId/ocr-products') {
    return method === 'POST' && handlerPaths.length === 1 && normalize(handlerPaths[0]) === ''
      ? { routes: [BUSINESS], match: 'all' }
      : undefined;
  }
  if (path === 'ecommerce') {
    return handlerPaths.length === 1 &&
      ecommerceOperations.has(`${method} ${normalize(handlerPaths[0])}`)
      ? { routes: [BUSINESS], match: 'all' }
      : undefined;
  }
  if (path === 'ecommerce/reference') {
    return handlerPaths.length === 1 &&
      ecommerceReferenceOperations.has(`${method} ${normalize(handlerPaths[0])}`)
      ? { routes: [ecommerceReferenceSettingsRoute], match: 'all' }
      : undefined;
  }
  if (path === ecommerceAssignmentPath) {
    return handlerPaths.length === 1 && normalize(handlerPaths[0]) === '' &&
      (method === 'GET' || method === 'PUT')
      ? { routes: [BUSINESS], match: 'all' }
      : undefined;
  }
  if (path === 'businesses/:businessId/products') {
    return handlerPaths.length === 1 &&
      productDetailOperations.has(`${method} ${normalize(handlerPaths[0])}`)
      ? { routes: [BUSINESS], match: 'all' }
      : undefined;
  }
  if (
    (path === 'ai-provider' || path === 'ai-providers') &&
    method === 'GET' &&
    handlerPaths.length === 1 &&
    normalize(handlerPaths[0]) === 'topbar-status'
  ) {
    return { routes: [AI, BUSINESS], match: 'any' };
  }
  // These exact list handlers supply selectors in the corresponding editor.
  // A shared list never grants access to detail handlers or to catalog writes.
  if (
    method === 'GET' &&
    handlerPaths.length > 0 &&
    handlerPaths.every((value) => normalize(value) === '')
  ) {
    const readers = Object.hasOwn(auxiliaryCatalogReaders, path)
      ? auxiliaryCatalogReaders[path]
      : undefined;
    if (readers) return { routes: readers, match: 'any' };
  }
  const route = Object.hasOwn(moduleByControllerPath, path)
    ? moduleByControllerPath[path]
    : undefined;
  return route ? { routes: [route], match: 'all' } : undefined;
}

/** Resolve Nest route metadata, never an untrusted request URL or path prefix. */
export function resolveHttpModulePolicy(
  controllerPaths: readonly string[],
  handlerPaths: readonly string[],
  method: string,
): HttpModulePolicy | undefined {
  if (controllerPaths.length === 0) return undefined;
  const policies = controllerPaths.map((path) =>
    policyForPath(path, handlerPaths, method),
  );
  const first = policies[0];
  if (
    !first ||
    policies.some(
      (policy) =>
        !policy ||
        policy.match !== first.match ||
        policy.routes.join('\0') !== first.routes.join('\0'),
    )
  )
    return undefined;
  return first;
}
