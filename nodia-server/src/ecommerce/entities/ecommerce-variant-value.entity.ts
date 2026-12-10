import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn, type Relation } from 'typeorm';
import { EcommerceOptionValue } from './ecommerce-option-value.entity.js';
import { EcommerceVariant } from './ecommerce-variant.entity.js';

@Entity('ecommerce_variant_values')
export class EcommerceVariantValue {
  @Column('uuid')
  business_id: string;

  @Column('uuid')
  store_id: string;

  @Column('uuid')
  listing_id: string;

  @PrimaryColumn('uuid')
  variant_id: string;

  @PrimaryColumn('uuid')
  option_id: string;

  @Column('uuid')
  option_value_id: string;

  @ManyToOne(() => EcommerceVariant, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn([
    {
      name: 'business_id',
      referencedColumnName: 'business_id',
      foreignKeyConstraintName: 'fk_ecommerce_variant_values_variant',
    },
    { name: 'store_id', referencedColumnName: 'store_id' },
    { name: 'listing_id', referencedColumnName: 'listing_id' },
    { name: 'variant_id', referencedColumnName: 'id' },
  ])
  variant: Relation<EcommerceVariant>;

  @ManyToOne(() => EcommerceOptionValue, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn([
    {
      name: 'business_id',
      referencedColumnName: 'business_id',
      foreignKeyConstraintName: 'fk_ecommerce_variant_values_value',
    },
    { name: 'store_id', referencedColumnName: 'store_id' },
    { name: 'listing_id', referencedColumnName: 'listing_id' },
    { name: 'option_id', referencedColumnName: 'option_id' },
    { name: 'option_value_id', referencedColumnName: 'id' },
  ])
  optionValue: Relation<EcommerceOptionValue>;
}
