import { Check, Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique, type Relation } from 'typeorm';
import { User } from '../../user/entities/user.entity.js';
import { EcommerceListing } from './ecommerce-listing.entity.js';

@Entity('ecommerce_catalog_publications')
@Unique('uq_ecommerce_catalog_publications_scope', ['business_id', 'store_id', 'listing_id', 'id'])
@Unique('uq_ecommerce_catalog_publications_slug_scope', ['business_id', 'store_id', 'listing_id', 'id', 'public_slug'])
@Unique('uq_ecommerce_catalog_publications_revision', ['listing_id', 'revision'])
@Check('ck_ecommerce_catalog_publications_version', 'listing_version > 0 AND revision > 0 AND snapshot_schema > 0')
@Check('ck_ecommerce_catalog_publications_slug', `public_slug COLLATE "C" ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`)
@Check('ck_ecommerce_catalog_publications_snapshot', "jsonb_typeof(snapshot) = 'object'")
export class EcommerceCatalogPublication {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  business_id: string;

  @Column('uuid')
  store_id: string;

  @Column('uuid')
  listing_id: string;

  @Column('bigint')
  listing_version: string;

  @Column('bigint')
  revision: string;

  @Column('varchar', { length: 96 })
  public_slug: string;

  @Column('smallint')
  snapshot_schema: number;

  @Column('jsonb')
  snapshot: unknown;

  @Column('bigint')
  created_by: string;

  @Column('timestamptz', { default: () => 'clock_timestamp()' })
  created_at: Date;

  @ManyToOne(() => EcommerceListing, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn([
    { name: 'business_id', referencedColumnName: 'business_id', foreignKeyConstraintName: 'fk_ecommerce_catalog_publications_listing' },
    { name: 'store_id', referencedColumnName: 'store_id' },
    { name: 'listing_id', referencedColumnName: 'id' },
  ])
  listing: Relation<EcommerceListing>;

  @ManyToOne(() => User, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn([
    { name: 'created_by', referencedColumnName: 'id', foreignKeyConstraintName: 'ecommerce_catalog_publications_created_by_fkey' },
  ])
  createdBy: Relation<User>;
}
