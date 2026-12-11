import { Check, Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique, type Relation } from 'typeorm';
import { EcommerceStoreCatalogState } from './ecommerce-store-catalog-state.entity.js';

@Entity('ecommerce_outbox')
@Unique('uq_ecommerce_outbox_effect', ['store_id', 'event_type', 'effect_key'])
@Index('idx_ecommerce_outbox_revision', ['store_id', 'revision', 'id'])
@Index('idx_ecommerce_outbox_pending', ['store_id', 'revision', 'id'], { where: 'processed_at IS NULL' })
@Check('ck_ecommerce_outbox_revision', 'revision > 0')
@Check('ck_ecommerce_outbox_payload', "jsonb_typeof(payload) = 'object'")
export class EcommerceOutbox {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  business_id: string;

  @Column('uuid')
  store_id: string;

  @Column('varchar', { length: 64 })
  event_type: string;

  @Column('uuid')
  aggregate_id: string;

  @Column('varchar', { length: 128 })
  effect_key: string;

  @Column('bigint')
  revision: string;

  @Column('jsonb')
  payload: unknown;

  @Column('timestamptz', { default: () => 'clock_timestamp()' })
  created_at: Date;

  @Column('timestamptz', { nullable: true })
  processed_at: Date | null;

  @ManyToOne(() => EcommerceStoreCatalogState, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn([
    { name: 'business_id', referencedColumnName: 'business_id', foreignKeyConstraintName: 'fk_ecommerce_outbox_catalog_state' },
    { name: 'store_id', referencedColumnName: 'store_id' },
  ])
  catalogState: Relation<EcommerceStoreCatalogState>;
}
