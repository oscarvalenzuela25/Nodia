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
@Check('ck_ecommerce_stores_state', "state IN ('draft', 'active', 'paused', 'retired')")
export class EcommerceStore {
  @PrimaryGeneratedColumn('uuid', {
    primaryKeyConstraintName: 'pk_ecommerce_stores',
  })
  id: string;

  @Column('uuid')
  business_id: string;

  @Column('varchar', { length: 120 })
  display_name: string;

  @Column('varchar', { length: 10, default: 'draft' })
  state: 'draft' | 'active' | 'paused' | 'retired';

  @Column('bigint', { default: 1 })
  version: string;

  @Column('varchar', { length: 16, nullable: true })
  default_locale: string | null;

  @Column('char', { length: 3, nullable: true })
  base_currency: string | null;

  @Column('varchar', { length: 64, nullable: true })
  time_zone: string | null;

  @Column('varchar', { length: 40, nullable: true })
  template_key: string | null;

  @Column('integer', { nullable: true })
  template_version: number | null;

  @Column('bigint', { nullable: true })
  created_by: string | null;

  @Column('bigint', { nullable: true })
  updated_by: string | null;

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
