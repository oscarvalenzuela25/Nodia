import type { MigrationInterface, QueryRunner } from 'typeorm';

const purpose = 'cv.linkedin-field.v1';
const linkedIn = `purpose_version='${purpose}'`;
const draft = `(state='ready')=(draft IS NOT NULL)`;
const review = `
  review IS NOT NULL AND jsonb_typeof(review)='object'
    AND octet_length(review::text)<=196608 AND review_revision IS NOT NULL
    AND (
      (review_revision=1 AND review_updated_by_actor_id IS NULL)
      OR
      (review_revision>1 AND review_updated_by_actor_id IS NOT NULL AND review_updated_by_actor_id=owner_user_id)
    )`;
const noReview = `review IS NULL AND review_revision IS NULL AND review_updated_by_actor_id IS NULL`;

const teacherDescriptor = `(owner_kind='teacher' AND selection_snapshot->>'mode'='agentic'
  AND jsonb_typeof(agentic_transport_descriptor)='object'
  AND octet_length(agentic_transport_descriptor::text)<=16384
  AND agentic_transport_descriptor->>'provider' IN ('openai','gemini')
  AND agentic_transport_descriptor->'reference'->>'operation_id'=id::text
  AND agentic_transport_descriptor->'reference'->>'session_id'=teacher_session_id::text
  AND agentic_transport_descriptor->'reference'->>'job_id'=teacher_job_id::text
  AND agentic_transport_descriptor->'reference'->>'attempt_id'=teacher_attempt_id::text
  AND agentic_transport_descriptor->'reference'->>'actor_id'=actor_id::text
  AND agentic_transport_descriptor->'reference'->>'connection_id'=connection_id::text
  AND agentic_transport_descriptor->'reference'->>'contract'='teacher-agentic-text/1'
  AND agentic_transport_descriptor->'reference'->>'resource_key'=resource_key
  AND agentic_transport_descriptor->'reference'->>'configuration_generation'=configuration_generation
  AND agentic_transport_descriptor->'reference'->>'session_generation'=session_generation
  AND agentic_transport_descriptor->'reference'->>'model_id'=selection_snapshot->>'model_id'
  AND (agentic_transport_descriptor->'reference' ? 'effort_id')
  AND (agentic_transport_descriptor->'reference'->>'effort_id' IS NOT DISTINCT FROM selection_snapshot->>'effort_id')
  AND agentic_transport_descriptor->'reference'->>'request_hash' ~ '^[0-9a-f]{64}$')`;

const uuid = '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$';
const hash = '^[0-9a-f]{64}$';

const codexResource = `(agentic_transport_descriptor->>'provider'='openai'
  AND resource_key ~ '^codex-profile:[0-9a-f]{64}$')`;
const geminiResource = `(agentic_transport_descriptor->>'provider'='gemini'
  AND resource_key ~ '^gemini-profile:[0-9a-f]{64}$')`;
const cvDescriptor = (
  linkedin: boolean,
) => `(owner_kind='cv' AND selection_snapshot->>'mode'='agentic'
  AND jsonb_typeof(agentic_transport_descriptor)='object'
  AND octet_length(agentic_transport_descriptor::text)<=4096
  AND agentic_transport_descriptor->>'contract'='cv-agentic-text/1'
  AND agentic_transport_descriptor->>'owner_kind'='cv'
  AND (${codexResource} OR ${geminiResource})
  AND agentic_transport_descriptor->>'mode'='agentic'
  AND agentic_transport_descriptor->>'generation_id'=cv_generation_id::text
  AND agentic_transport_descriptor->>'attempt_id' ~ '${uuid}'
  AND agentic_transport_descriptor->>'profile_id' ~ '${uuid}'
  AND agentic_transport_descriptor->>'profile_revision' ~ '^[1-9][0-9]{0,9}$'
  AND agentic_transport_descriptor->>'actor_id'=actor_id::text
  AND agentic_transport_descriptor->>'connection_id'=connection_id::text
  AND agentic_transport_descriptor->>'model_id'=selection_snapshot->>'model_id'
  AND (agentic_transport_descriptor ? 'effort_id')
  AND (agentic_transport_descriptor->>'effort_id' IS NOT DISTINCT FROM selection_snapshot->>'effort_id')
  AND agentic_transport_descriptor->>'resource_key'=resource_key
  AND agentic_transport_descriptor->>'configuration_generation'=configuration_generation
  AND configuration_generation ~ '${hash}'
  AND agentic_transport_descriptor->>'session_generation'=session_generation
  AND session_generation ~ '^[0-9a-f]{32}$'
  AND agentic_transport_descriptor->>'payload_hash' ~ '${hash}'
  AND agentic_transport_descriptor->>'policy_hash' ~ '${hash}'
  AND agentic_transport_descriptor->>'runtime_hash' ~ '${hash}'
  AND ((agentic_transport_descriptor->>'purpose_version'='cv_tailoring'
    AND agentic_transport_descriptor->>'prompt_version'='cv-tailoring/1')${linkedin ? `
    OR (agentic_transport_descriptor->>'purpose_version'='${purpose}'
      AND agentic_transport_descriptor->>'prompt_version'='cv-linkedin-field/1')` : ''})
  AND agentic_transport_descriptor->'schema_version'='1'::jsonb
  AND agentic_transport_descriptor->>'policy_version'='cv-agentic-text-policy/1')`;

function cvAgenticDescriptorConstraint(linkedin: boolean) {
  return `
    ALTER TABLE ai_generation_operations
      DROP CONSTRAINT ck_generation_agentic_descriptor,
      ADD CONSTRAINT ck_generation_agentic_descriptor CHECK (
        agentic_transport_descriptor IS NULL OR coalesce(
          ${teacherDescriptor} OR ${cvDescriptor(linkedin)}, false
        )
      );`;
}

export class AddNodiaCvLinkedInGenerations1794590000000 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      ALTER TABLE nodia_cv_generations
        DROP CONSTRAINT nodia_cv_generations_check,
        DROP CONSTRAINT ck_nodia_cv_draft_review,
        ADD COLUMN linkedin_input jsonb,
        ADD COLUMN linkedin_result jsonb,
        ADD CONSTRAINT ck_nodia_cv_generation_draft CHECK (
          (state='ready' AND NOT (${linkedIn}))=(draft IS NOT NULL)
        ),
        ADD CONSTRAINT ck_nodia_cv_draft_review CHECK (
          ((state<>'ready' OR ${linkedIn}) AND ${noReview})
          OR (state='ready' AND NOT (${linkedIn}) AND ${review})
        ),
        ADD CONSTRAINT ck_nodia_cv_linkedin_generation CHECK (
          CASE WHEN ${linkedIn} THEN
            NOT qualification AND source_version IS NULL AND edit_input IS NULL
            AND profile_snapshot IS NULL AND offer_text IS NULL
            AND vacancy_title IS NULL AND vacancy_company IS NULL
            AND (state='ready')=(linkedin_result IS NOT NULL)
            AND (state<>'expired')=(linkedin_input IS NOT NULL)
            AND (
              linkedin_input IS NULL OR coalesce(
                jsonb_typeof(linkedin_input)='object'
                AND octet_length(linkedin_input::text)<=131072
                AND linkedin_input->>'locale'=language
                AND linkedin_input->>'target' IN ('headline','about'), false
              )
            )
            AND (
              linkedin_result IS NULL OR coalesce(
                jsonb_typeof(linkedin_result)='object'
                AND octet_length(linkedin_result::text)<=16384
                AND (linkedin_result-'value')='{}'::jsonb
                AND jsonb_typeof(linkedin_result->'value')='string'
                AND length(linkedin_result->>'value') BETWEEN 1 AND
                  CASE WHEN linkedin_input->>'target'='headline' THEN 220 ELSE 2600 END,
                false
              )
            )
          ELSE linkedin_input IS NULL AND linkedin_result IS NULL END
        );
      CREATE UNIQUE INDEX ux_nodia_cv_linkedin_inflight
        ON nodia_cv_generations(owner_user_id,profile_id)
        WHERE ${linkedIn} AND state IN ('queued','running');
      ${cvAgenticDescriptorConstraint(true)}
    `);
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query(`
      LOCK TABLE nodia_cv_generations, ai_generation_operations IN ACCESS EXCLUSIVE MODE;
      DO $guard$ BEGIN
        IF EXISTS(SELECT 1 FROM nodia_cv_generations WHERE ${linkedIn}) THEN
          RAISE EXCEPTION 'Preserve Nodia CV LinkedIn generation receipts before reverting';
        END IF;
      END $guard$;
      DROP INDEX ux_nodia_cv_linkedin_inflight;
      ALTER TABLE nodia_cv_generations
        DROP CONSTRAINT ck_nodia_cv_linkedin_generation,
        DROP CONSTRAINT ck_nodia_cv_generation_draft,
        DROP CONSTRAINT ck_nodia_cv_draft_review,
        DROP COLUMN linkedin_input,
        DROP COLUMN linkedin_result,
        ADD CONSTRAINT nodia_cv_generations_check CHECK (${draft}),
        ADD CONSTRAINT ck_nodia_cv_draft_review CHECK (
          (state<>'ready' AND ${noReview}) OR (state='ready' AND ${review})
        );
      ${cvAgenticDescriptorConstraint(false)}
    `);
  }
}
