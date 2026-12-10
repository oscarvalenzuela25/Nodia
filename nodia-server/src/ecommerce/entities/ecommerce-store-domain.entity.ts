import {
  Check, Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, type Relation,
} from 'typeorm';
import { storefrontHostnamePattern } from '../storefront/storefront-host.js';
import { EcommerceStore } from './ecommerce-store.entity.js';

@Entity('ecommerce_store_domains')
@Index('idx_ecommerce_store_domains_scope', ['business_id', 'store_id'])
@Index('uq_ecommerce_store_domains_hostname', ['hostname'], {
  unique: true,
  where: "state <> 'revoked'",
})
@Index('uq_ecommerce_store_domains_canonical', ['store_id'], {
  unique: true,
  where: 'is_canonical',
})
@Check('ck_ecommerce_store_domains_hostname', `hostname COLLATE "C" ~ '${storefrontHostnamePattern.source}'`)
@Check('ck_ecommerce_store_domains_state', "state IN ('pending_verification', 'verified', 'pending_tls', 'active', 'revoked')")
@Check('ck_ecommerce_store_domains_canonical', "NOT is_canonical OR state = 'active'")
export class EcommerceStoreDomain {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  business_id: string;

  @Column('uuid')
  store_id: string;

  @Column('varchar', { length: 253 })
  hostname: string;

  @Column('varchar', { length: 24, default: 'pending_verification' })
  state: 'pending_verification' | 'verified' | 'pending_tls' | 'active' | 'revoked';

  @Column('boolean', { default: false })
  is_canonical: boolean;

  @Column('timestamptz', { default: () => 'clock_timestamp()' })
  created_at: Date;

  @Column('timestamptz', { default: () => 'clock_timestamp()' })
  updated_at: Date;

  @ManyToOne(() => EcommerceStore, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn([
    { name: 'business_id', referencedColumnName: 'business_id', foreignKeyConstraintName: 'fk_ecommerce_store_domains_store' },
    { name: 'store_id', referencedColumnName: 'id' },
  ])
  store: Relation<EcommerceStore>;
}
