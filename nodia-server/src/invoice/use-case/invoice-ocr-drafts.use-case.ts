import { ConflictException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import type { EntityManager } from 'typeorm';
import type { ActorReference } from '../../authorization/authority-transaction.js';
import { CashBusinessScope } from '../../business-cash/cash-business-scope.js';
import {
  normalizeCashUuid,
  normalizeCashVersion,
} from '../../business-cash/policies/cash-category.policy.js';
import { CashWriteRejection } from '../../business-cash/use-case/execute-cash-mutation.use-case.js';
import {
  ocrDraftRowKey,
  parseCreateOcrDraft,
  parseOcrDraftPage,
  parseOcrDraftVersion,
  parseUpdateOcrDraft,
  type InvoiceOcrDraftSnapshot,
} from '../dto/invoice-ocr-draft.dto.js';
import { describeInvoiceUpload, type InvoiceCashUpload } from '../invoice-cash-upload.js';

export interface InvoiceOcrDraftRef {
  id: string;
  version: number;
}

interface DraftScope {
  businessId: string;
  actorId: string;
}

export interface InvoiceOcrDraftMetadata extends InvoiceOcrDraftRef {
  name: string;
  updated_at: Date;
  provider_name: string | null;
  folio: string;
  product_count: number;
  file_name: string;
  mime_type: string;
}

export interface InvoiceOcrDraftDetail extends InvoiceOcrDraftMetadata {
  snapshot: InvoiceOcrDraftSnapshot;
}

const metadata = "id::text, version, name, updated_at, file_name, mime_type, provider_name, folio, product_count";
const owner = 'business_id = $1 AND actor_id = $2';
const notFound = () => new CashWriteRejection(404, 'business:resource_not_found');
const conflict = () => new CashWriteRejection(409, 'business:cash_version_conflict');
const unavailable = () => new ServiceUnavailableException('business:cash_mutation_unavailable');

function contentHash(input: unknown): string {
  return createHash('sha256')
    .update(JSON.stringify(input, (_key, value: unknown) =>
      value && typeof value === 'object' && !Array.isArray(value)
        ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => a < b ? -1 : Number(a > b)))
        : value))
    .digest('hex');
}

function displayFileName(file: Express.Multer.File, extension: string): string {
  const leaf = file.originalname.split(/[/\\]/u).at(-1) ?? '';
  const name = leaf.replace(/[\p{Cc}\p{Cs}]/gu, '').trim();
  return [...name].slice(0, 255).join('') || `factura.${extension}`;
}

@Injectable()
export class InvoiceOcrDraftsUseCase {
  constructor(private readonly scope: CashBusinessScope) {}

  list(businessId: string, rawQuery: unknown, actor: ActorReference) {
    const { page, limit, search } = parseOcrDraftPage(rawQuery);
    return this.run(businessId, actor, async (manager, scope) => {
      const where = `WHERE ${owner} AND (
        $3 = '' OR strpos(lower(name), lower($3)) > 0
        OR strpos(lower(folio), lower($3)) > 0
        OR strpos(lower(provider_name), lower($3)) > 0
      )`;
      const params = [scope.businessId, scope.actorId, search];
      const items = await manager.query<InvoiceOcrDraftMetadata[]>(
        `SELECT ${metadata} FROM invoice_ocr_drafts ${where}
         ORDER BY updated_at DESC, id DESC LIMIT $4 OFFSET $5`,
        [...params, limit, (page - 1) * limit],
      );
      const [count] = await manager.query<{ total: number }[]>(
        `SELECT count(*)::integer AS total FROM invoice_ocr_drafts ${where}`,
        params,
      );
      return { items, total: count.total };
    });
  }

  detail(businessId: string, rawId: string, actor: ActorReference) {
    const id = normalizeCashUuid(rawId);
    return this.run(businessId, actor, async (manager, scope) => {
      const [record] = await manager.query<InvoiceOcrDraftDetail[]>(
        `SELECT ${metadata}, snapshot FROM invoice_ocr_drafts WHERE ${owner} AND id = $3`,
        [scope.businessId, scope.actorId, id],
      );
      if (!record) throw notFound();
      return record;
    });
  }

  file(businessId: string, rawId: string, rawVersion: unknown, actor: ActorReference) {
    return this.original(businessId, {
      id: normalizeCashUuid(rawId),
      version: rawVersion === undefined ? undefined : parseOcrDraftVersion(rawVersion),
    }, actor);
  }

  original(
    businessId: string,
    draft: Omit<InvoiceOcrDraftRef, 'version'> & { version?: number },
    actor: ActorReference,
  ): Promise<InvoiceCashUpload> {
    return this.run(businessId, actor, async (manager, scope) => {
      const [file] = await manager.query<(InvoiceCashUpload & { version: number })[]>(
        `SELECT d.version, d.mime_type, d.extension, d.sha256, f.content AS buffer
         FROM invoice_ocr_drafts d JOIN invoice_ocr_draft_files f ON f.draft_id = d.id
         WHERE d.business_id = $1 AND d.actor_id = $2 AND d.id = $3`,
        [scope.businessId, scope.actorId, draft.id],
      );
      if (!file) throw notFound();
      if (draft.version !== undefined && file.version !== draft.version) throw conflict();
      return file;
    });
  }

  create(businessId: string, rawCommand: unknown, upload: Express.Multer.File, actor: ActorReference) {
    const { requestKey, name, snapshot } = parseCreateOcrDraft(rawCommand);
    const file = describeInvoiceUpload(upload);
    const fileName = displayFileName(upload, file.extension);
    const hash = contentHash(['create', name, snapshot, fileName, file.mime_type, file.sha256]);
    return this.run(businessId, actor, async (manager, scope) => {
      const draft = { id: randomUUID(), version: 1 };
      const prior = await this.reserve(manager, scope, requestKey, hash, draft);
      if (prior) return this.resultAtVersion(manager, scope, prior);
      const [created] = await manager.query<InvoiceOcrDraftMetadata[]>(
        `INSERT INTO invoice_ocr_drafts
           (business_id, actor_id, id, name, snapshot, file_name, mime_type, extension, sha256)
         VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9)
         RETURNING ${metadata}`,
        [scope.businessId, scope.actorId, draft.id, name, JSON.stringify(snapshot), fileName,
          file.mime_type, file.extension, file.sha256],
      );
      await manager.query(
        'INSERT INTO invoice_ocr_draft_files (draft_id, content) VALUES ($1, $2)',
        [draft.id, file.buffer],
      );
      return created;
    });
  }

  update(businessId: string, rawId: string, rawCommand: unknown, actor: ActorReference) {
    const id = normalizeCashUuid(rawId);
    const { requestKey, version, snapshot } = parseUpdateOcrDraft(rawCommand);
    const newVersion = normalizeCashVersion(version + 1);
    const hash = contentHash(['update', id, version, snapshot]);
    return this.run(businessId, actor, async (manager, scope) => {
      const prior = await this.reserve(manager, scope, requestKey, hash, { id, version: newVersion });
      if (prior) return this.resultAtVersion(manager, scope, prior);
      await this.lockVersion(manager, scope.businessId, scope.actorId, { id, version });
      return this.writeSnapshot(manager, scope, { id, version: newVersion }, snapshot);
    });
  }

  remove(
    businessId: string, rawId: string, rawKey: unknown, rawVersion: unknown, actor: ActorReference,
  ) {
    const draft = { id: normalizeCashUuid(rawId), version: parseOcrDraftVersion(rawVersion) };
    const requestKey = normalizeCashUuid(rawKey);
    const hash = contentHash(['remove', draft.id, draft.version]);
    return this.run(businessId, actor, async (manager, scope) => {
      const prior = await this.reserve(manager, scope, requestKey, hash, draft);
      if (prior) return;
      await this.lockVersion(manager, scope.businessId, scope.actorId, draft);
      await this.removeLocked(manager, scope.businessId, scope.actorId, draft.id);
    });
  }

  async lockVersion(
    manager: EntityManager, businessId: string, actorId: string, draft: InvoiceOcrDraftRef,
  ): Promise<string> {
    const [record] = await manager.query<{ version: number; provider_id: string }[]>(
      `SELECT version, snapshot #>> '{provider,id}' AS provider_id
       FROM invoice_ocr_drafts WHERE ${owner} AND id = $3 FOR UPDATE`,
      [businessId, actorId, draft.id],
    );
    if (!record) throw notFound();
    if (record.version !== draft.version) throw conflict();
    return record.provider_id;
  }

  async removeLocked(manager: EntityManager, businessId: string, actorId: string, id: string) {
    await manager.query(
      `DELETE FROM invoice_ocr_drafts WHERE ${owner} AND id = $3`,
      [businessId, actorId, id],
    );
  }

  async consumeRow(
    manager: EntityManager, businessId: string, actorId: string,
    draft: InvoiceOcrDraftRef & { row_key: string }, providerId: string,
  ) {
    const [record] = await manager.query<Pick<InvoiceOcrDraftDetail, 'version' | 'snapshot'>[]>(
      `SELECT version, snapshot FROM invoice_ocr_drafts WHERE ${owner} AND id = $3 FOR UPDATE`,
      [businessId, actorId, draft.id],
    );
    if (!record) throw notFound();
    if (record.version !== draft.version) throw conflict();
    if (record.snapshot.provider.id !== providerId) {
      throw new CashWriteRejection(409, 'business:invoice_provider_scope_invalid');
    }
    const rows = record.snapshot.rows
      .map((row, index) => ({ ...row, row_key: ocrDraftRowKey(row, index) }))
      .filter(row => row.row_key !== draft.row_key);
    if (rows.length !== record.snapshot.rows.length - 1) throw conflict();
    if (!rows.length) {
      await this.removeLocked(manager, businessId, actorId, draft.id);
      return null;
    }
    const version = normalizeCashVersion(draft.version + 1);
    return this.writeSnapshot(manager, { businessId, actorId }, { id: draft.id, version },
      { ...record.snapshot, rows });
  }

  private async writeSnapshot(
    manager: EntityManager, scope: DraftScope, draft: InvoiceOcrDraftRef, snapshot: InvoiceOcrDraftSnapshot,
  ) {
    const [updated] = await manager.query<InvoiceOcrDraftMetadata[]>(
      `WITH changed AS (
          UPDATE invoice_ocr_drafts SET snapshot = $4::jsonb, version = $5,
            updated_at = clock_timestamp()
          WHERE ${owner} AND id = $3 RETURNING *
        ) SELECT ${metadata} FROM changed`,
      [scope.businessId, scope.actorId, draft.id, JSON.stringify(snapshot), draft.version],
    );
    return updated;
  }

  private run<T>(
    rawBusinessId: string, actor: ActorReference,
    work: (manager: EntityManager, scope: DraftScope) => Promise<T>,
  ): Promise<T> {
    const businessId = normalizeCashUuid(rawBusinessId);
    return this.scope.run(businessId, actor, manager =>
      work(manager, { businessId, actorId: actor.userId }));
  }

  private async reserve(
    manager: EntityManager, scope: DraftScope, requestKey: string, hash: string, draft: InvoiceOcrDraftRef,
  ): Promise<InvoiceOcrDraftRef | undefined> {
    const identity = [scope.businessId, scope.actorId, requestKey];
    // Keep reservation and effect in the same transaction. A concurrent retry
    // waits on the unique key, then sees the result, or retries after rollback.
    const [inserted] = await manager.query<{ request_key: string }[]>(
      `INSERT INTO invoice_ocr_draft_requests
         (business_id, actor_id, request_key, request_hash, draft_id, result_version)
       VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT DO NOTHING RETURNING request_key`,
      [...identity, hash, draft.id, draft.version],
    );
    if (inserted) return;
    const [stored] = await manager.query<(InvoiceOcrDraftRef & { request_hash: string })[]>(
      `SELECT request_hash, draft_id::text AS id, result_version AS version
       FROM invoice_ocr_draft_requests WHERE ${owner} AND request_key = $3`,
      identity,
    );
    if (!stored) throw unavailable();
    if (stored.request_hash !== hash) throw new ConflictException('business:cash_request_key_conflict');
    return stored;
  }

  private async resultAtVersion(manager: EntityManager, scope: DraftScope, draft: InvoiceOcrDraftRef) {
    const [result] = await manager.query<InvoiceOcrDraftMetadata[]>(
      `SELECT ${metadata} FROM invoice_ocr_drafts WHERE ${owner} AND id = $3`,
      [scope.businessId, scope.actorId, draft.id],
    );
    // An old response must never adopt another tab's newer version.
    if (!result) throw notFound();
    if (result.version !== draft.version) throw conflict();
    return result;
  }
}
