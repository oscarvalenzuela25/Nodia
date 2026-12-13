import { Injectable } from '@nestjs/common';
import type { EcommerceFiscalDocumentDto, FiscalListDto, FiscalReceiptDto } from '../dto/fiscal.dto.js';
import type { EcommerceStoreTransaction } from '../ecommerce-authority.service.js';
import { ecommerceDigest } from '../ecommerce-command.js';
import { ecommerceError } from '../ecommerce-errors.js';
import { assertEcommerceVersion } from '../ecommerce-store-scope.js';
import { canRegisterFiscal, fiscalPolicy, fiscalProof, type FiscalObligation, type FiscalScope } from './fiscal-policy.js';

// A trusted local registry can be substituted only in the lab composition root.
// This port can attest to an existing document. It cannot issue or deliver one.
@Injectable()
export class FiscalPilot {
  profile(_scope: FiscalScope): unknown { return null; }
  evidence(_scope: FiscalScope, _reference: string): unknown { return null; }
}

interface FiscalRow extends FiscalObligation {
  documentId: string | null;
  issuerTaxId: string | null;
  evidenceReference: string | null;
  folio: string | null;
  externalReference: string | null;
  issuedAt: Date | null;
  deliveredAt: Date | null;
  dueAt: Date | null;
  source: string | null;
  quality: string | null;
}

async function fiscalOrder(scope: EcommerceStoreTransaction, orderId: string, write: boolean) {
  const params = [scope.businessId, scope.store.id, orderId.toLowerCase()];
  const [order] = await scope.manager.query<{ version: string; now: Date }[]>(
    `SELECT version::text,clock_timestamp() AS now FROM ecommerce_orders
     WHERE business_id=$1 AND store_id=$2 AND id=$3 ${write ? 'FOR UPDATE' : ''}`, params,
  );
  if (!order) throw ecommerceError(404, 'ORDER_NOT_FOUND', 'order_not_found');
  const items = await scope.manager.query<FiscalRow[]>(
    `SELECT o.id AS "obligationId",o.capture_id AS "captureId",o.refund_id AS "refundId",o.currency,
       o.total_minor::text AS "totalMinor",o.net_minor AS "netMinor",o.tax_minor AS "taxMinor",
       o.occurred_at AS "createdAt",o.ready,o.model,o.revision,
       d.id AS "documentId",d.issuer_tax_id AS "issuerTaxId",d.evidence_reference AS "evidenceReference",
       d.folio,d.external_reference AS "externalReference",d.issued_at AS "issuedAt",d.delivered_at AS "deliveredAt",
       d.due_at AS "dueAt",d.source,d.quality,b.id AS "baseDocumentId",b.issued_at AS "baseIssuedAt",
       b.issuer_tax_id AS "baseIssuer"
     FROM ecommerce_fiscal_obligations o
     LEFT JOIN ecommerce_fiscal_documents d ON (d.business_id,d.store_id,d.order_id,d.capture_id)
       =(o.business_id,o.store_id,o.order_id,o.capture_id) AND d.refund_id IS NOT DISTINCT FROM o.refund_id
     LEFT JOIN ecommerce_fiscal_documents b ON o.refund_id IS NOT NULL AND b.refund_id IS NULL
       AND (b.business_id,b.store_id,b.order_id,b.capture_id)=(o.business_id,o.store_id,o.order_id,o.capture_id)
     WHERE o.business_id=$1 AND o.store_id=$2 AND o.order_id=$3
     ORDER BY o.refund_id IS NOT NULL,o.occurred_at,o.id`, params,
  );
  return { ...order, items, context: { businessId: params[0], storeId: params[1], orderId: params[2] } };
}

function mismatch() {
  return ecommerceError(409, 'FISCAL_EVIDENCE_MISMATCH', 'fiscal_evidence_mismatch');
}

function duplicate() {
  return ecommerceError(409, 'FISCAL_DOCUMENT_CONFLICT', 'fiscal_document_conflict');
}

function unavailable() {
  return ecommerceError(503, 'FISCAL_UNAVAILABLE', 'fiscal_unavailable');
}

@Injectable()
export class FiscalService {
  constructor(private readonly pilot: FiscalPilot) {}

  async list(scope: EcommerceStoreTransaction, orderId: string): Promise<FiscalListDto> {
    const { items, context, version, now } = await fiscalOrder(scope, orderId, false);
    let profile: unknown;
    try {
      profile = await this.pilot.profile(context);
    } catch {
      profile = null; // Keep historical obligations and documented evidence readable.
    }
    return {
      orderId: context.orderId, version,
      items: items.map(item => {
        const policy = fiscalPolicy(context, item, profile, now);
        return {
          obligationId: item.obligationId, sourceEventId: item.refundId ?? item.captureId,
          createdAt: item.createdAt.toISOString(), refundId: item.refundId, baseDocumentId: item.baseDocumentId,
          model: item.model, revision: item.revision, kind: policy.kind, currency: item.currency,
          totalMinor: item.totalMinor, netMinor: item.netMinor, taxMinor: item.taxMinor,
          status: item.documentId ? 'documented' : policy.reason ? 'in_review' : 'pending',
          responsible: 'accounting', nextAction: item.documentId ? null : policy.reason ?? 'verify_document',
          canRegister: !item.documentId && scope.capabilities.includes('fiscal:register') && canRegisterFiscal(policy),
          documentId: item.documentId, source: item.source, quality: item.quality,
          issuerTaxId: item.issuerTaxId ?? policy.issuer, evidenceReference: item.evidenceReference,
          folio: item.folio, externalReference: item.externalReference,
          dueAt: (item.dueAt ?? policy.dueAt)?.toISOString() ?? null,
          issuedAt: item.issuedAt?.toISOString() ?? null, deliveredAt: item.deliveredAt?.toISOString() ?? null,
        };
      }),
    };
  }

  async register(scope: EcommerceStoreTransaction, orderId: string, body: EcommerceFiscalDocumentDto): Promise<FiscalReceiptDto> {
    const { items, context, version, now } = await fiscalOrder(scope, orderId, true);
    assertEcommerceVersion(version, body.expectedVersion);
    const item = items.find(row => row.refundId === (body.refundId?.toLowerCase() ?? null));
    if (!item) throw mismatch();
    if (item.documentId) throw duplicate();

    let profile: unknown;
    try {
      profile = await this.pilot.profile(context);
    } catch {
      throw unavailable();
    }
    const policy = fiscalPolicy(context, item, profile, now);
    if (!policy.dueAt) throw unavailable();
    if (!canRegisterFiscal(policy)
      || policy.kind !== body.kind || policy.issuer !== body.issuerTaxId) throw mismatch();
    let evidence: unknown;
    try {
      evidence = await this.pilot.evidence(context, body.evidenceReference);
    } catch {
      throw unavailable();
    }
    const proof = fiscalProof(context, item, policy, body, evidence, now);
    if (!proof) throw mismatch();

    const [document] = await scope.manager.query<{ id: string }[]>(
      `INSERT INTO ecommerce_fiscal_documents
         (business_id,store_id,order_id,order_version,actor_id,capture_id,refund_id,base_document_id,
          kind,model,revision,issuer_tax_id,folio,external_reference,evidence_reference,evidence_digest,
          currency,total_minor,net_minor,tax_minor,occurred_at,due_at,issued_at,delivered_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24)
       ON CONFLICT DO NOTHING RETURNING id`,
      [context.businessId, context.storeId, context.orderId, version, scope.actorId, item.captureId,
        item.refundId, item.baseDocumentId, proof.kind, item.model, item.revision, proof.issuerTaxId,
        proof.folio, proof.externalReference, proof.evidenceReference, ecommerceDigest(proof), proof.currency,
        proof.totalMinor, proof.netMinor, proof.taxMinor, item.createdAt, policy.dueAt, proof.issuedAt, proof.deliveredAt],
    );
    if (!document) throw duplicate();
    return { documentId: document.id, obligationId: item.obligationId, version, status: 'documented' };
  }
}
