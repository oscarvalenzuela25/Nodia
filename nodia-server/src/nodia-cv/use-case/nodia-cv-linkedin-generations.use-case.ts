import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { EntityManager } from 'typeorm';
import type { ActorReference } from '../../authorization/authority-transaction.js';
import { ApiTextGenerationService } from '../../ai-generation/api-text-generation.service.js';
import {
  NODIA_AI_RUNTIME_POLICY,
  type NodiaAiRuntimePolicy,
} from '../../nodia-ai-runtime/config/runtime-policy.js';
import type { StartNodiaCvLinkedInGenerationDto } from '../dto/nodia-cv-linkedin-generation.dto.js';
import {
  CV_LINKEDIN_ABOUT_PROMPT_REVISION,
  linkedInPromptCatalog,
  prepareLinkedInGeneration,
  projectLinkedInProfile,
  type LinkedInStoredInput,
} from '../engine/linkedin-generation.js';
import { CvTailoringError } from '../engine/types.js';
import { NodiaCvGenerationScope } from '../nodia-cv-generation-scope.service.js';
import { NodiaCvGenerationStore } from '../nodia-cv-generation.store.js';
import {
  NodiaCvProfilesService,
  profileDetail,
} from '../nodia-cv-profiles.service.js';
import { NodiaCvSelectionService } from '../nodia-cv-selection.service.js';
import { cvGenerationError } from '../policies/nodia-cv-generation-errors.js';
import {
  linkedInEditorialText,
  linkedInIntent,
  visibleLinkedInGeneration,
} from '../policies/nodia-cv-linkedin-generation.js';
import type { CvGenerationRow } from '../types/nodia-cv-generation.types.js';

type LinkedInReference = { id: string } | { key: string };
type LinkedInIntent = ReturnType<typeof linkedInIntent>;

function replay(row: CvGenerationRow, sessionId: string, requestHash: string) {
  if (
    row.request_hash !== requestHash ||
    row.auth_session_public_id !== sessionId
  )
    cvGenerationError('request_key_conflict');
  return visibleLinkedInGeneration(row);
}

@Injectable()
export class NodiaCvLinkedInGenerationsUseCase {
  constructor(
    private readonly scope: NodiaCvGenerationScope,
    private readonly store: NodiaCvGenerationStore,
    private readonly profiles: NodiaCvProfilesService,
    private readonly selections: NodiaCvSelectionService,
    private readonly api: ApiTextGenerationService,
    @Inject(NODIA_AI_RUNTIME_POLICY)
    private readonly policy: NodiaAiRuntimePolicy,
  ) {}

  prompts(actor: ActorReference) {
    return this.scope.transaction(async (manager) => {
      await this.scope.authorize(manager, actor);
      return linkedInPromptCatalog;
    });
  }

  current(actor: ActorReference, profileId: string) {
    return this.read(actor, profileId.toLowerCase());
  }

  status(
    actor: ActorReference,
    profileId: string,
    reference: LinkedInReference,
  ) {
    return this.read(actor, profileId.toLowerCase(), reference);
  }

  private read(
    actor: ActorReference,
    profileId: string,
    reference?: LinkedInReference,
  ) {
    return this.scope.transaction(async (manager) => {
      const current = await this.scope.authorize(manager, actor);
      await this.requireProfile(manager, profileId, current.actorId);
      const row = reference
        ? await this.store.linkedInStatus(
            manager,
            current.actorId,
            profileId,
            reference,
          )
        : await this.store.currentLinkedIn(
            manager,
            current.actorId,
            profileId,
            current.sessionId,
          );
      if (row?.auth_session_public_id !== current.sessionId) {
        if (reference) cvGenerationError('generation_not_found', 404);
        return null;
      }
      if (
        !reference &&
        (row.state === 'expired' || row.expires_at.getTime() <= Date.now())
      )
        return null;
      return visibleLinkedInGeneration(row);
    });
  }

  private async requireProfile(
    manager: EntityManager,
    profileId: string,
    owner: string,
  ) {
    const profile = await this.profiles.find(manager, profileId, owner, 'read');
    if (!profile) cvGenerationError('profile_not_found', 404);
    return profile;
  }

  private async admissionContext(
    manager: EntityManager,
    actor: ActorReference,
    profileId: string,
    input: StartNodiaCvLinkedInGenerationDto,
    intent: LinkedInIntent,
  ) {
    const current = await this.scope.authorize(manager, actor);
    const profile = await this.requireProfile(
      manager,
      profileId,
      current.actorId,
    );
    const reference = { key: input.request_key.toLowerCase() };
    let previous = await this.store.linkedInStatus(
      manager,
      current.actorId,
      profileId,
      reference,
    );
    if (
      !previous &&
      (await this.store.hasUsedRequestKey(
        manager,
        current.actorId,
        reference.key,
      ))
    ) {
      // A concurrent admission can become visible between the two reads.
      previous = await this.store.linkedInStatus(
        manager,
        current.actorId,
        profileId,
        reference,
      );
      if (!previous) cvGenerationError('request_key_conflict');
    }
    if (previous)
      return {
        receipt: replay(previous, current.sessionId, intent.requestHash),
      } as const;

    if (profile.revision !== input.profile_revision)
      cvGenerationError('stale_profile');
    const promptText = linkedInEditorialText(intent);
    const profileContext = input.include_profile
      ? projectLinkedInProfile(profileDetail(profile), input.language)
      : { facts: [], sourceLanguage: null };
    if (input.prompt_mode === 'default' && profileContext.facts.length === 0)
      cvGenerationError('linkedin_insufficient_evidence', 422);
    const linkedinInput: LinkedInStoredInput = {
      ...intent.stored,
      ...profileContext,
      promptText,
      ...(input.target === 'about' && {
        aboutPromptRevision: CV_LINKEDIN_ABOUT_PROMPT_REVISION,
      }),
    };

    try {
      const prepared = prepareLinkedInGeneration(linkedinInput);
      if (input.selection.mode === 'api_key') {
        const size = this.api.measure(
          prepared.systemPrompt + '\n\n' + prepared.userPrompt,
        );
        if (size.utf8Bytes > size.maximumUtf8Bytes)
          cvGenerationError('generation_input_too_large', 413);
      }
    } catch (error) {
      if (error instanceof CvTailoringError && error.code === 'input_too_large')
        cvGenerationError('generation_input_too_large', 413);
      throw error;
    }
    return { current, linkedinInput } as const;
  }

  async start(
    actor: ActorReference,
    profileId: string,
    input: StartNodiaCvLinkedInGenerationDto,
  ) {
    profileId = profileId.toLowerCase();
    const intent = linkedInIntent(profileId, input);
    const { selection } = input;
    let observation: Awaited<
      ReturnType<NodiaCvSelectionService['observeAgentic']>
    > = null;

    if (selection.mode === 'agentic') {
      // Discover exact capability outside the queue lock, then verify scope and revision again under it.
      const context = await this.scope.transaction((manager) =>
        this.admissionContext(manager, actor, profileId, input, intent),
      );
      if (context.receipt) return context.receipt;
      observation = await this.selections.observeAgentic(
        selection,
        AbortSignal.timeout(
          this.policy.timing.provider_dispatch_seconds * 1_000,
        ),
      );
    }

    return this.scope.transaction(async (manager) => {
      const context = await this.admissionContext(
        manager,
        actor,
        profileId,
        input,
        intent,
      );
      if (context.receipt) return context.receipt;
      const { current, linkedinInput } = context;
      await this.store.checkQueue(manager, current.actorId, this.policy);
      const config =
        selection.mode === 'agentic'
          ? await this.selections.configureAgentic(
              selection,
              manager,
              observation,
            )
          : await this.selections.configure(selection, manager);
      const row = await this.store.admitLinkedIn(manager, {
        id: randomUUID(),
        owner: current.actorId,
        sessionId: current.sessionId,
        requestKey: input.request_key.toLowerCase(),
        profileId,
        profileRevision: input.profile_revision,
        linkedinInput,
        selection,
        config,
        scopeHash: this.selections.scopeHash(selection, config),
        requestHash: intent.requestHash,
        waitSeconds: this.policy.queue.wait_seconds,
      });
      if (row) return visibleLinkedInGeneration(row);
      // The queue lock serializes these admissions, including reuse across CV purposes.
      const previous = await this.store.linkedInStatus(
        manager,
        current.actorId,
        profileId,
        {
          key: input.request_key.toLowerCase(),
        },
      );
      if (!previous) cvGenerationError('request_key_conflict');
      return replay(previous, current.sessionId, intent.requestHash);
    }, true);
  }
}
