import type { MigrationInterface, QueryRunner } from 'typeorm';

const translationVersion = 'cv-linkedin-translation/1';
const translating = `prompt_version='${translationVersion}'`;
const source = `(linkedin_input->'source')`;
const result = `(linkedin_result->'translation')`;
const sourceLink = `(${source}->'about_link')`;
const resultLink = `(${result}->'about_link')`;

const historicalResult = `
  (linkedin_result-'value')='{}'::jsonb
  AND jsonb_typeof(linkedin_result->'value')='string'
  AND length(linkedin_result->>'value') BETWEEN 1 AND
    CASE WHEN linkedin_input->>'target'='headline' THEN 220 ELSE 2600 END`;

const translationSource = `
  linkedin_input->>'target'='translation'
  AND linkedin_input->>'sourceLanguage' IN ('es','en')
  AND linkedin_input->>'sourceLanguage'<>language
  AND jsonb_typeof(linkedin_input->'contentRevision')='number'
  AND linkedin_input->>'baseDraftSha256' ~ '^[a-f0-9]{64}$'
  AND jsonb_typeof(${source})='object'
  AND ${source}<>'{}'::jsonb
  AND (${source}-ARRAY['headline','about','about_link'])='{}'::jsonb`;

const translationResult = `
  (linkedin_result-'translation')='{}'::jsonb
  AND jsonb_typeof(${result})='object'
  AND (${result}-ARRAY['headline','about','about_link'])='{}'::jsonb
  AND (${source} ? 'headline')=(${result} ? 'headline')
  AND (${source} ? 'about')=(${result} ? 'about')
  AND (${source} ? 'about_link')=(${result} ? 'about_link')
  AND (NOT (${result} ? 'headline') OR (
    jsonb_typeof(${result}->'headline')='string'
    AND length(${result}->>'headline') BETWEEN 1 AND 220
  ))
  AND (NOT (${result} ? 'about') OR (
    jsonb_typeof(${result}->'about')='string'
    AND length(${result}->>'about') BETWEEN 1 AND 2600
  ))
  AND (NOT (${result} ? 'about_link') OR (
    jsonb_typeof(${resultLink})='object'
    AND (${resultLink}-ARRAY['label','url'])='{}'::jsonb
    AND jsonb_typeof(${resultLink}->'label')='string'
    AND length(${resultLink}->>'label') BETWEEN 1 AND 80
    AND jsonb_typeof(${resultLink}->'url')='string'
    AND ${resultLink}->>'url'=${sourceLink}->>'url'
    AND length(${resultLink}->>'url') BETWEEN 1 AND 2048
    AND coalesce(length(${result}->>'about')+2,0)
      + length(${resultLink}->>'label') + 2 + length(${resultLink}->>'url') <= 2600
  ))`;

function linkedInConstraint(translations: boolean) {
  const historicalInput = `linkedin_input->>'target' IN ('headline','about')`;
  return `
    ALTER TABLE nodia_cv_generations
      DROP CONSTRAINT ck_nodia_cv_linkedin_generation,
      ADD CONSTRAINT ck_nodia_cv_linkedin_generation CHECK (
        CASE WHEN purpose_version='cv.linkedin-field.v1' THEN
          NOT qualification AND source_version IS NULL AND edit_input IS NULL
          AND profile_snapshot IS NULL AND offer_text IS NULL
          AND vacancy_title IS NULL AND vacancy_company IS NULL
          AND (state='ready')=(linkedin_result IS NOT NULL)
          AND (state<>'expired')=(linkedin_input IS NOT NULL)
          AND (linkedin_input IS NULL OR coalesce(
            jsonb_typeof(linkedin_input)='object'
            AND octet_length(linkedin_input::text)<=131072
            AND linkedin_input->>'locale'=language
            AND (${translations
              ? `CASE WHEN ${translating} THEN ${translationSource} ELSE ${historicalInput} END`
              : historicalInput}),
            false
          ))
          AND (linkedin_result IS NULL OR coalesce(
            jsonb_typeof(linkedin_result)='object'
            AND octet_length(linkedin_result::text)<=16384
            AND (${translations
              ? `CASE WHEN ${translating} THEN ${translationResult} ELSE ${historicalResult} END`
              : historicalResult}),
            false
          ))
        ELSE linkedin_input IS NULL AND linkedin_result IS NULL END
      );
  `;
}

export class AddNodiaCvLinkedInTranslations1794600000000 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(linkedInConstraint(true));
  }

  async down(runner: QueryRunner): Promise<void> {
    await runner.query(`
      LOCK TABLE nodia_cv_generations IN ACCESS EXCLUSIVE MODE;
      DO $guard$ BEGIN
        IF EXISTS(SELECT 1 FROM nodia_cv_generations WHERE ${translating}) THEN
          RAISE EXCEPTION 'Preserve Nodia CV LinkedIn translation receipts before reverting';
        END IF;
      END $guard$;
      ${linkedInConstraint(false)}
    `);
  }
}
