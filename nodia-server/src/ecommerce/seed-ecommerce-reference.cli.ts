import 'reflect-metadata';
import source from '../config/data-source.js';
import { envs } from '../config/envs.config.js';
import {
  SeedEcommerceReferenceBusinessError,
  SeedEcommerceReferenceBusinessUseCase,
} from './use-case/seed-ecommerce-reference-business.use-case.js';

const databaseVariables = ['POSTGRES_HOST', 'POSTGRES_PORT', 'POSTGRES_DB', 'POSTGRES_USER', 'POSTGRES_PASSWORD'];

try {
  if (process.argv.length !== 2 || databaseVariables.some(key => !process.env[key]?.trim())) {
    console.error(JSON.stringify({ status: 'failed', code: 'ecommerce:reference_seed_configuration_required' }));
    process.exitCode = 1;
  } else {
    await source.initialize();
    const result = await new SeedEcommerceReferenceBusinessUseCase(source).execute(envs.BOOTSTRAP_SUPER_ADMIN_EMAIL);
    console.log(JSON.stringify({ status: result.created ? 'created' : 'verified', ...result }));
  }
} catch (error) {
  const code = error instanceof SeedEcommerceReferenceBusinessError
    ? error.code
    : 'ecommerce:reference_seed_failed';
  console.error(JSON.stringify({ status: 'failed', code }));
  process.exitCode = 1;
} finally {
  if (source.isInitialized) await source.destroy();
}
