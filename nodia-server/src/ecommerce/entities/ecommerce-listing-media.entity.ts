import { Check, Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique, type Relation } from 'typeorm';
import { ProductImage } from '../../product-image/entities/product-image.entity.js';
import { User } from '../../user/entities/user.entity.js';
import { EcommerceListing } from './ecommerce-listing.entity.js';

@Entity('ecommerce_listing_media')
@Unique('uq_ecommerce_listing_media_scope', ['business_id', 'store_id', 'listing_id', 'id'])
@Index('idx_ecommerce_listing_media_product_image', ['business_id', 'product_image_id'], { where: 'product_image_id IS NOT NULL' })
@Index('idx_ecommerce_listing_media_preparation', ['retry_after', 'id'], { where: "state IN ('pending', 'uploaded')" })
@Index('idx_ecommerce_listing_media_expiry', ['expires_at', 'id'])
@Check('ck_ecommerce_listing_media_source', `
  (source_type = 'owned_upload' AND private_object_key IS NOT NULL AND product_image_id IS NULL
    AND input_mime_type IS NOT NULL AND input_byte_size IS NOT NULL AND input_byte_size > 0)
  OR
  (source_type = 'product_image' AND private_object_key IS NULL AND product_image_id IS NOT NULL
    AND input_mime_type IS NULL AND input_byte_size IS NULL)
`)
@Check('ck_ecommerce_listing_media_state', "state IN ('pending', 'uploaded', 'ready', 'rejected', 'retired')")
@Check('ck_ecommerce_listing_media_metadata', `
  num_nonnulls(sha256, mime_type, byte_size, width, height) IN (0, 5)
  AND (state <> 'ready' OR sha256 IS NOT NULL)
  AND sha256 ~ '^[0-9a-f]{64}$' AND byte_size > 0 AND width > 0 AND height > 0
`)
@Check('ck_ecommerce_listing_media_lease', '(lease_token IS NULL) = (lease_until IS NULL)')
export class EcommerceListingMedia {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  business_id: string;

  @Column('uuid')
  store_id: string;

  @Column('uuid')
  listing_id: string;

  @Column('varchar', { length: 16 })
  source_type: 'owned_upload' | 'product_image';

  @Column('varchar', { length: 255, nullable: true, unique: true })
  private_object_key: string | null;

  @Column('uuid', { nullable: true })
  product_image_id: string | null;

  @Column('varchar', { length: 80, nullable: true })
  input_mime_type: string | null;

  @Column('integer', { nullable: true })
  input_byte_size: number | null;

  @Column('char', { length: 64, nullable: true })
  sha256: string | null;

  @Column('varchar', { length: 80, nullable: true })
  mime_type: string | null;

  @Column('integer', { nullable: true })
  byte_size: number | null;

  @Column('integer', { nullable: true })
  width: number | null;

  @Column('integer', { nullable: true })
  height: number | null;

  @Column('varchar', { length: 180, nullable: true })
  alt_text: string | null;

  @Column('varchar', { length: 16, default: 'pending' })
  state: 'pending' | 'uploaded' | 'ready' | 'rejected' | 'retired';

  @Column('timestamptz')
  expires_at: Date;

  @Column('bigint')
  actor_id: string;

  @Column('uuid', { nullable: true })
  lease_token: string | null;

  @Column('timestamptz', { nullable: true })
  lease_until: Date | null;

  @Column('timestamptz', { default: () => 'clock_timestamp()' })
  retry_after: Date;

  @Column('varchar', { length: 64, nullable: true })
  error_code: string | null;

  @Column('timestamptz', { default: () => 'clock_timestamp()' })
  created_at: Date;

  @Column('timestamptz', { default: () => 'clock_timestamp()' })
  updated_at: Date;

  @ManyToOne(() => EcommerceListing, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn([
    { name: 'business_id', referencedColumnName: 'business_id', foreignKeyConstraintName: 'fk_ecommerce_listing_media_listing' },
    { name: 'store_id', referencedColumnName: 'store_id' },
    { name: 'listing_id', referencedColumnName: 'id' },
  ])
  listing: Relation<EcommerceListing>;

  @ManyToOne(() => ProductImage, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn([
    { name: 'business_id', referencedColumnName: 'business_id', foreignKeyConstraintName: 'fk_ecommerce_listing_media_product_image' },
    { name: 'product_image_id', referencedColumnName: 'id' },
  ])
  productImage: Relation<ProductImage> | null;

  @ManyToOne(() => User, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn([
    { name: 'actor_id', referencedColumnName: 'id', foreignKeyConstraintName: 'ecommerce_listing_media_actor_id_fkey' },
  ])
  actor: Relation<User>;
}
