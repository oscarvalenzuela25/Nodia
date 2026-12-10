import { Check, Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique, type Relation } from 'typeorm';
import { EcommerceListingMedia } from './ecommerce-listing-media.entity.js';

@Entity('ecommerce_media_derivatives')
@Unique('uq_ecommerce_media_derivatives_scope', ['business_id', 'store_id', 'listing_id', 'id', 'rendition'])
@Unique('uq_ecommerce_media_derivatives_content', ['media_id', 'rendition', 'sha256'])
@Check('ck_ecommerce_media_derivatives_metadata', "sha256 ~ '^[0-9a-f]{64}$' AND byte_size > 0 AND width > 0 AND height > 0")
@Check('ck_ecommerce_media_derivatives_state', "state IN ('pending', 'ready', 'retiring', 'retired')")
export class EcommerceMediaDerivative {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  business_id: string;

  @Column('uuid')
  store_id: string;

  @Column('uuid')
  listing_id: string;

  @Column('uuid')
  media_id: string;

  @Column('varchar', { length: 40 })
  rendition: string;

  @Column('varchar', { length: 255, unique: true })
  object_key: string;

  @Column('char', { length: 64 })
  sha256: string;

  @Column('varchar', { length: 80 })
  mime_type: string;

  @Column('integer')
  byte_size: number;

  @Column('integer')
  width: number;

  @Column('integer')
  height: number;

  @Column('varchar', { length: 16, default: 'pending' })
  state: 'pending' | 'ready' | 'retiring' | 'retired';

  @Column('timestamptz', { default: () => 'clock_timestamp()' })
  created_at: Date;

  @Column('timestamptz', { default: () => 'clock_timestamp()' })
  updated_at: Date;

  @ManyToOne(() => EcommerceListingMedia, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn([
    { name: 'business_id', referencedColumnName: 'business_id', foreignKeyConstraintName: 'fk_ecommerce_media_derivatives_media' },
    { name: 'store_id', referencedColumnName: 'store_id' },
    { name: 'listing_id', referencedColumnName: 'listing_id' },
    { name: 'media_id', referencedColumnName: 'id' },
  ])
  media: Relation<EcommerceListingMedia>;
}
