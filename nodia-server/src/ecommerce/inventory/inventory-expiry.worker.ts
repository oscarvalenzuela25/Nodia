import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { expire } from './inventory.js';

@Injectable()
export class InventoryExpiryWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(InventoryExpiryWorker.name);
  private timer?: NodeJS.Timeout;
  private task?: Promise<void>;

  constructor(private readonly source: DataSource) {}

  onModuleInit() {
    this.timer = setInterval(() => {
      if (this.task) return;
      this.task = this.runBatch().catch(() => {
        this.logger.warn({ event: 'ecommerce_inventory_expiry_deferred' });
      }).finally(() => { this.task = undefined; });
    }, 5000);
    this.timer.unref();
  }

  async onModuleDestroy() {
    clearInterval(this.timer);
    await this.task;
  }

  async runBatch() {
    // Only collect IDs. Product comes before the reservation lock, including on retries.
    const candidates = await this.source.query<{ businessId: string; storeId: string; id: string }[]>(`
      SELECT business_id AS "businessId",store_id AS "storeId",id
      FROM ecommerce_inventory_reservations
      WHERE state='held' AND expires_at<=statement_timestamp() ORDER BY expires_at,id LIMIT 32`);
    for (const row of candidates) {
      try {
        await this.source.transaction('READ COMMITTED', async tx => {
          await tx.query("SET LOCAL lock_timeout='500ms'");
          await expire(tx, row, row.id);
        });
      } catch {
        this.logger.warn({ event: 'ecommerce_inventory_expiry_retry', reservationId: row.id });
      }
    }
  }
}
