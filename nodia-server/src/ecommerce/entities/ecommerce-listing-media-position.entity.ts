import { Check, Column, Entity, JoinColumn, ManyToOne, PrimaryColumn, Unique, type Relation } from 'typeorm';
import { EcommerceListingMedia } from './ecommerce-listing-media.entity.js';

@Entity('ecommerce_listing_media_positions')
@Unique('uq_ecommerce_listing_media_positions_media', ['listing_id', 'media_id'])
@Check('ck_ecommerce_listing_media_positions_order', 'position BETWEEN 1 AND 10')
@Check('ck_ecommerce_listing_media_positions_alt', "alt_text ~ '[^[:space:]]' AND alt_text !~ '[[:cntrl:]]'")
export class EcommerceListingMediaPosition {
  @Column('uuid')
  business_id: string;

  @Column('uuid')
  store_id: string;

  @PrimaryColumn('uuid')
  listing_id: string;

  @Column('uuid')
  media_id: string;

  @PrimaryColumn('smallint')
  position: number;

  @Column('varchar', { length: 180 })
  alt_text: string;

  @ManyToOne(() => EcommerceListingMedia, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn([
    { name: 'business_id', referencedColumnName: 'business_id', foreignKeyConstraintName: 'fk_ecommerce_listing_media_positions_media' },
    { name: 'store_id', referencedColumnName: 'store_id' },
    { name: 'listing_id', referencedColumnName: 'listing_id' },
    { name: 'media_id', referencedColumnName: 'id' },
  ])
  media: Relation<EcommerceListingMedia>;
}
