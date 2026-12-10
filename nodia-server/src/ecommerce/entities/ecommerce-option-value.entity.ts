import {
  Check, Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique, type Relation,
} from 'typeorm';
import { EcommerceListingOption } from './ecommerce-listing-option.entity.js';

@Entity('ecommerce_option_values')
@Unique('uq_ecommerce_option_values_scope', ['business_id', 'store_id', 'listing_id', 'option_id', 'id'])
@Index('uq_ecommerce_option_values_label', ['option_id', 'normalized_value'], {
  unique: true,
  where: 'archived_at IS NULL',
})
@Index('uq_ecommerce_option_values_position', ['option_id', 'position'], {
  unique: true,
  where: 'archived_at IS NULL',
})
@Check('ck_ecommerce_option_values_labels', "label ~ '[^[:space:]]' AND normalized_value ~ '[^[:space:]]'")
@Check('ck_ecommerce_option_values_position', 'position > 0')
export class EcommerceOptionValue {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  business_id: string;

  @Column('uuid')
  store_id: string;

  @Column('uuid')
  listing_id: string;

  @Column('uuid')
  option_id: string;

  @Column('varchar', { length: 120 })
  label: string;

  @Column('varchar', { length: 240 })
  normalized_value: string;

  @Column('smallint')
  position: number;

  @Column('timestamptz', { nullable: true })
  archived_at: Date | null;

  @ManyToOne(() => EcommerceListingOption, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn([
    {
      name: 'business_id',
      referencedColumnName: 'business_id',
      foreignKeyConstraintName: 'fk_ecommerce_option_values_option',
    },
    { name: 'store_id', referencedColumnName: 'store_id' },
    { name: 'listing_id', referencedColumnName: 'listing_id' },
    { name: 'option_id', referencedColumnName: 'id' },
  ])
  option: Relation<EcommerceListingOption>;
}
