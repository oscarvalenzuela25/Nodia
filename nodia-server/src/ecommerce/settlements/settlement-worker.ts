import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AttemptPilot, validConnection } from '../checkout/attempt-pilot.js';
import { applyStatement, WindowTooLarge } from './apply-statement.js';
import { type AccountScope, serializeAccount } from './settlement-effects.js';
import { fileHash, openStatement } from './settlement-source.js';
import { parseStatement, statementFormat, statementHeader } from './statement.js';

interface Job extends AccountScope {
  id: string; version: string; generation: number; format: string; hash: string; sealed: Buffer | null;
}

@Injectable()
export class SettlementWorker {
  constructor(private readonly source: DataSource, private readonly pilot: AttemptPilot) {}

  async purgeExpired() {
    const rows = await this.source.query<{ id: string }[]>(`
      WITH removed AS (DELETE FROM ecommerce_settlement_sources WHERE import_id IN (
        SELECT import_id FROM ecommerce_settlement_sources WHERE expires_at<=statement_timestamp()
        ORDER BY expires_at LIMIT 100 FOR UPDATE SKIP LOCKED) RETURNING import_id)
      SELECT import_id AS id FROM removed`);
    return rows.length;
  }

  private parse(job: Job) {
    if (!job.sealed) return { ok: false, error: 'SOURCE_EXPIRED' } as const;
    const account = this.pilot.connection({ businessId: job.businessId, storeId: job.storeId });
    if (!validConnection(account) || account.provider !== 'fintoc' || account.connectionId !== job.connectionId ||
        account.credentialGeneration !== job.generation) return { ok: false, error: 'ACCOUNT_CHANGED' } as const;
    let file: Buffer;
    try {
      file = openStatement(account, job.id, job.sealed);
    } catch {
      return { ok: false, error: 'INVALID_SOURCE' } as const;
    }
    if (fileHash(file) !== job.hash) return { ok: false, error: 'INVALID_SOURCE' } as const;
    return parseStatement(file, job.format, job.connectionId);
  }

  private async fail(job: Job, error: string) {
    const rows = await this.source.query<{ id: string }[]>(`
      WITH done AS (UPDATE ecommerce_settlement_imports SET status='failed',version=version+1,
        error=$3,lease_until=NULL,finished_at=clock_timestamp()
        WHERE id=$1 AND version=$2 AND status='parsing' AND lease_until>clock_timestamp() RETURNING id)
      SELECT id FROM done`, [job.id, job.version, error]);
    return rows.length ? 'failed' : null;
  }

  async runOne() {
    await this.purgeExpired();
    const [job] = await this.source.query<Job[]>(`
      WITH claimed AS (
        UPDATE ecommerce_settlement_imports SET status='parsing',version=version+1,
          lease_until=clock_timestamp()+interval '2 minutes'
        WHERE id=(SELECT id FROM ecommerce_settlement_imports WHERE status='queued'
          OR (status='parsing' AND lease_until<=statement_timestamp())
          ORDER BY created_at,id LIMIT 1 FOR UPDATE SKIP LOCKED) RETURNING *
      ) SELECT c.id,c.business_id AS "businessId",c.store_id AS "storeId",c.connection_id AS "connectionId",
        c.version::text,c.credential_generation AS generation,c.format_version AS format,c.file_hash AS hash,s.sealed
      FROM claimed c LEFT JOIN ecommerce_settlement_sources s ON s.import_id=c.id AND s.expires_at>clock_timestamp()`);
    if (!job) return null;
    const statement = this.parse(job);
    if (!statement.ok) return this.fail(job, statement.error);
    try {
      return await this.source.transaction(async tx => {
        await serializeAccount(tx, job);
        const locks = await tx.query<{ id: string }[]>(`
          SELECT id FROM ecommerce_settlement_imports WHERE id=$1 AND version=$2 AND status='parsing'
            AND lease_until>clock_timestamp() FOR UPDATE`, [job.id, job.version]);
        if (!locks.length) return null;
        const counts = await applyStatement(tx, job, statement);
        const status = counts.issues ? 'applied_with_issues' : 'applied';
        const currencies = [...new Set(statement.rows.flatMap(row => row.entry ? [row.entry.currency] : []))].sort();
        await tx.query(`UPDATE ecommerce_settlement_imports SET version=version+1,status=$2,
          finished_at=clock_timestamp(),lease_until=NULL,window_from=$3,window_to=$4,counts=$5,
          headers=$6,currencies=$7,detected_version=$8 WHERE id=$1`,
        [job.id, status, statement.windowFrom, statement.windowTo, JSON.stringify(counts),
          statementHeader.split(','), currencies, statementFormat]);
        return status;
      });
    } catch (error) {
      if (error instanceof WindowTooLarge) return this.fail(job, 'WINDOW_TOO_LARGE');
      throw error;
    }
  }
}
