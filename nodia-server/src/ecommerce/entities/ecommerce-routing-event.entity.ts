import {
  Check, Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, type Relation,
} from 'typeorm';
import { EcommerceStore } from './ecommerce-store.entity.js';

@Entity('ecommerce_routing_events')
@Index('idx_ecommerce_routing_events_store', ['store_id', 'occurred_at', 'id'])
@Check('ck_ecommerce_routing_events_reason', "reason IN ('store_state', 'canonical_changed', 'domain_activated', 'domain_revoked')")
export class EcommerceRoutingEvent {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  business_id: string;

  @Column('uuid')
  store_id: string;

  @Column('varchar', { length: 32 })
  reason: 'store_state' | 'canonical_changed' | 'domain_activated' | 'domain_revoked';

  @Column('varchar', { length: 253, array: true })
  hosts: string[];

  @Column('timestamptz', { default: () => 'clock_timestamp()' })
  occurred_at: Date;

  @ManyToOne(() => EcommerceStore, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn([
    { name: 'business_id', referencedColumnName: 'business_id', foreignKeyConstraintName: 'fk_ecommerce_routing_events_store' },
    { name: 'store_id', referencedColumnName: 'id' },
  ])
  store: Relation<EcommerceStore>;
}
