import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { DataSource } from 'typeorm';

@Injectable()
export class CartExpiryWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(CartExpiryWorker.name);
  private timer?: NodeJS.Timeout;
  private task?: Promise<void>;

  constructor(private readonly db: DataSource) {}

  onModuleInit() {
    // Retention continues even when new cart admission has been paused.
    this.timer = setInterval(() => {
      if (!this.task) this.task = this.runBatch().catch(() => {
        this.logger.warn({ event: 'ecommerce_cart_expiry_deferred' });
      }).finally(() => { this.task = undefined; });
    }, 60_000);
    this.timer.unref();
  }

  async onModuleDestroy() {
    clearInterval(this.timer);
    await this.task;
  }

  async runBatch() {
    // Short independent commits. No session lock is held while deleting quotes.
    await this.db.query(`
      DELETE FROM ecommerce_checkout_quotes WHERE id IN (
        SELECT id FROM ecommerce_checkout_quotes WHERE status='open' AND expires_at<=statement_timestamp()
        ORDER BY expires_at,id LIMIT 250 FOR UPDATE SKIP LOCKED)`);
    await this.db.query(`
      UPDATE ecommerce_carts SET status='expired' WHERE id IN (
        SELECT id FROM ecommerce_carts WHERE status='open' AND expires_at<=statement_timestamp()
        ORDER BY expires_at,id LIMIT 250 FOR UPDATE SKIP LOCKED)`);
    await this.db.transaction(async tx => {
      const sessions = await tx.query<{ id: string }[]>(`
        SELECT s.id FROM ecommerce_guest_sessions s WHERE s.expires_at<=statement_timestamp()
          AND NOT EXISTS (
            SELECT FROM ecommerce_carts c WHERE c.session_id=s.id AND (
              c.status<>'expired' OR c.last_attempt_id IS NOT NULL OR EXISTS (
                SELECT FROM ecommerce_checkout_quotes q
                WHERE q.business_id=c.business_id AND q.store_id=c.store_id AND q.cart_id=c.id)))
        ORDER BY s.expires_at,s.id LIMIT 100 FOR UPDATE SKIP LOCKED`);
      if (!sessions.length) return;
      const ids = sessions.map(session => session.id);
      await tx.query('DELETE FROM ecommerce_carts WHERE session_id=ANY($1::uuid[])', [ids]);
      await tx.query('DELETE FROM ecommerce_guest_sessions WHERE id=ANY($1::uuid[])', [ids]);
    });
    await this.db.query(`
      DELETE FROM ecommerce_guest_budgets WHERE bucket IN (
        SELECT bucket FROM ecommerce_guest_budgets WHERE window_start<statement_timestamp()-interval '2 minutes'
        ORDER BY window_start LIMIT 500 FOR UPDATE SKIP LOCKED)`);
  }
}
