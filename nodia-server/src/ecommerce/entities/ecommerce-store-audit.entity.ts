import {
  Check, Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, type Relation,
} from 'typeorm';
import { EcommerceStore } from './ecommerce-store.entity.js';

@Entity('ecommerce_store_audit')
@Index('idx_ecommerce_store_audit_store', ['store_id', 'occurred_at', 'id'])
@Check('ck_ecommerce_store_audit_resource', "resource_type IN ('store', 'domain', 'staff', 'listing', 'collection', 'order', 'settlement', 'privacy_request')")
@Check('ck_ecommerce_store_audit_version', 'version > 0')
@Check('ck_ecommerce_store_audit_changes', "jsonb_typeof(changes) = 'object'")
export class EcommerceStoreAudit {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  business_id: string;

  @Column('uuid')
  store_id: string;

  @Column('bigint', { nullable: true })
  actor_id: string | null;

  @Column('varchar', { length: 64 })
  action: string;

  @Column('varchar', { length: 24 })
  resource_type: 'store' | 'domain' | 'staff' | 'listing' | 'collection' | 'order' | 'settlement' | 'privacy_request';

  @Column('varchar', { length: 64 })
  resource_id: string;

  @Column('bigint')
  version: string;

  @Column('timestamptz', { default: () => 'clock_timestamp()' })
  occurred_at: Date;

  @Column('jsonb')
  changes: Record<string, unknown>;

  @ManyToOne(() => EcommerceStore, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn([
    { name: 'business_id', referencedColumnName: 'business_id', foreignKeyConstraintName: 'fk_ecommerce_store_audit_store' },
    { name: 'store_id', referencedColumnName: 'id' },
  ])
  store: Relation<EcommerceStore>;
}
