import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
  type Relation,
} from 'typeorm';
import { Product } from './product.entity.js';
import type { ProductMeasurementUnit } from '../product-measurement-unit.js';
import { stockQuantityTransformer } from '../../common/utils/stock-quantity.js';
import type { ProductPriceUpdateRule } from '../product-price-update-rule.js';
import type { OcrPriceDivision } from '../ocr-confirmation-products.js';

@Entity({
  name: 'product_logs',
})
export class ProductLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index('idx_product_logs_product_id')
  @Column({ type: 'bigint' })
  product_id: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  code: string | null;

  @Column({ type: 'varchar', length: 16, default: 'unit' })
  measurement_unit: ProductMeasurementUnit;

  @Column({ type: 'varchar', length: 255 })
  name: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  alias: string | null;

  @Column({ type: 'integer' })
  cost_price: number;

  @Column({ type: 'integer' })
  cost_price_tax: number;

  @Column({ type: 'integer' })
  sale_price: number;

  @Column({ type: 'numeric', default: 0, transformer: stockQuantityTransformer })
  stock: number;

  @Column({ type: 'varchar', length: 255, nullable: true })
  barcode: string | null;

  @Column({ type: 'integer', nullable: true })
  offer_price: number | null;

  @Column({ type: 'boolean', nullable: true })
  is_offer_enabled: boolean | null;

  @Column({ type: 'boolean', nullable: true })
  has_stock: boolean | null;

  @Column({ type: 'boolean', nullable: true })
  track_stock: boolean | null;

  @Column({ type: 'boolean', nullable: true })
  allow_zero_stock_sales: boolean | null;

  @Column({ type: 'boolean', nullable: true })
  is_publish: boolean | null;

  @Column({ type: 'jsonb', nullable: true })
  price_update_rule: ProductPriceUpdateRule | null;

  @Column({ type: 'double precision', nullable: true })
  price_update_divisor: number | null;

  @Column({ type: 'jsonb', nullable: true })
  ocr_price_division: OcrPriceDivision | null;

  @Column({ type: 'double precision', nullable: true })
  ocr_stock_multiplier: number | null;

  @Column({ type: 'integer', nullable: true })
  product_version: number | null;

  @Column({ type: 'varchar', length: 40, default: 'legacy' })
  event_type: string;

  @Column({ type: 'varchar', length: 40, default: 'legacy' })
  source: string;

  @Column({ type: 'bigint', nullable: true })
  actor_id: string | null;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  changed_fields: string[];

  @Column({ type: 'uuid', nullable: true })
  image_id: string | null;

  @CreateDateColumn({ type: 'timestamp' })
  created_at: Date;

  @UpdateDateColumn({ type: 'timestamp' })
  updated_at: Date;

  @ManyToOne(() => Product, (product) => product.logs, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'product_id' })
  product: Relation<Product>;
}
