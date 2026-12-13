// Fixed aliases keep the administrative filters and the guest projection on the same facts.
// The lateral aggregate produces a single row even if no refund has been submitted.
export const orderFactsJoins = `
  JOIN ecommerce_payment_attempts a ON (a.business_id,a.store_id,a.order_id,a.cart_id)
    =(o.business_id,o.store_id,o.id,o.cart_id)
  LEFT JOIN ecommerce_fintoc_captures p ON (p.attempt_id,p.connection_id,p.environment,p.amount_minor,p.currency)
    =(a.id,a.connection_id,a.environment,o.total_minor,o.currency)
  CROSS JOIN LATERAL (
    SELECT coalesce(sum(ref.amount),0) + (SELECT coalesce(sum(l.amount),0)
      FROM ecommerce_refund_ledger l WHERE (l.business_id,l.store_id,l.order_id)=(o.business_id,o.store_id,o.id)) AS refunded,
      EXISTS (SELECT FROM ecommerce_inventory_reservations r
        WHERE (r.business_id,r.store_id,r.order_id,r.checkout_attempt_id)
          =(o.business_id,o.store_id,o.id,a.id) AND r.state='converted') AS converted
    FROM ecommerce_fintoc_refunds ref
    WHERE (ref.business_id,ref.store_id,ref.attempt_id,ref.connection_id,ref.environment,ref.payment_id,ref.currency)
      =(o.business_id,o.store_id,a.id,p.connection_id,p.environment,p.payment_id,p.currency)
      AND ref.state='succeeded'
      AND NOT EXISTS(SELECT FROM ecommerce_refunds r WHERE r.id=ref.operation_id AND r.attempt_id=ref.attempt_id)
  ) fx`;

export const paymentStateSql = `CASE
  WHEN p.recorded_at IS NOT NULL THEN CASE
    WHEN fx.refunded > o.total_minor THEN 'uncertain'
    WHEN fx.refunded = o.total_minor THEN 'refunded'
    WHEN fx.refunded > 0 THEN 'partially_refunded'
    ELSE 'paid' END
  WHEN a.conflict THEN 'uncertain'
  WHEN a.status='failed' THEN 'declined'
  WHEN a.status='expired' THEN 'expired'
  WHEN a.status IN ('queued','ready','launched') THEN 'pending'
  ELSE 'uncertain' END`;

// A financial discrepancy cannot undo physical handoff or reopen an accepted cancellation.
export const orderStateSql = `CASE
  WHEN o.status IN ('closed','cancelled','cancellation_pending') THEN o.status
  WHEN a.conflict OR a.status='attention_required' OR
    (o.status='confirmed' AND
      (a.status<>'confirmed' OR NOT fx.converted OR p.recorded_at IS NULL OR fx.refunded > o.total_minor))
    THEN 'attention_required'
  ELSE o.status END`;

export const returnStateSql = `(SELECT CASE
  WHEN count(*)=0 THEN 'none'
  WHEN bool_and(rr.state='closed') THEN 'closed'
  WHEN bool_and(rr.state IN ('received','closed')) THEN 'received'
  WHEN bool_or(rr.state IN ('received','partially_received')) THEN 'partially_received'
  ELSE 'open' END FROM ecommerce_returns rr
  WHERE (rr.business_id,rr.store_id,rr.order_id)=(o.business_id,o.store_id,o.id))`;

// Reuse the exact payment check when projecting actions and when executing them.
export const fulfillmentPaidSql = `((${paymentStateSql})='paid' AND NOT EXISTS (
        SELECT FROM ecommerce_fintoc_refunds r WHERE r.attempt_id=a.id AND r.state IN ('submitting','pending','uncertain')
      ) AND NOT EXISTS (
        SELECT FROM ecommerce_refunds r WHERE (r.business_id,r.store_id,r.order_id)=(o.business_id,o.store_id,o.id)
          AND r.status NOT IN ('failed','confirmed')
      ))`;
