import { globSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { resolveHttpModulePolicy } from './http-module-policy.js';

describe('HTTP module policy', () => {
  it('keeps personal installation management and business preferences under separate authority', () => {
    const installation = ['notifications/web-push'];
    for (const method of ['GET', 'PUT', 'DELETE']) {
      expect(
        resolveHttpModulePolicy(installation, ['installations/:installationId'], method),
      ).toEqual({ routes: [], match: 'all' });
    }
    expect(resolveHttpModulePolicy(installation, ['config'], 'GET')).toEqual({
      routes: [],
      match: 'all',
    });
    expect(resolveHttpModulePolicy(installation, ['config'], 'PUT')).toBeUndefined();
    expect(resolveHttpModulePolicy(installation, ['installations'], 'GET')).toBeUndefined();

    const preferences = ['businesses/:businessId/notification-preferences'];
    for (const method of ['GET', 'PUT']) {
      expect(resolveHttpModulePolicy(preferences, ['provider-visits'], method)).toEqual({
        routes: ['/business'],
        match: 'all',
      });
    }
    expect(resolveHttpModulePolicy(preferences, ['provider-visits'], 'DELETE')).toBeUndefined();
    expect(resolveHttpModulePolicy(preferences, ['other-type'], 'GET')).toBeUndefined();
  });

  it('requires the Business module for each registered Ecommerce operation', () => {
    const controller = 'ecommerce';
    const assignment = 'ecommerce/businesses/:businessId/products/:productId/category-assignment';
    const operations = [
      [controller, 'GET', 'stores'],
      [controller, 'POST', 'stores'],
      [controller, 'GET', 'stores/creation-receipts/:requestKey'],
      [controller, 'GET', 'stores/:storeId/receipts/:requestKey'],
      [controller, 'GET', 'stores/:storeId'],
      [controller, 'PATCH', 'stores/:storeId'],
      [controller, 'POST', 'stores/:storeId/transitions'],
      [controller, 'PUT', 'stores/:storeId/reference-activation'],
      [controller, 'GET', 'stores/:storeId/inventory'],
      [controller, 'GET', 'stores/:storeId/orders'],
      [controller, 'GET', 'stores/:storeId/orders/:orderId'],
      [controller, 'POST', 'stores/:storeId/orders/:orderId/fulfillment/start'],
      [controller, 'POST', 'stores/:storeId/orders/:orderId/fulfillment/dispatch'],
      [controller, 'POST', 'stores/:storeId/orders/:orderId/fulfillment/deliver'],
      [controller, 'POST', 'stores/:storeId/orders/:orderId/fulfillment/ready-for-pickup'],
      [controller, 'POST', 'stores/:storeId/orders/:orderId/fulfillment/collect'],
      [controller, 'POST', 'stores/:storeId/orders/:orderId/cancellation'],
      [controller, 'POST', 'stores/:storeId/orders/:orderId/returns'],
      [controller, 'POST', 'stores/:storeId/orders/:orderId/returns/:returnId/receive'],
      [controller, 'POST', 'stores/:storeId/orders/:orderId/returns/:returnId/resolve'],
      [controller, 'POST', 'stores/:storeId/orders/:orderId/refunds/quotes'],
      [controller, 'POST', 'stores/:storeId/orders/:orderId/refunds'],
      [controller, 'POST', 'stores/:storeId/refunds/:refundId/reconcile'],
      [controller, 'GET', 'stores/:storeId/orders/:orderId/notifications'],
      [controller, 'POST', 'stores/:storeId/orders/:orderId/notifications/:notificationId/resend'],
      [controller, 'GET', 'stores/:storeId/orders/:orderId/fiscal-documents'],
      [controller, 'POST', 'stores/:storeId/orders/:orderId/fiscal-documents'],
      [controller, 'GET', 'stores/:storeId/privacy-requests'],
      [controller, 'POST', 'stores/:storeId/privacy-requests'],
      [controller, 'GET', 'stores/:storeId/privacy-requests/:requestId'],
      [controller, 'POST', 'stores/:storeId/privacy-requests/:requestId/transitions'],
      [controller, 'GET', 'stores/:storeId/settlement-accounts'],
      [controller, 'POST', 'stores/:storeId/settlement-imports'],
      [controller, 'GET', 'stores/:storeId/settlement-imports'],
      [controller, 'GET', 'stores/:storeId/settlement-imports/:importId'],
      [controller, 'GET', 'stores/:storeId/reconciliation/cases'],
      [controller, 'POST', 'stores/:storeId/reconciliation/cases/:caseId/resolve'],
      [controller, 'GET', 'stores/:storeId/reports/financial-summary'],
      [controller, 'GET', 'stores/:storeId/reports/financial-export'],
      [controller, 'GET', 'stores/:storeId/delivery-config'],
      [controller, 'GET', 'stores/:storeId/delivery-config/locations'],
      [controller, 'PUT', 'stores/:storeId/delivery-config'],
      [controller, 'POST', 'stores/:storeId/delivery-config/publications'],
      [controller, 'GET', 'stores/:storeId/tax-config'],
      [controller, 'PUT', 'stores/:storeId/tax-config'],
      [controller, 'POST', 'stores/:storeId/tax-config/publications'],
      [controller, 'GET', 'stores/:storeId/staff'],
      [controller, 'PUT', 'stores/:storeId/staff/:userId'],
      [controller, 'GET', 'stores/:storeId/sku-candidates'],
      [controller, 'GET', 'stores/:storeId/listings'],
      [controller, 'POST', 'stores/:storeId/listings'],
      [controller, 'GET', 'stores/:storeId/listings/:listingId'],
      [controller, 'PUT', 'stores/:storeId/listings/:listingId'],
      [controller, 'GET', 'stores/:storeId/listings/:listingId/media'],
      [controller, 'PUT', 'stores/:storeId/listings/:listingId/media'],
      [controller, 'GET', 'stores/:storeId/listings/:listingId/product-images'],
      [controller, 'POST', 'stores/:storeId/listings/:listingId/media-uploads'],
      [controller, 'PUT', 'stores/:storeId/listings/:listingId/media-uploads/:uploadId/content'],
      [controller, 'GET', 'stores/:storeId/listings/:listingId/media-uploads/:uploadId'],
      [controller, 'GET', 'stores/:storeId/listings/:listingId/media-uploads/:uploadId/preview'],
      [controller, 'GET', 'stores/:storeId/listings/:listingId/publications'],
      [controller, 'POST', 'stores/:storeId/listings/:listingId/publications'],
      [controller, 'POST', 'stores/:storeId/listings/:listingId/archive'],
      [controller, 'GET', 'stores/:storeId/listings/:listingId/publications/:publicationRequestId'],
      [controller, 'GET', 'stores/:storeId/domains'],
      [controller, 'POST', 'stores/:storeId/domains'],
      [controller, 'POST', 'stores/:storeId/domains/:domainId/verify'],
      [controller, 'POST', 'stores/:storeId/domains/:domainId/canonical'],
      [controller, 'POST', 'stores/:storeId/domains/:domainId/revoke'],
      [controller, 'POST', 'stores/:storeId/domains/:domainId/renew'],
      [controller, 'GET', 'stores/:storeId/content'],
      [controller, 'PUT', 'stores/:storeId/content/draft'],
      [controller, 'GET', 'stores/:storeId/categories'],
      [controller, 'GET', 'stores/:storeId/collections'],
      [controller, 'GET', 'stores/:storeId/collections/:collectionId'],
      [controller, 'GET', 'stores/:storeId/collections/:collectionId/preview'],
      [controller, 'POST', 'stores/:storeId/collections'],
      [controller, 'PUT', 'stores/:storeId/collections/:collectionId'],
      [controller, 'POST', 'stores/:storeId/collections/:collectionId/publications'],
      [controller, 'GET', 'stores/:storeId/attributes'],
      [controller, 'PUT', 'stores/:storeId/attributes'],
      [controller, 'POST', 'stores/:storeId/attributes/publications'],
      [controller, 'GET', 'stores/:storeId/listings/:listingId/attributes'],
      [controller, 'PUT', 'stores/:storeId/listings/:listingId/attributes'],
      [controller, 'POST', 'stores/:storeId/categories'],
      [controller, 'GET', 'stores/:storeId/categories/:categoryId'],
      [controller, 'PATCH', 'stores/:storeId/categories/:categoryId'],
      [controller, 'PATCH', 'stores/:storeId/categories/:categoryId/status'],
      [assignment, 'GET', ''],
      [assignment, 'PUT', ''],
    ];
    for (const [path, method, handler] of operations) {
      expect(resolveHttpModulePolicy([path], [handler], method)).toEqual({
        routes: ['/business'],
        match: 'all',
      });
    }
    expect(resolveHttpModulePolicy([controller], ['stores/:storeId'], 'DELETE')).toBeUndefined();
    expect(resolveHttpModulePolicy([controller], ['stores/:storeId/content/draft'], 'POST')).toBeUndefined();
    expect(resolveHttpModulePolicy([controller], ['stores/:storeId/collections/:collectionId/preview'], 'PUT')).toBeUndefined();
    expect(resolveHttpModulePolicy([assignment], [''], 'POST')).toBeUndefined();
    expect(resolveHttpModulePolicy([assignment], ['other'], 'GET')).toBeUndefined();
  });

  it('uses the Ecommerce Settings destination only for the registered reference operations', () => {
    const controller = ['ecommerce/reference'];
    for (const [method, handler] of [
      ['GET', 'settings'],
      ['PUT', 'settings/scenario'],
      ['GET', 'storefront'],
      ['GET', 'storefront/media/:id/:digest'],
    ]) {
      expect(resolveHttpModulePolicy(controller, [handler], method)).toEqual({
        routes: ['/ecommerce-settings'],
        match: 'all',
      });
    }
    expect(resolveHttpModulePolicy(controller, ['settings/scenario'], 'GET')).toBeUndefined();
    expect(resolveHttpModulePolicy(controller, ['storefront'], 'POST')).toBeUndefined();
    expect(resolveHttpModulePolicy(controller, ['storefront/media/:id'], 'GET')).toBeUndefined();
    expect(resolveHttpModulePolicy(controller, ['settings', 'storefront'], 'GET')).toBeUndefined();
  });

  it('requires the CV module for exact profile, generation, PDF and version operations', () => {
    const controller = ['nodia-cv'];
    for (const [method, path] of [
      ['GET', 'profiles'],
      ['GET', 'profiles/:id'],
      ['POST', 'profiles'],
      ['PUT', 'profiles/:id'],
      ['GET', 'profiles/:id/linkedin-content'],
      ['PUT', 'profiles/:id/linkedin-content'],
      ['GET', 'linkedin-generation-prompts'],
      ['POST', 'profiles/:id/linkedin-generations'],
      ['GET', 'profiles/:id/linkedin-generations/current'],
      ['GET', 'profiles/:id/linkedin-generations/requests/:key'],
      ['GET', 'profiles/:id/linkedin-generations/:generationId'],
      ['POST', 'profiles/:id/linkedin-translations'],
      ['GET', 'profiles/:id/linkedin-translations/current'],
      ['GET', 'profiles/:id/linkedin-translations/requests/:key'],
      ['DELETE', 'profiles/:id'],
      ['GET', 'ai-selection/catalog'],
      ['GET', 'ai-selection/eligibility'],
      ['POST', 'generations'],
      ['GET', 'generations/:id'],
      ['GET', 'generations/requests/:key'],
      ['PUT', 'drafts/:id'],
      ['POST', 'drafts/:id/ai-edits'],
      ['POST', 'drafts/:id/pdf'],
      ['POST', 'drafts/:id/application-documents/pdf'],
      ['GET', 'drafts/:id/pdf/:artifactId'],
      ['GET', 'versions'],
      ['GET', 'versions/next-number'],
      ['POST', 'versions'],
      ['GET', 'versions/:id'],
      ['PATCH', 'versions/:id'],
      ['DELETE', 'versions/:id'],
      ['POST', 'versions/:id/draft-copy'],
      ['POST', 'drafts/from-profile'],
      ['GET', 'versions/:id/pdf'],
      ['GET', 'versions/:id/preview'],
      ['GET', 'versions/:id/content'],
      ['PATCH', 'versions/:id/content'],
      ['POST', 'versions/:id/replace'],
      ['POST', 'versions/:id/duplicate'],
      ['POST', 'versions/:id/sync'],
      ['PATCH', 'versions/:id/publication'],
    ]) {
      expect(resolveHttpModulePolicy(controller, [path], method)).toEqual({
        routes: ['/nodia-cv'],
        match: 'all',
      });
    }
    expect(resolveHttpModulePolicy(controller, ['profiles/:id'], 'POST')).toBeUndefined();
    expect(resolveHttpModulePolicy(controller, ['profiles/:id/linkedin-content'], 'PATCH')).toBeUndefined();
    expect(resolveHttpModulePolicy(controller, ['generations/:id'], 'POST')).toBeUndefined();
    expect(resolveHttpModulePolicy(controller, ['versions/:id/pdf'], 'DELETE')).toBeUndefined();
    expect(resolveHttpModulePolicy(controller, ['profiles', 'generations'], 'GET')).toBeUndefined();
    expect(resolveHttpModulePolicy(['nodia-cv/profiles'], [''], 'GET')).toBeUndefined();
    expect(resolveHttpModulePolicy(['nodia-cv/public'], [':slug'], 'PATCH')).toBeUndefined();
  });

  it.each([
    [['user', 'users'], '/users'],
    [['role', 'roles'], '/roles'],
    [['action', 'actions'], '/actions'],
    [['module-group', 'module-groups'], '/modules'],
    [['ai-provider', 'ai-providers'], '/ai-providers'],
    [['ai-api-key', 'ai-api-keys'], '/ai-providers'],
    [['ai-provider-event', 'ai-provider-events'], '/ai-providers'],
    [['invoice', 'invoices'], '/business'],
    [['businesses/:businessId/lists'], '/business'],
    [['business-cash-categories'], '/business'],
    [['business-cash-movements'], '/business'],
    [['providers/:providerId/contacts'], '/business'],
    [['finance/movements'], '/finances-personal'],
    [['rental/properties/:propertyId/reservations'], '/reservations'],
    [['nodia-ai/conversations'], '/nodia-ai'],
  ] as const)('requires the product module for %j', (paths, route) => {
    expect(resolveHttpModulePolicy(paths, [''], 'POST')).toEqual({
      routes: [route],
      match: 'all',
    });
  });

  it('keeps invoice OCR under Business rather than AI administration', () => {
    for (const handler of [
      'verify-ia-providers',
      'verify-ia-provider',
      'analyze',
    ]) {
      expect(
        resolveHttpModulePolicy(['invoice', 'invoices'], [handler], 'POST'),
      ).toEqual({ routes: ['/business'], match: 'all' });
    }
    expect(
      resolveHttpModulePolicy(['invoice', 'invoices'], ['selectable-models'], 'GET'),
    ).toEqual({ routes: ['/business'], match: 'all' });
  });

  it('requires the canonical Business module for cash receipt reads only', () => {
    const controller = ['businesses/:businessId/cash-mutation-requests'];
    expect(resolveHttpModulePolicy(controller, [':key'], 'GET')).toEqual({
      routes: ['/business'],
      match: 'all',
    });
    expect(resolveHttpModulePolicy(controller, [':key'], 'PUT')).toBeUndefined();
    expect(resolveHttpModulePolicy(controller, [''], 'GET')).toBeUndefined();
  });

  it('grants OCR draft routes only through the canonical Business module', () => {
    const controller = ['businesses/:businessId/ocr-drafts'];
    for (const [method, path] of [
      ['GET', ''], ['POST', ''], ['GET', ':id'], ['GET', ':id/file'],
      ['PATCH', ':id'], ['DELETE', ':id'], ['POST', ':id/confirm'],
    ]) {
      expect(resolveHttpModulePolicy(controller, [path], method)).toEqual({
        routes: ['/business'], match: 'all',
      });
    }
    expect(resolveHttpModulePolicy(controller, [':id/file'], 'PUT')).toBeUndefined();
  });

  it('uses the Business module for the monthly cash summary', () => {
    expect(
      resolveHttpModulePolicy(
        ['business-cash-movements'],
        ['monthly-summary'],
        'GET',
      ),
    ).toEqual({ routes: ['/business'], match: 'all' });
  });

  it('authorizes only the OCR product save through the Business module', () => {
    const controller = ['businesses/:businessId/ocr-products'];
    expect(resolveHttpModulePolicy(controller, [''], 'POST')).toEqual({
      routes: ['/business'], match: 'all',
    });
    expect(resolveHttpModulePolicy(controller, [''], 'GET')).toBeUndefined();
    expect(resolveHttpModulePolicy(controller, [':id'], 'POST')).toBeUndefined();
  });

  it('assigns only the exact product detail, gallery and recovery handlers to Business', () => {
    const controller = ['businesses/:businessId/products'];
    for (const [method, handler] of [
      ['GET', ':productId/detail'],
      ['PUT', ':productId/detail'],
      ['GET', ':productId/detail/changes/:intentId'],
      ['POST', ':productId/detail/image-uploads'],
      ['GET', ':productId/detail/image-uploads/:id'],
      ['PUT', ':productId/detail/image-uploads/:id/content'],
    ]) {
      expect(resolveHttpModulePolicy(controller, [handler], method)).toEqual({
        routes: ['/business'],
        match: 'all',
      });
    }
    for (const [method, handler] of [
      ['DELETE', ':productId/detail'],
      ['PUT', ':productId/detail/changes/:intentId'],
      ['GET', ':productId'],
      ['GET', ':productId/detail/images'],
      ['GET', ':productId/detail/image-uploads/:id/content'],
      ['POST', ':productId/detail/image-uploads/:id/complete'],
    ]) {
      expect(resolveHttpModulePolicy(controller, [handler], method)).toBeUndefined();
    }
  });

  it('shares the exact Topbar status GET without opening AI administration', () => {
    const aliases = ['ai-provider', 'ai-providers'];
    expect(resolveHttpModulePolicy(aliases, ['topbar-status'], 'GET')).toEqual({
      routes: ['/ai-providers', '/business'],
      match: 'any',
    });
    for (const [handlers, method] of [
      [['topbar-status'], 'POST'],
      [['topbar-status/:id'], 'GET'],
      [['topbar-status', 'health'], 'GET'],
      [['health', 'health-check', 'verify-all'], 'GET'],
      [['models', 'selectable-models'], 'GET'],
      [[':id/session'], 'GET'],
      [[':id/session/login'], 'POST'],
      [['gemini-agentic-login/start'], 'POST'],
      [['gemini-agentic-login/logout'], 'POST'],
      [[':id'], 'PUT'],
    ] as const) {
      expect(resolveHttpModulePolicy(aliases, handlers, method)).toEqual({
        routes: ['/ai-providers'],
        match: 'all',
      });
    }
  });

  it.each([
    ['roles', ['/roles', '/users']],
    ['actions', ['/actions', '/roles']],
    ['modules', ['/modules', '/users']],
  ] as const)(
    'shares only the %s collection with its real editor consumers',
    (path, readers) => {
      expect(resolveHttpModulePolicy([path], [''], 'GET')).toEqual({
        routes: readers,
        match: 'any',
      });
      expect(resolveHttpModulePolicy([path], [':id'], 'GET')).toEqual({
        routes: [readers[0]],
        match: 'all',
      });
      expect(resolveHttpModulePolicy([path], [''], 'POST')).toEqual({
        routes: [readers[0]],
        match: 'all',
      });
    },
  );

  it('classifies session endpoints explicitly and denies unknown route families', () => {
    expect(resolveHttpModulePolicy(['auth'], ['me'], 'GET')).toEqual({
      routes: [],
      match: 'all',
    });
    expect(
      resolveHttpModulePolicy(['authorization'], ['context'], 'GET'),
    ).toEqual({ routes: [], match: 'all' });
    expect(
      resolveHttpModulePolicy(['authorization'], ['new-operation'], 'GET'),
    ).toBeUndefined();
    expect(
      resolveHttpModulePolicy(['invoices-unprotected'], [''], 'GET'),
    ).toBeUndefined();
    expect(
      resolveHttpModulePolicy(['new-resource'], [''], 'GET'),
    ).toBeUndefined();
    expect(
      resolveHttpModulePolicy(['constructor'], [''], 'GET'),
    ).toBeUndefined();
    expect(resolveHttpModulePolicy(['toString'], [''], 'POST')).toBeUndefined();
    expect(
      resolveHttpModulePolicy(['users', 'roles'], [''], 'POST'),
    ).toBeUndefined();
  });

  it.each([
    ['news', '', 'GET'],
    ['news', 'refresh', 'POST'],
    ['news/personal', 'connections', 'GET'],
    ['news/personal', 'articles', 'GET'],
    ['news/personal', 'connections/:provider', 'POST'],
    ['news/personal', 'connections/:provider/test', 'POST'],
    ['news/personal', 'connections/:provider/refresh', 'POST'],
    ['news/personal', 'connections/:provider', 'DELETE'],
  ])('denies retired News operation %s/%s (%s)', (controller, handler, method) => {
    expect(resolveHttpModulePolicy([controller], [handler], method)).toBeUndefined();
  });

  it('classifies every current nonpublic HTTP handler, including aliases', () => {
    const sourceRoot = fileURLToPath(new URL('../', import.meta.url));
    const routeDecorators = new Map([
      ['Get', 'GET'],
      ['Post', 'POST'],
      ['Put', 'PUT'],
      ['Patch', 'PATCH'],
      ['Delete', 'DELETE'],
      ['Head', 'HEAD'],
      ['Options', 'OPTIONS'],
      ['All', 'ALL'],
    ]);
    const decorators = (node: ts.Node) =>
      ts.canHaveDecorators(node) ? (ts.getDecorators(node) ?? []) : [];
    const calls = (node: ts.Node) =>
      decorators(node)
        .map((item) => item.expression)
        .filter(ts.isCallExpression);
    const name = (call: ts.CallExpression) =>
      ts.isIdentifier(call.expression) ? call.expression.text : '';
    const literalPaths = (argument: ts.Expression | undefined): string[] => {
      if (!argument) return [''];
      if (ts.isStringLiteral(argument)) return [argument.text];
      if (ts.isArrayLiteralExpression(argument)) {
        return argument.elements.map((item) => {
          if (!ts.isStringLiteral(item))
            throw new Error(
              'Nonliteral controller alias requires explicit coverage',
            );
          return item.text;
        });
      }
      throw new Error(
        'Controller/handler paths require explicit coverage for nonliteral metadata',
      );
    };
    let checked = 0;
    for (const relativePath of globSync('**/*.controller.ts', {
      cwd: sourceRoot,
    })) {
      const source = ts.createSourceFile(
        relativePath,
        readFileSync(join(sourceRoot, relativePath), 'utf8'),
        ts.ScriptTarget.Latest,
        true,
      );
      for (const statement of source.statements) {
        if (!ts.isClassDeclaration(statement)) continue;
        const controller = calls(statement).find(
          (call) => name(call) === 'Controller',
        );
        if (!controller) continue;
        const controllerPaths = literalPaths(controller.arguments[0]);
        for (const member of statement.members) {
          const metadata = calls(member);
          if (metadata.some((call) => name(call) === 'Public')) continue;
          for (const handler of metadata) {
            const method = routeDecorators.get(name(handler));
            if (!method) continue;
            expect(
              resolveHttpModulePolicy(
                controllerPaths,
                literalPaths(handler.arguments[0]),
                method,
              ),
              `${relativePath}:${member.name?.getText(source)}`,
            ).toBeDefined();
            checked++;
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(0);
  });
});
