import { Injectable } from '@nestjs/common';
import { isEmail } from 'class-validator';
import { DataSource } from 'typeorm';
import { lockAuthority } from '../../authorization/authority-transaction.js';

type ReferenceBusinessSeedErrorCode =
  | 'ecommerce:reference_owner_configuration_invalid'
  | 'ecommerce:reference_owner_unavailable'
  | 'ecommerce:reference_business_owner_mismatch';

export class SeedEcommerceReferenceBusinessError extends Error {
  constructor(readonly code: ReferenceBusinessSeedErrorCode) {
    super(code);
  }
}

@Injectable()
export class SeedEcommerceReferenceBusinessUseCase {
  constructor(private readonly source: DataSource) {}

  async execute(configuredEmail: string): Promise<{ businessId: string; ownerId: string; created: boolean }> {
    const email = configuredEmail.trim().toLowerCase();
    if (!isEmail(email)) {
      throw new SeedEcommerceReferenceBusinessError('ecommerce:reference_owner_configuration_invalid');
    }

    return this.source.transaction('READ COMMITTED', async manager => {
      await lockAuthority(manager);
      // Serialize seed invocations while the singleton row is still absent.
      await manager.query('SELECT pg_advisory_xact_lock(1794380000000)');

      const owners: Array<{ id: string; eligible: boolean }> = await manager.query(`
        SELECT account.id::text AS id, account.is_active AND EXISTS (
          SELECT 1 FROM user_roles assignment JOIN roles role ON role.id = assignment.role_id
          WHERE assignment.user_id = account.id AND assignment.is_active AND role.is_active AND role.key = 'super_admin'
        ) AS eligible
        FROM users account WHERE lower(btrim(account.email)) = $1
        LIMIT 2
      `, [email]);
      const [owner] = owners;
      if (owners.length !== 1 || !owner.eligible) {
        throw new SeedEcommerceReferenceBusinessError('ecommerce:reference_owner_unavailable');
      }

      const [reference]: Array<{ businessId: string; ownerId: string; businessOwnerId: string }> = await manager.query(`
        SELECT reference.business_id AS "businessId", reference.owner_id::text AS "ownerId",
          business.owner_id::text AS "businessOwnerId"
        FROM ecommerce_reference_businesses reference
        JOIN businesses business ON business.id = reference.business_id
        WHERE reference.id = 1 FOR SHARE OF business
      `);
      if (reference) {
        if (reference.ownerId !== owner.id || reference.businessOwnerId !== owner.id) {
          throw new SeedEcommerceReferenceBusinessError('ecommerce:reference_business_owner_mismatch');
        }
        return { businessId: reference.businessId, ownerId: owner.id, created: false };
      }

      const [{ id: businessId }]: Array<{ id: string }> = await manager.query(
        'INSERT INTO businesses (name, owner_id) VALUES ($1, $2) RETURNING id',
        ['Comercio de referencia Ecommerce', owner.id],
      );
      await manager.query(
        'INSERT INTO ecommerce_reference_businesses (business_id, owner_id) VALUES ($1, $2)',
        [businessId, owner.id],
      );
      return { businessId, ownerId: owner.id, created: true };
    });
  }
}
