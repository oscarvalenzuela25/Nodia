import { Check, Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique, type Relation } from 'typeorm';
import { EcommerceStore } from './ecommerce-store.entity.js';

@Entity('ecommerce_outbox')
@Unique('uq_ecommerce_outbox_effect', ['store_id', 'event_type', 'effect_key'])
@Index('idx_ecommerce_outbox_revision', ['store_id', 'revision', 'id'])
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

  @ManyToOne(() => EcommerceStore, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn([
    { name: 'business_id', referencedColumnName: 'business_id', foreignKeyConstraintName: 'fk_ecommerce_outbox_store' },
    { name: 'store_id', referencedColumnName: 'id' },
  ])
  store: Relation<EcommerceStore>;
}
