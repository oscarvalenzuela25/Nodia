import {
  Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn,
  Unique, type Relation,
} from 'typeorm';
import { EcommerceStore } from './ecommerce-store.entity.js';

@Entity('ecommerce_categories')
@Unique('uq_ecommerce_categories_scope', ['business_id', 'store_id', 'id'])
@Unique('uq_ecommerce_categories_slug', ['business_id', 'store_id', 'slug'])
@Index('idx_ecommerce_categories_activity', ['business_id', 'store_id', 'is_active', 'id'])
export class EcommerceCategory {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  business_id: string;

  @Column('uuid')
  store_id: string;

  @Column('varchar', { length: 120 })
  name: string;

  @Column('varchar', { length: 120 })
  slug: string;

  @Column('boolean', { default: true })
  is_active: boolean;

  @Column('bigint', { default: 1 })
  version: string;

  @Column('varchar', { length: 250, nullable: true })
  status_reason: string | null;

  @Column('timestamptz', { default: () => 'clock_timestamp()' })
  created_at: Date;

  @Column('timestamptz', { default: () => 'clock_timestamp()' })
  updated_at: Date;

  @Column('bigint')
  created_by: string;

  @Column('bigint')
  updated_by: string;

  @ManyToOne(() => EcommerceStore, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn([
    { name: 'business_id', referencedColumnName: 'business_id', foreignKeyConstraintName: 'fk_ecommerce_categories_store' },
    { name: 'store_id', referencedColumnName: 'id' },
  ])
  store: Relation<EcommerceStore>;
}
