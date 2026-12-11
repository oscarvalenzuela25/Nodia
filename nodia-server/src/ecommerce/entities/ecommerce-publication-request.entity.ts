import { Check, Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique, type Relation } from 'typeorm';
import { User } from '../../user/entities/user.entity.js';
import { EcommerceCatalogPublication } from './ecommerce-catalog-publication.entity.js';
import { EcommerceListing } from './ecommerce-listing.entity.js';

@Entity('ecommerce_publication_requests')
@Unique('uq_ecommerce_publication_requests_intent', ['store_id', 'actor_id', 'listing_id', 'request_key'])
@Index('idx_ecommerce_publication_requests_listing', ['store_id', 'listing_id', 'created_at', 'id'])
@Check('ck_ecommerce_publication_requests_state', "state IN ('preparing', 'published', 'withdrawn', 'failed')")
@Check('ck_ecommerce_publication_requests_result', `
  listing_version > 0 AND catalog_revision >= 0
  AND (state <> 'published' OR publication_id IS NOT NULL)
  AND (state NOT IN ('published', 'withdrawn') OR catalog_revision IS NOT NULL)
`)
export class EcommercePublicationRequest {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  business_id: string;

  @Column('uuid')
  store_id: string;

  @Column('uuid')
  listing_id: string;

  @Column('bigint')
  actor_id: string;

  @Column('bigint')
  listing_version: string;

  @Column('uuid')
  request_key: string;

  @Column('varchar', { length: 12 })
  state: 'preparing' | 'published' | 'withdrawn' | 'failed';

  @Column('uuid', { nullable: true })
  publication_id: string | null;

  @Column('bigint', { nullable: true })
  catalog_revision: string | null;

  @Column('varchar', { length: 64, nullable: true })
  error_code: string | null;

  @Column('timestamptz', { default: () => 'clock_timestamp()' })
  created_at: Date;

  @Column('timestamptz', { default: () => 'clock_timestamp()' })
  updated_at: Date;

  @ManyToOne(() => EcommerceListing, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn([
    { name: 'business_id', referencedColumnName: 'business_id', foreignKeyConstraintName: 'fk_ecommerce_publication_requests_listing' },
    { name: 'store_id', referencedColumnName: 'store_id' },
    { name: 'listing_id', referencedColumnName: 'id' },
  ])
  listing: Relation<EcommerceListing>;

  @ManyToOne(() => EcommerceCatalogPublication, { nullable: true, onDelete: 'RESTRICT' })
  @JoinColumn([
    { name: 'business_id', referencedColumnName: 'business_id', foreignKeyConstraintName: 'fk_ecommerce_publication_requests_publication' },
    { name: 'store_id', referencedColumnName: 'store_id' },
    { name: 'listing_id', referencedColumnName: 'listing_id' },
    { name: 'publication_id', referencedColumnName: 'id' },
  ])
  publication: Relation<EcommerceCatalogPublication> | null;

  @ManyToOne(() => User, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn([
    { name: 'actor_id', referencedColumnName: 'id', foreignKeyConstraintName: 'ecommerce_publication_requests_actor_id_fkey' },
  ])
  actor: Relation<User>;
}
