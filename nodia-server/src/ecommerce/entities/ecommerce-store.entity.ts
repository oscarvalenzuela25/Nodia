import {
  Check,
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  type Relation,
} from 'typeorm';
import { Business } from '../../business/entities/business.entity.js';

@Entity('ecommerce_stores')
@Unique('uq_ecommerce_stores_business', ['business_id'])
@Unique('uq_ecommerce_stores_business_id', ['business_id', 'id'])
@Check('ck_ecommerce_stores_display_name', "display_name ~ '[^[:space:]]'")
export class EcommerceStore {
  @PrimaryGeneratedColumn('uuid', {
    primaryKeyConstraintName: 'pk_ecommerce_stores',
  })
  id: string;

  @Column('uuid')
  business_id: string;

  @Column('varchar', { length: 120 })
  display_name: string;

  @Column('timestamptz', { default: () => 'clock_timestamp()' })
  created_at: Date;

  @Column('timestamptz', { default: () => 'clock_timestamp()' })
  updated_at: Date;

  @ManyToOne(() => Business, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'business_id',
    foreignKeyConstraintName: 'fk_ecommerce_stores_business',
  })
  business: Relation<Business>;
}
