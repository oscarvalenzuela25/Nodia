import {
  Check, Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique, type Relation,
} from 'typeorm';
import { EcommerceStore } from './ecommerce-store.entity.js';

@Entity('ecommerce_listings')
@Unique('uq_ecommerce_listings_scope', ['business_id', 'store_id', 'id'])
@Unique('uq_ecommerce_listings_slug', ['store_id', 'slug'])
@Check('ck_ecommerce_listings_slug', `slug COLLATE "C" ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`)
@Check('ck_ecommerce_listings_title', "title ~ '[^[:space:]]'")
@Check(
  'ck_ecommerce_listings_description',
  'char_length(description_markdown) <= 12000 AND octet_length(description_markdown) <= 48000',
)
@Check('ck_ecommerce_listings_version', 'version > 0')
export class EcommerceListing {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  business_id: string;

  @Column('uuid')
  store_id: string;

  @Column('varchar', { length: 96 })
  slug: string;

  @Column('varchar', { length: 160 })
  title: string;

  @Column('varchar', { length: 360, nullable: true })
  summary: string | null;

  @Column('text', { nullable: true })
  description_markdown: string | null;

  @Column('varchar', { length: 70, nullable: true })
  seo_title: string | null;

  @Column('varchar', { length: 160, nullable: true })
  seo_description: string | null;

  @Column('bigint', { default: 1 })
  version: string;

  @Column('timestamptz', { nullable: true })
  archived_at: Date | null;

  @Column('timestamptz', { default: () => 'clock_timestamp()' })
  created_at: Date;

  @Column('timestamptz', { default: () => 'clock_timestamp()' })
  updated_at: Date;

  @ManyToOne(() => EcommerceStore, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn([
    {
      name: 'business_id',
      referencedColumnName: 'business_id',
      foreignKeyConstraintName: 'fk_ecommerce_listings_store',
    },
    { name: 'store_id', referencedColumnName: 'id' },
  ])
  store: Relation<EcommerceStore>;
}
