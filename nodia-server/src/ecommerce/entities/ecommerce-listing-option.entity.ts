import {
  Check, Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique, type Relation,
} from 'typeorm';
import { EcommerceListing } from './ecommerce-listing.entity.js';

@Entity('ecommerce_listing_options')
@Unique('uq_ecommerce_listing_options_scope', ['business_id', 'store_id', 'listing_id', 'id'])
@Index('uq_ecommerce_listing_options_name', ['listing_id', 'normalized_name'], {
  unique: true,
  where: 'archived_at IS NULL',
})
@Index('uq_ecommerce_listing_options_position', ['listing_id', 'position'], {
  unique: true,
  where: 'archived_at IS NULL',
})
@Check('ck_ecommerce_listing_options_names', "name ~ '[^[:space:]]' AND normalized_name ~ '[^[:space:]]'")
@Check('ck_ecommerce_listing_options_position', 'position > 0')
export class EcommerceListingOption {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  business_id: string;

  @Column('uuid')
  store_id: string;

  @Column('uuid')
  listing_id: string;

  @Column('varchar', { length: 120 })
  name: string;

  @Column('varchar', { length: 240 })
  normalized_name: string;

  @Column('smallint')
  position: number;

  @Column('timestamptz', { nullable: true })
  archived_at: Date | null;

  @ManyToOne(() => EcommerceListing, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn([
    {
      name: 'business_id',
      referencedColumnName: 'business_id',
      foreignKeyConstraintName: 'fk_ecommerce_listing_options_listing',
    },
    { name: 'store_id', referencedColumnName: 'store_id' },
    { name: 'listing_id', referencedColumnName: 'id' },
  ])
  listing: Relation<EcommerceListing>;
}
