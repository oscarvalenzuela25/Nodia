import type { AiSelection } from '../../ai-generation/ai-selection.js';
import type { CodexProcessIdentity } from '../../common/ai/codex/codex-process-ownership.js';
import type { NodiaAiApiConfiguration } from '../../nodia-ai-adapter/api-nodia-ai-credentials.service.js';
import type { ApiExecutorOwner } from '../../nodia-ai-adapter/api-nodia-ai-runtime-owner.js';
import type {
  CvProviderDescriptor,
  CvProviderReceipt,
} from '../agentic/nodia-cv-agentic-provider.js';
import type {
  CvEvidenceSection,
  CvTailoringDraft,
  PreparedCvTailoring,
} from '../engine/index.js';
import type {
  LinkedInGenerationResult,
  LinkedInStoredInput,
  PreparedLinkedInGeneration,
} from '../engine/linkedin-generation.js';
import type {
  LinkedInStoredTranslation,
  LinkedInTranslationResult,
  PreparedLinkedInTranslation,
} from '../engine/linkedin-translation.js';
import type { NodiaCvGenerationProfileSnapshot } from './nodia-cv-profile.types.js';
import type { CvPdfTemplate } from '../pdf/nodia-cv-pdf-contract.js';

export type CvGenerationState =
  'queued' | 'running' | 'ready' | 'failed' | 'unknown' | 'expired';

export interface CvDraftReviewEvidence {
  requirement_id: string;
  source: string;
  detail: string;
}

export interface CvTechnologyAddition {
  name: string;
  status: 'confirmed' | 'study';
  source?: string;
  detail?: string;
}

export interface CvTechnologyReview {
  included: string[];
  additions: CvTechnologyAddition[];
  placements?: CvTechnologyPlacement[];
}

export interface CvTechnologyPlacement {
  name: string;
  destination_id: string;
}

export interface CvDraftReviewContent {
  included_fact_ids: string[];
  evidence: CvDraftReviewEvidence[];
  confirmed_requirement_ids?: string[];
  section_order?: CvEvidenceSection[];
  technologies?: CvTechnologyReview;
}

export interface CvDraftReview extends CvDraftReviewContent {
  revision: number;
}

export interface CvEditInput {
  base_generation_id: string;
  base_revision: number;
  instructions: string;
}

export type CvSourceVersion = {
  id: string;
  template: CvPdfTemplate;
} & CvDraftOrigin;

export type CvDraftOrigin =
  | { kind: 'profile'; offer_sha256?: never }
  | { kind?: never; offer_sha256: string };

export interface CvGenerationRow {
  id: string;
  owner_user_id: string;
  auth_session_public_id: string | null;
  profile_id: string | null;
  profile_revision: number;
  request_hash: string | null;
  request_key: string;
  state: CvGenerationState;
  language: 'es' | 'en';
  purpose_version: string;
  prompt_version: string;
  profile_snapshot: NodiaCvGenerationProfileSnapshot | null;
  offer_text: string | null;
  vacancy_title: string | null;
  vacancy_company: string | null;
  selection_snapshot: AiSelection | null;
  configuration_generation: string;
  session_generation: string;
  resource_key: string;
  scope_hash: string;
  qualification: boolean;
  draft: CvTailoringDraft | null;
  linkedin_input: LinkedInStoredInput | LinkedInStoredTranslation | null;
  linkedin_result: LinkedInGenerationResult | LinkedInTranslationResult | null;
  edit_input: CvEditInput | null;
  source_version: CvSourceVersion | null;
  review: CvDraftReviewContent | null;
  review_revision: number | null;
  error_code: string | null;
  expires_at: Date;
  created_at: Date;
}

export type PreparedCvGeneration = PreparedCvTailoring | PreparedLinkedInGeneration | PreparedLinkedInTranslation;
export type CvGenerationResult =
  | { state: 'draft'; draft: CvTailoringDraft }
  | { state: 'linkedin'; result: LinkedInGenerationResult | LinkedInTranslationResult };

export interface CvGenerationClaim {
  row: CvGenerationRow;
  prepared: PreparedCvGeneration;
  selection: AiSelection;
  configuration: CvGenerationConfiguration;
  agenticDescriptor?: CvProviderDescriptor;
  fence: string;
  workerId: string;
  executionHash: string;
  deadlineAt: Date;
}

export interface CvAgenticConfiguration extends Omit<
  NodiaAiApiConfiguration,
  'providerKey' | 'keyId'
> {
  providerKey: 'openai' | 'gemini';
  keyId: null;
  policyHash: string;
  runtimeHash: string;
}

export type CvGenerationConfiguration =
  NodiaAiApiConfiguration | CvAgenticConfiguration;

export interface CvAgenticCustody {
  owner: CodexProcessIdentity;
  native: CodexProcessIdentity | null;
  workspace: string;
}

export interface CvOperation {
  id: string;
  phase: 'dispatch_armed' | 'transport_open' | 'closed';
  started_exchanges: number;
  request_hash: string;
  runtime_fence: string;
  api_owner_identity: ApiExecutorOwner | null;
  agentic_transport_descriptor?: CvProviderDescriptor | null;
  cv_agentic_native?: CvAgenticCustody | null;
  cv_gemini_request_hash?: string | null;
  terminal_proof?: CvProviderReceipt | null;
  valid_lease?: boolean;
}

export interface CvAgenticOperation extends CvOperation {
  resource_key: string;
  agentic_transport_descriptor: CvProviderDescriptor;
  cv_agentic_native: CvAgenticCustody | null;
  cv_gemini_request_hash: string | null;
  terminal_proof: CvProviderReceipt | null;
}
