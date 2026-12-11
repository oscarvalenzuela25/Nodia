import {
  Check, Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique, type Relation,
} from 'typeorm';
import { Product } from '../../product/entities/product.entity.js';
import { EcommerceListing } from './ecommerce-listing.entity.js';

@Entity('ecommerce_variants')
@Unique('uq_ecommerce_variants_scope', ['business_id', 'store_id', 'listing_id', 'id'])
@Unique('uq_ecommerce_variants_public_source', ['business_id', 'store_id', 'listing_id', 'id', 'product_id'])
@Index('uq_ecommerce_variants_combination', ['listing_id', 'combination_key'], { unique: true, where: 'is_active' })
@Index('uq_ecommerce_variants_product', ['store_id', 'product_id'], { unique: true, where: 'is_active' })
@Index('idx_ecommerce_variants_product', ['business_id', 'product_id'])
@Index('idx_ecommerce_variants_order', ['store_id', 'listing_id', 'position', 'id'])
@Check('ck_ecommerce_variants_combination', `combination_key COLLATE "C" ~ '^[0-9a-f]{64}$'`)
@Check('ck_ecommerce_variants_position', 'position > 0')
@Check('ck_ecommerce_variants_archive', 'archived_at IS NULL OR NOT is_active')
@Check('ck_ecommerce_variants_weight', 'weight_grams > 0')
@Check(
  'ck_ecommerce_variants_dimensions',
  'num_nonnulls(length_mm, width_mm, height_mm) IN (0, 3) AND length_mm > 0 AND width_mm > 0 AND height_mm > 0',
)
export class EcommerceVariant {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  business_id: string;

  @Column('uuid')
  store_id: string;

  @Column('uuid')
  listing_id: string;

  @Column('bigint')
  product_id: string;

  @Column('char', { length: 64 })
  combination_key: string;

  @Column('smallint')
  position: number;

  @Column('boolean', { default: true })
  is_active: boolean;

  @Column('integer', { nullable: true })
  weight_grams: number | null;

  @Column('integer', { nullable: true })
  length_mm: number | null;

  @Column('integer', { nullable: true })
  width_mm: number | null;

  @Column('integer', { nullable: true })
  height_mm: number | null;

  @Column('timestamptz', { nullable: true })
  archived_at: Date | null;

  @ManyToOne(() => EcommerceListing, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn([
    {
      name: 'business_id',
      referencedColumnName: 'business_id',
      foreignKeyConstraintName: 'fk_ecommerce_variants_listing',
    },
    { name: 'store_id', referencedColumnName: 'store_id' },
    { name: 'listing_id', referencedColumnName: 'id' },
  ])
  listing: Relation<EcommerceListing>;

  @ManyToOne(() => Product, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn([
    {
      name: 'business_id',
      referencedColumnName: 'business_id',
      foreignKeyConstraintName: 'fk_ecommerce_variants_product',
    },
    { name: 'product_id', referencedColumnName: 'id' },
  ])
  product: Relation<Product>;
}
