import type { FinancialReportQueryDto } from '../dto/financial-report.dto.js';

type Axis = FinancialReportQueryDto['axis'];

// A cohort follows all later financial events for its orders. A payment window
// instead selects each capture, refund and outstanding request by its own time.
function webEvents(axis: Exclude<Axis, 'settlementsPosted'>) {
  const cohort = axis === 'ordersCreated';
  const within = (instant: string) => cohort ? '' : `AND ${instant}>=$3 AND ${instant}<$4`;
  return `orders AS NOT MATERIALIZED (
    SELECT id,order_number,total_minor,created_at FROM ecommerce_orders
    WHERE business_id=$1 AND store_id=$2 AND currency=$5
      ${cohort ? 'AND created_at>=$3 AND created_at<$4' : ''}
  ), web AS (
    SELECT o.id AS order_id,o.order_number,'order'::text AS kind,o.total_minor AS amount,o.created_at AS occurred_at,
      NULL::uuid AS connection_id,NULL::text AS provider_id,o.id AS fact_id
    FROM orders o WHERE ${cohort ? 'true' : 'false'}
    UNION ALL
    SELECT o.id,o.order_number,'capture',p.amount_minor,p.recorded_at,p.connection_id,p.payment_id,p.effect_id
    FROM ecommerce_fintoc_captures p JOIN ecommerce_payment_attempts a
      ON (a.id,a.connection_id,a.environment)=(p.attempt_id,p.connection_id,p.environment)
    JOIN orders o ON o.id=a.order_id
    WHERE a.business_id=$1 AND a.store_id=$2 AND a.mode='synthetic' AND a.environment='lab'
      AND p.currency=$5 ${within('p.recorded_at')}
    UNION ALL
    SELECT o.id,o.order_number,'pendingPayment',o.total_minor,a.created_at,a.connection_id,NULL,a.id
    FROM ecommerce_payment_attempts a JOIN orders o ON o.id=a.order_id
    WHERE a.business_id=$1 AND a.store_id=$2 AND a.mode='synthetic' AND a.environment='lab'
      AND a.status IN ('queued','ready','launched','uncertain','attention_required') ${within('a.created_at')}
      AND NOT EXISTS(SELECT FROM ecommerce_fintoc_captures p WHERE p.attempt_id=a.id)
    UNION ALL
    SELECT o.id,o.order_number,'refund',l.amount,l.recorded_at,r.connection_id,r.provider_refund_id,r.id
    FROM ecommerce_refund_ledger l JOIN ecommerce_refunds r ON r.id=l.refund_id
    JOIN orders o ON o.id=l.order_id
    WHERE l.business_id=$1 AND l.store_id=$2 AND l.currency=$5 AND r.environment='lab' ${within('l.recorded_at')}
    UNION ALL
    SELECT o.id,o.order_number,'pendingRefund',r.amount,r.created_at,r.connection_id,NULL,r.id
    FROM ecommerce_refunds r JOIN orders o ON o.id=r.order_id
    WHERE r.business_id=$1 AND r.store_id=$2 AND r.environment='lab' AND r.currency=$5
      AND r.status IN ('requested','submitting','pending','uncertain') ${within('r.created_at')}
  ),`;
}

// Shared relation for both reports. Never attribute a batch payout to every
// member of a cohort. A posted window shows the statement independently,
// including unresolved movements, without creating web sales from them.
export function reportFacts(axis: Axis) {
  const posted = axis === 'settlementsPosted';
  return `WITH ${posted ? '' : webEvents(axis)} facts AS (
    ${posted ? '' : `
      SELECT 'web' AS source,kind,order_number,occurred_at,NULL::timestamptz AS posted_at,amount,
        NULL::bigint AS fee,NULL::bigint AS withholding,NULL::bigint AS net,NULL::text AS match_kind,
        NULL::text AS entry_key,NULL::text AS batch_id,fact_id FROM web
      UNION ALL`}
    SELECT 'settlement' AS source,s.kind,o.order_number,s.occurred_at,s.posted_at,s.amount,
      s.fee,s.withholding,s.net,s.match_kind,s.entry_key,s.batch_id,s.id AS fact_id
    FROM ecommerce_settlement_entries s
    LEFT JOIN ecommerce_orders o ON (o.business_id,o.store_id,o.id)=(s.business_id,s.store_id,s.order_id)
    WHERE s.business_id=$1 AND s.store_id=$2 AND s.environment='lab' AND s.currency=$5
      AND ${posted ? 's.posted_at>=$3 AND s.posted_at<$4' : `
        s.match_kind='matched' AND s.kind<>'payout' AND EXISTS(
          SELECT FROM web w WHERE w.order_id=s.order_id AND w.connection_id=s.connection_id
            AND w.provider_id=s.provider_id AND w.kind=s.kind
        )`}
  )`;
}

const utc = (column: string) => `to_char(${column} AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`;

export const exportRows = `
  SELECT source,kind,order_number::text AS "orderNumber",${utc('occurred_at')} AS "occurredAt",
    ${utc('posted_at')} AS "postedAt",$5::text AS currency,amount::text,fee::text,withholding::text,net::text,
    match_kind AS "matchKind",entry_key AS "entryKey",batch_id AS "batchId"
  FROM (SELECT * FROM facts LIMIT $6) bounded
  ORDER BY coalesce(posted_at,occurred_at),source,kind,fact_id`;

// PostgreSQL sums bigint as numeric. Convert to text before wrapping in JSON
// to avoid losing precision in the node-postgres JSON decoder.
export const summarizeRows = `
  SELECT ${utc('statement_timestamp()')} AS "asOf",coalesce(jsonb_agg(grouped),'[]') AS groups
  FROM (
    SELECT source,kind,count(*) AS count,sum(amount)::text AS amount,
      count(fee) AS fees,sum(fee)::text AS fee,
      count(withholding) AS withholdings,sum(withholding)::text AS withholding,
      count(net) AS nets,sum(net)::text AS net
    FROM facts GROUP BY source,kind
  ) grouped`;
