import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateEcommerceReferenceDemoScenarios1794390000000 implements MigrationInterface {
  name = 'CreateEcommerceReferenceDemoScenarios1794390000000';

  async up(runner: QueryRunner): Promise<void> {
    // Follow the Core writer lock order before provisioning the default navigation row.
    await runner.query("SET LOCAL lock_timeout = '2s'");
    await runner.query(
      'LOCK TABLE actions, auth_sessions, module_groups, modules, role_actions, roles, user_modules, user_roles, users IN SHARE ROW EXCLUSIVE MODE',
    );
    await runner.query(`
      CREATE TABLE ecommerce_reference_demo_scenarios (
        actor_id bigint NOT NULL CHECK (actor_id > 0),
        version bigint NOT NULL CHECK (version > 0),
        request_key uuid NOT NULL,
        scope varchar(24) NOT NULL CHECK (scope = 'settings_demo'),
        kind varchar(24) NOT NULL CHECK (kind IN (
          'normal','maintenance','system_error','payment_error','payments_disabled'
        )),
        occurred_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        CONSTRAINT pk_ecommerce_reference_demo_scenarios PRIMARY KEY (actor_id, version),
        CONSTRAINT uq_ecommerce_reference_demo_scenarios_request UNIQUE (actor_id, request_key)
      )
    `);
    await runner.query(`
      WITH created AS (
        INSERT INTO modules (module_group_id, key, link, icon, is_active, sort_order)
        SELECT settings.id, 'ecommerce_settings', '/ecommerce-settings', 'SettingsOutlined', true,
          (SELECT COALESCE(MAX(m.sort_order)::bigint, -1) + 1 FROM modules m WHERE m.module_group_id=settings.id)
        FROM module_groups settings
        WHERE settings.key='general_settings' AND NOT EXISTS (
          SELECT 1 FROM modules existing
          WHERE lower(regexp_replace(btrim(split_part(split_part(existing.link, '?', 1), '#', 1)), '^/+|/+$', '', 'g'))
            ='ecommerce-settings'
        )
        ON CONFLICT (key) DO NOTHING RETURNING id
      )
      INSERT INTO translations (source_entity, source_id, source_key, locale, value, is_active)
      SELECT 'modules', created.id::text, 'key', localization.locale, localization.value, true
      FROM created CROSS JOIN (VALUES ('es', 'Ecommerce'), ('en', 'Ecommerce')) localization(locale,value)
    `);
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query('LOCK TABLE ecommerce_reference_demo_scenarios IN ACCESS EXCLUSIVE MODE');
    const [row]: Array<{ exists: boolean }> = await runner.query(
      'SELECT EXISTS (SELECT 1 FROM ecommerce_reference_demo_scenarios)',
    );
    if (row?.exists !== false) throw new Error('ecommerce:reference_scenario_rollback_would_remove_audit');
    await runner.query('DROP TABLE ecommerce_reference_demo_scenarios');
    // Navigation identities and later operator edits belong to the Core modules catalogue.
  }
}
