import type { MigrationInterface, QueryRunner } from 'typeorm';

export class SeedModuleDescriptions1794620000000 implements MigrationInterface {
  name = 'SeedModuleDescriptions1794620000000';

  async up(runner: QueryRunner): Promise<void> {
    await runner.query("SET LOCAL lock_timeout = '2s'");
    await runner.query('LOCK TABLE modules IN SHARE MODE');
    await runner.query(`
      INSERT INTO translations (source_entity, source_id, source_key, locale, value, is_active)
      SELECT 'modules', module.id::text, 'description', localized.locale, localized.value, true
      FROM modules module
      JOIN (VALUES
        ('users', 'Podrás gestionar a tus usuarios a tu antojo.', 'Manage your users as you please.'),
        ('roles', 'Define permisos y accesos para cada tipo de rol.', 'Define permissions and access for each role type.'),
        ('actions', 'Gestiona los permisos y accesos de acciones del sistema.', 'Manage system action permissions and access.'),
        ('modules', 'Configura y personaliza los módulos activos en tu plataforma.', 'Configure and customize active modules in your platform.'),
        ('resources', 'Administra los recursos globales del sistema de forma eficiente.', 'Efficiently manage global system resources.')
      ) AS defaults(key, es, en) ON translate(lower(module.key), '-', '_') = defaults.key
      CROSS JOIN LATERAL (VALUES ('es', defaults.es), ('en', defaults.en)) AS localized(locale, value)
      WHERE NOT EXISTS (
        SELECT 1
        FROM translations previous
        WHERE previous.source_entity = 'modules'
          AND previous.source_id = module.id::text
          AND (
            previous.source_key = 'description'
            OR (
              previous.source_key = 'comment'
              AND previous.locale IN ('es', 'en')
              AND previous.value ~ '[^[:space:]]'
            )
          )
      )
      ON CONFLICT (source_entity, source_id, source_key, locale) DO NOTHING
    `);
  }

  async down(): Promise<void> {
    // Descriptions may have been edited after the backfill and remain valid catalogue data.
  }
}
