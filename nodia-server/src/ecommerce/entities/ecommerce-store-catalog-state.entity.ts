import { Check, Column, Entity, JoinColumn, ManyToOne, PrimaryColumn, Unique, type Relation } from 'typeorm';
import { EcommerceStore } from './ecommerce-store.entity.js';

@Entity('ecommerce_store_catalog_state')
@Unique('uq_ecommerce_store_catalog_state_scope', ['business_id', 'store_id'])
@Check('ck_ecommerce_store_catalog_state_revision', 'catalog_revision >= 0')
export class EcommerceStoreCatalogState {
  @PrimaryColumn('uuid')
  store_id: string;

  @Column('uuid')
  business_id: string;

  @Column('bigint', { default: 0 })
  catalog_revision: string;

  @Column('timestamptz', { default: () => 'clock_timestamp()' })
  updated_at: Date;

  @ManyToOne(() => EcommerceStore, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn([
    { name: 'business_id', referencedColumnName: 'business_id', foreignKeyConstraintName: 'fk_ecommerce_store_catalog_state_store' },
    { name: 'store_id', referencedColumnName: 'id' },
  ])
  store: Relation<EcommerceStore>;
}
