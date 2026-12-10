import { Check, Column, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn, type Relation } from 'typeorm';
import { EcommerceCatalogPublication } from './ecommerce-catalog-publication.entity.js';
import { EcommerceMediaDerivative } from './ecommerce-media-derivative.entity.js';

@Entity('ecommerce_publication_media')
@Index('idx_ecommerce_publication_media_derivative', ['store_id', 'derivative_id', 'publication_id'])
@Check('ck_ecommerce_publication_media_order', 'position BETWEEN 1 AND 10')
@Check('ck_ecommerce_publication_media_alt', "alt_text ~ '[^[:space:]]' AND alt_text !~ '[[:cntrl:]]'")
export class EcommercePublicationMedia {
  @Column('uuid')
  business_id: string;

  @Column('uuid')
  store_id: string;

  @Column('uuid')
  listing_id: string;

  @PrimaryColumn('uuid')
  publication_id: string;

  @Column('uuid')
  derivative_id: string;

  @PrimaryColumn('smallint')
  position: number;

  @PrimaryColumn('varchar', { length: 40 })
  rendition: string;

  @Column('varchar', { length: 180 })
  alt_text: string;

  @ManyToOne(() => EcommerceCatalogPublication, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn([
    { name: 'business_id', referencedColumnName: 'business_id', foreignKeyConstraintName: 'fk_ecommerce_publication_media_publication' },
    { name: 'store_id', referencedColumnName: 'store_id' },
    { name: 'listing_id', referencedColumnName: 'listing_id' },
    { name: 'publication_id', referencedColumnName: 'id' },
  ])
  publication: Relation<EcommerceCatalogPublication>;

  @ManyToOne(() => EcommerceMediaDerivative, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn([
    { name: 'business_id', referencedColumnName: 'business_id', foreignKeyConstraintName: 'fk_ecommerce_publication_media_derivative' },
    { name: 'store_id', referencedColumnName: 'store_id' },
    { name: 'listing_id', referencedColumnName: 'listing_id' },
    { name: 'derivative_id', referencedColumnName: 'id' },
    { name: 'rendition', referencedColumnName: 'rendition' },
  ])
  derivative: Relation<EcommerceMediaDerivative>;
}
