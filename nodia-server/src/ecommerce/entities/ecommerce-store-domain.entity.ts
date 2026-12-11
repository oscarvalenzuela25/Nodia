import {
  Check, Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique, type Relation,
} from 'typeorm';
import type { EcommerceDomainState } from '../domains/ecommerce-domain.dto.js';
import { storefrontHostnamePattern } from '../storefront/storefront-host.js';
import { EcommerceStore } from './ecommerce-store.entity.js';

@Entity('ecommerce_store_domains')
@Unique('uq_ecommerce_store_domains_id_scope', ['business_id', 'store_id', 'id'])
@Index('idx_ecommerce_store_domains_verification_queue', ['verification_queued_at', 'id'], {
  where: 'verification_queued_at IS NOT NULL',
})
@Check('ck_ecommerce_store_domains_version', 'version > 0')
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
  state: EcommerceDomainState;

  @Column('boolean', { default: false })
  is_canonical: boolean;

  @Column('bigint', { default: 1 })
  version: string;

  @Column('varchar', { length: 20, nullable: true })
  verification_method: 'dns_txt' | 'cloudflare_pages' | null;

  @Column('uuid', { nullable: true })
  challenge_id: string | null;

  @Column('char', { length: 64, nullable: true })
  challenge_digest: string | null;

  @Column('timestamptz', { nullable: true })
  challenge_expires_at: Date | null;

  @Column('timestamptz', { nullable: true })
  verified_at: Date | null;

  @Column('timestamptz', { nullable: true })
  tls_checked_at: Date | null;

  @Column('timestamptz', { nullable: true })
  revoked_at: Date | null;

  @Column('varchar', { length: 64, nullable: true })
  last_error_code: string | null;

  @Column('timestamptz', { nullable: true })
  verification_queued_at: Date | null;

  @Column('uuid', { nullable: true })
  verification_lease_id: string | null;

  @Column('timestamptz', { nullable: true })
  verification_lease_until: Date | null;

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
