import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddProductImageGallery1794220000000 implements MigrationInterface {
  name = 'AddProductImageGallery1794220000000';

  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`ALTER TABLE product_images
      ADD COLUMN gallery_position smallint, ADD COLUMN cover_removal_version integer,
      ADD COLUMN upload_purpose varchar(12) NOT NULL DEFAULT 'cover'`);
    await runner.query(`UPDATE product_images SET gallery_position=1
      WHERE is_current AND status='ready' AND product_id IS NOT NULL`);
    await runner.query(`ALTER TABLE product_images
      ADD CONSTRAINT ck_product_images_purpose CHECK(upload_purpose IN ('cover','gallery')),
      ADD CONSTRAINT ck_product_images_gallery_position CHECK(gallery_position IS NULL OR
        (gallery_position BETWEEN 1 AND 10 AND status='ready' AND product_id IS NOT NULL)),
      ADD CONSTRAINT ck_product_images_gallery_cover CHECK(is_current=coalesce(gallery_position=1,false))`);
    await runner.query(`CREATE UNIQUE INDEX uq_product_images_gallery_position
      ON product_images(product_id,gallery_position) WHERE gallery_position IS NOT NULL`);
    await runner.query('DROP INDEX idx_product_images_cleanup');
    await runner.query(`CREATE INDEX idx_product_images_cleanup
      ON product_images(retry_after,id) WHERE gallery_position IS NULL`);
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query('LOCK TABLE product_images IN ACCESS EXCLUSIVE MODE');
    const [row]: { present: boolean }[] = await runner.query(`SELECT EXISTS(
      SELECT 1 FROM product_images WHERE gallery_position>1 OR upload_purpose='gallery'
    ) AS present`);
    if (row?.present !== false)
      throw new Error('product:rollback_would_lose_gallery_data');
    await runner.query('DROP INDEX idx_product_images_cleanup');
    await runner.query(`CREATE INDEX idx_product_images_cleanup
      ON product_images(retry_after,id) WHERE NOT is_current`);
    await runner.query('DROP INDEX uq_product_images_gallery_position');
    await runner.query(`ALTER TABLE product_images
      DROP CONSTRAINT ck_product_images_gallery_cover,
      DROP CONSTRAINT ck_product_images_gallery_position,
      DROP CONSTRAINT ck_product_images_purpose,
      DROP COLUMN gallery_position,
      DROP COLUMN cover_removal_version,
      DROP COLUMN upload_purpose`);
  }
}
