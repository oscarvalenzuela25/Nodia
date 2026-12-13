import 'reflect-metadata';
import { HttpException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { parseArgs } from 'node:util';
import { AuthTokenService } from '../../auth/auth-token.service.js';
import { readAuthConfig } from '../../auth/auth.config.js';
import { AuthService } from '../../auth/auth.service.js';
import { AuthenticateRequestUseCase } from '../../auth/use-case/authenticate-request.use-case.js';
import { actorReference } from '../../authorization/authority-transaction.js';
import { CheckModuleAccessUseCase } from '../../authorization/use-case/check-module-access.use-case.js';
import source from '../../config/data-source.js';
import { EcommerceAuthority } from '../ecommerce-authority.service.js';
import { EcommerceDomainsService } from './ecommerce-domains.service.js';

try {
  const { values } = parseArgs({
    options: {
      'business-id': { type: 'string' },
      'store-id': { type: 'string' },
      'project-id': { type: 'string' },
      'request-key': { type: 'string' },
      hostname: { type: 'string' },
      apply: { type: 'boolean' },
    },
    allowPositionals: false,
  });
  const businessId = values['business-id'];
  const storeId = values['store-id'];
  const projectId = values['project-id'];
  const requestKey = values['request-key'];
  if (!values.apply || !businessId || !storeId || !projectId || !requestKey) {
    throw new Error('explicit scope and apply flag required');
  }

  const { NODIA_ECOMMERCE_ADMIN_ACCESS_TOKEN: token,
    CLOUDFLARE_ACCOUNT_ID: accountId, CLOUDFLARE_API_TOKEN: apiToken } = process.env;
  if (!token || !accountId || !apiToken ||
      ['POSTGRES_HOST', 'POSTGRES_PORT', 'POSTGRES_DB', 'POSTGRES_USER', 'POSTGRES_PASSWORD']
        .some(key => !process.env[key])) {
    throw new Error('operator credentials and database configuration required');
  }

  const authConfig = readAuthConfig(process.env);
  await source.initialize();
  const authenticate = new AuthenticateRequestUseCase(new AuthService(source), new AuthTokenService(new JwtService(), authConfig));
  const actor = actorReference(await authenticate.execute('Bearer ' + token));
  const domains = new EcommerceDomainsService(new EcommerceAuthority(source, new CheckModuleAccessUseCase(source)));
  const result = await domains.bindManagedPagesDomain(
    actor, { businessId, storeId, requestKey, hostname: values.hostname }, { accountId, apiToken, projectId },
  );
  console.log(JSON.stringify({ status: 'bound', ...result }));
} catch (error) {
  const response = error instanceof HttpException ? error.getResponse() : null;
  const code = response && typeof response === 'object' && 'code' in response
    ? response.code
    : 'MANAGED_PAGES_COMMAND_REJECTED';
  console.error(JSON.stringify({ status: 'failed', code }));
  process.exitCode = 1;
} finally {
  if (source.isInitialized) await source.destroy();
}
