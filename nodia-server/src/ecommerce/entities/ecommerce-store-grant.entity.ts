import { Check, Column, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn, type Relation } from 'typeorm';
import { BusinessCollaborator } from '../../business/entities/business-collaborator.entity.js';
import { User } from '../../user/entities/user.entity.js';
import type { EcommerceStaffCapability } from '../ecommerce-store-policy.js';
import { EcommerceStore } from './ecommerce-store.entity.js';

@Entity('ecommerce_store_grants')
@Index('idx_ecommerce_store_grants_scope', ['business_id', 'user_id', 'store_id'])
@Check('ck_ecommerce_store_grants_capability', "capability IN ('store:read', 'store:manage', 'catalog:write', 'catalog:publish', 'inventory:read', 'orders:read', 'orders:read_private', 'orders:fulfill', 'orders:cancel', 'payments:read', 'returns:manage', 'inventory:restock', 'refunds:manage', 'refunds:reconcile', 'finance:read', 'settlements:import', 'settlements:resolve', 'finance:export', 'notifications:read', 'notifications:resend', 'fiscal:read', 'fiscal:register', 'privacy:manage')")
export class EcommerceStoreGrant {
  @Column('uuid')
  business_id: string;

  @PrimaryColumn('uuid')
  store_id: string;

  @PrimaryColumn('bigint')
  user_id: string;

  @PrimaryColumn('varchar', { length: 50 })
  capability: EcommerceStaffCapability;

  @Column('bigint')
  granted_by: string;

  @Column('timestamptz', { default: () => 'clock_timestamp()' })
  granted_at: Date;

  @ManyToOne(() => EcommerceStore, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn([
    { name: 'business_id', referencedColumnName: 'business_id', foreignKeyConstraintName: 'fk_ecommerce_store_grants_store' },
    { name: 'store_id', referencedColumnName: 'id' },
  ])
  store: Relation<EcommerceStore>;

  @ManyToOne(() => BusinessCollaborator, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn([
    { name: 'business_id', referencedColumnName: 'business_id', foreignKeyConstraintName: 'fk_ecommerce_store_grants_collaborator' },
    { name: 'user_id', referencedColumnName: 'user_id' },
  ])
  collaborator: Relation<BusinessCollaborator>;

  @ManyToOne(() => User, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'granted_by', foreignKeyConstraintName: 'fk_ecommerce_store_grants_actor' })
  granter: Relation<User>;
}
