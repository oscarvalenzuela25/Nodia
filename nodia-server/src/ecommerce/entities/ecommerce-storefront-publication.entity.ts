import { Check, Column, Entity, JoinColumn, ManyToOne, PrimaryColumn, type Relation } from 'typeorm';
import { EcommerceStore } from './ecommerce-store.entity.js';

@Entity('ecommerce_storefront_publications')
@Check('ck_ecommerce_storefront_publications_revision', 'revision > 0')
@Check(
  'ck_ecommerce_storefront_publications_projection',
  "jsonb_typeof(projection) = 'object' AND octet_length(projection::text) <= 65536",
)
export class EcommerceStorefrontPublication {
  @PrimaryColumn('uuid')
  business_id: string;

  @PrimaryColumn('uuid')
  store_id: string;

  @Column('bigint')
  revision: string;

  @Column('jsonb')
  projection: unknown;

  @Column('timestamptz', { default: () => 'clock_timestamp()' })
  published_at: Date;

  @ManyToOne(() => EcommerceStore, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn([
    { name: 'business_id', referencedColumnName: 'business_id', foreignKeyConstraintName: 'fk_ecommerce_storefront_publications_store' },
    { name: 'store_id', referencedColumnName: 'id' },
  ])
  store: Relation<EcommerceStore>;
}
