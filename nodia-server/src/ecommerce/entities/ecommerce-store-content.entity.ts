import {
  Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique,
  type Relation,
} from 'typeorm';
import type { EcommerceAppearanceDto, EcommerceSectionsDto } from '../dto/ecommerce-content.dto.js';
import { EcommerceStore } from './ecommerce-store.entity.js';

@Entity('ecommerce_store_content_revisions')
@Unique('uq_ecommerce_store_content_draft', ['business_id', 'store_id'])
export class EcommerceStoreContent {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  business_id: string;

  @Column('uuid')
  store_id: string;

  @Column('bigint', { default: 1 })
  version: string;

  @Column('varchar', { length: 40 })
  template_key: string;

  @Column('integer')
  template_version: number;

  @Column('jsonb')
  sections: EcommerceSectionsDto & { appearance?: EcommerceAppearanceDto };

  @Column('timestamptz', { default: () => 'clock_timestamp()' })
  created_at: Date;

  @Column('timestamptz', { default: () => 'clock_timestamp()' })
  updated_at: Date;

  @Column('bigint')
  updated_by: string;

  @ManyToOne(() => EcommerceStore, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn([
    { name: 'business_id', referencedColumnName: 'business_id', foreignKeyConstraintName: 'fk_ecommerce_store_content_store' },
    { name: 'store_id', referencedColumnName: 'id' },
  ])
  store: Relation<EcommerceStore>;
}
