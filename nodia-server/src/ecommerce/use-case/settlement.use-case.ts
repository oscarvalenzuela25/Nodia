import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { ActorReference } from '../../authorization/authority-transaction.js';
import { AttemptPilot } from '../checkout/attempt-pilot.js';
import type { FinancialReportQueryDto } from '../dto/financial-report.dto.js';
import type { ReconciliationQueryDto, ResolutionReceiptDto, ResolveReconciliationDto, SettlementAccountDto,
  SettlementAccountsDto, SettlementDetailDto, SettlementFileDto, SettlementPageDto, SettlementReceiptDto } from '../dto/settlement.dto.js';
import { writeEcommerceAudit } from '../ecommerce-audit.js';
import { EcommerceAuthority } from '../ecommerce-authority.service.js';
import { runEcommerceCommand } from '../ecommerce-command.js';
import { ecommerceError } from '../ecommerce-errors.js';
import { financialReport } from '../settlements/financial-report.js';
import { resolveCase } from '../settlements/reconcile-case.js';
import { listCases, listImports, readImport } from '../settlements/settlement-read.js';
import { fileHash, requireAccount, sealStatement, settlementAccount } from '../settlements/settlement-source.js';
import { statementFormat, statementLimits } from '../settlements/statement.js';

@Injectable()
export class SettlementUseCase {
  constructor(private readonly authority: EcommerceAuthority, private readonly pilot: AttemptPilot) {}

  accounts(actor: ActorReference, storeId: string, businessId: string) {
    return this.authority.readStore<SettlementAccountsDto>(actor, businessId, storeId, 'settlements:import', scope => {
      const account = settlementAccount(this.pilot, scope.businessId, scope.store.id);
      return Promise.resolve({ items: account ? [{
        connectionId: account.connectionId, provider: 'fintoc', environment: 'lab',
        formatVersion: statementFormat, maxBytes: statementLimits.maxBytes,
      }] : [] });
    });
  }

  admit(actor: ActorReference, storeId: string, requestKey: string, query: SettlementAccountDto,
    body: SettlementFileDto, file?: Express.Multer.File) {
    const { businessId } = query;
    const connectionId = query.connectionId.toLowerCase();
    if (body.connectionId.toLowerCase() !== connectionId || !file?.buffer.length ||
        file.buffer.length > statementLimits.maxBytes)
      throw ecommerceError(400, 'INVALID_INPUT', 'invalid_input');
    const hash = fileHash(file.buffer);
    const { formatVersion } = body;
    return this.authority.writeSettlement(actor, businessId, storeId, 'settlements:import', scope => {
      const account = requireAccount(this.pilot, scope.businessId, scope.store.id, connectionId);
      return runEcommerceCommand<SettlementReceiptDto>(scope, {
        storeId, requestKey, operation: 'settlement_import', command: { connectionId, formatVersion, hash },
      }, async () => {
        const { manager, actorId } = scope;
        const [existing] = await manager.query<SettlementReceiptDto[]>(`
          SELECT id AS "importId",version::text,status FROM ecommerce_settlement_imports
          WHERE business_id=$1 AND store_id=$2 AND connection_id=$3 AND environment='lab' AND file_hash=$4 AND status<>'failed'`,
        [businessId, storeId, connectionId, hash]);
        if (existing) return { storeId, result: existing };
        const importId = randomUUID();
        const sealed = sealStatement(account, importId, file.buffer);
        await manager.query(`
          WITH admitted AS (INSERT INTO ecommerce_settlement_imports
            (business_id,store_id,connection_id,id,actor_id,credential_generation,format_version,file_hash,file_bytes)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id,expires_at)
          INSERT INTO ecommerce_settlement_sources(import_id,expires_at,sealed) SELECT id,expires_at,$10 FROM admitted`,
        [businessId, storeId, connectionId, importId, actorId, account.credentialGeneration, formatVersion, hash,
          file.buffer.length, sealed]);
        await writeEcommerceAudit(manager, { businessId, storeId, actorId, action: 'settlement_import',
          resourceType: 'settlement', resourceId: importId, version: '1', changes: { formatVersion } });
        return { storeId, result: { importId, version: '1', status: 'queued' } };
      });
    });
  }

  list(actor: ActorReference, storeId: string, query: SettlementPageDto) {
    return this.authority.readStore(actor, query.businessId, storeId, 'finance:read', scope => listImports(scope, query));
  }

  detail(actor: ActorReference, storeId: string, importId: string, query: SettlementDetailDto) {
    return this.authority.readStore(actor, query.businessId, storeId, 'finance:read', scope => readImport(scope, importId, query));
  }

  cases(actor: ActorReference, storeId: string, query: ReconciliationQueryDto) {
    return this.authority.readStore(actor, query.businessId, storeId, 'finance:read', scope => listCases(scope, query));
  }

  resolve(actor: ActorReference, storeId: string, caseId: string, requestKey: string, input: ResolveReconciliationDto) {
    const { businessId } = input;
    return this.authority.writeSettlement(actor, businessId, storeId, 'settlements:resolve', scope =>
      runEcommerceCommand<ResolutionReceiptDto>(scope, {
        storeId, requestKey, operation: 'settlement_resolve', command: { caseId, input },
      }, async () => {
        const result = await resolveCase(scope, caseId, input);
        await writeEcommerceAudit(scope.manager, { businessId, storeId, actorId: scope.actorId, action: 'settlement_resolve',
          resourceType: 'settlement', resourceId: caseId, version: result.version, changes: { decision: input.decision } });
        return { storeId, result };
      }));
  }

  summary(actor: ActorReference, storeId: string, query: FinancialReportQueryDto) {
    return this.authority.readStore(actor, query.businessId, storeId, 'finance:read', scope => financialReport(scope, query, false));
  }

  csv(actor: ActorReference, storeId: string, query: FinancialReportQueryDto) {
    return this.authority.readStore(actor, query.businessId, storeId, 'finance:export', async scope => {
      const result = await financialReport(scope, query, true);
      const { axis, currency, from, to } = query;
      await writeEcommerceAudit(scope.manager, { businessId: scope.businessId, storeId, actorId: scope.actorId,
        action: 'financial_export', resourceType: 'settlement', resourceId: storeId, version: String(scope.store.version),
        changes: { axis, currency, from, to } });
      return result;
    });
  }
}
