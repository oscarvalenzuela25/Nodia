import { isCodexChatAudioMime } from '../../common/ai/codex/codex-chat-audio.js';
import { isCodexChatImageMime } from '../../common/ai/codex/codex-chat-images.js';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import type { NodiaAiAdmissionPreparer } from '../../nodia-ai-conversation/types/nodia-ai-admission.types.js';
import type {
  NodiaAiActorReference,
  NodiaAiAuthorizedActor,
} from '../../nodia-ai/types/nodia-ai-authorization.types.js';
import type {
  NodiaAiConversationSummary,
  NodiaAiSelection,
} from '../../nodia-ai-conversation/types/nodia-ai-persistence.types.js';
import type { NodiaAiConversation } from '../../nodia-ai-conversation/entities/nodia-ai-conversation.entity.js';
import {
  GEMINI_SDK_BUSINESS_PROFILE,
  GEMINI_SDK_PRODUCT_TOOLS,
  GEMINI_SDK_PRODUCT_UPDATE_PROFILE,
  GEMINI_SDK_PRODUCT_UPDATE_TOOL,
  isGeminiSdkToolProfile,
} from '../../nodia-ai-adapter/gemini-sdk-chat-policy.js';
import {
  NodiaAiAdapterPort,
  supportsNodiaAiTools,
} from '../../nodia-ai-adapter/types/nodia-ai-adapter.types.js';
import { LoadNodiaAiKnowledgeUseCase } from './load-nodia-ai-knowledge.use-case.js';
import {
  NODIA_AI_RUNTIME_POLICY,
  type NodiaAiRuntimePolicy,
} from '../../nodia-ai-runtime/config/runtime-policy.js';
import { canonicalKnowledge } from './load-nodia-ai-knowledge.use-case.js';
import { knowledgeHash } from './load-nodia-ai-knowledge.use-case.js';
import { DiscoverNodiaAiToolsUseCase } from '../../nodia-ai-tools/use-case/discover-nodia-ai-tools.use-case.js';
import { NODIA_AI_KNOWLEDGE_TOOLS } from './execute-nodia-ai-knowledge-tool.use-case.js';
import { SelectNodiaAiTurnToolsUseCase } from '../../nodia-ai-tools/use-case/select-nodia-ai-turn-tools.use-case.js';
import { NodiaAiToolSelectionFlowUseCase } from '../../nodia-ai-tools/use-case/nodia-ai-tool-selection-flow.use-case.js';
import { NodiaAiKnownPreDispatchError } from '../../nodia-ai-runtime/types/worker.types.js';
import { observationIdentityManifest } from './nodia-ai-observation-identity.js';
import { isProductCatalogReadIntent } from '../../nodia-ai-conversation/types/product-catalog-read-intent.js';
import { isProductUpdateProposalIntent } from '../../nodia-ai-conversation/types/product-update-proposal-intent.js';
import { invoiceOcrMediaTypes } from '../../nodia-ai-invoice-ocr/invoice-ocr-delivery.js';
import { NODIA_AI_INVOICE_OCR_TOOL } from '../../nodia-ai-invoice-ocr/types/invoice-ocr-port.js';

@Injectable()
export class PrepareNodiaAiAdmissionUseCase implements NodiaAiAdmissionPreparer {
  private readonly observations = new WeakSet<object>();
  constructor(
    private readonly adapter: NodiaAiAdapterPort,
    private readonly knowledge: LoadNodiaAiKnowledgeUseCase,
    @Inject(NODIA_AI_RUNTIME_POLICY)
    private readonly policy: NodiaAiRuntimePolicy,
    private readonly tools: DiscoverNodiaAiToolsUseCase,
    private readonly selector: SelectNodiaAiTurnToolsUseCase,
    private readonly selectionFlow: NodiaAiToolSelectionFlowUseCase,
  ) {}
  async observe(
    identity: NodiaAiActorReference,
    chat: Readonly<NodiaAiConversationSummary>,
    options?: { toolProfileId?: string; productCatalogText?: string },
  ) {
    if (!chat.selection)
      throw new ServiceUnavailableException('nodia_ai:mode_unavailable');
    const observed = {
      actorId: identity.userId,
      sessionId: identity.sessionId,
      conversationId: chat.conversation_id,
      revision: chat.revision,
      selection: structuredClone(chat.selection),
      toolProfileId: options?.toolProfileId,
      eligibility: structuredClone(await this.adapter.observe(chat.selection)),
    };
    const geminiSdk =
      observed.eligibility.source === 'gemini_sdk_live_session_and_catalog';
    const observation = {
      ...observed,
      productCatalogRead:
        options?.productCatalogText !== undefined &&
        isProductCatalogReadIntent(
          options.productCatalogText,
          observed.selection.mode === 'api_key' ||
            geminiSdk ||
            observed.eligibility.source === 'codex_live_session_and_catalog',
        ),
      productUpdateProposal:
        geminiSdk &&
        options?.productCatalogText !== undefined &&
        isProductUpdateProposalIntent(options.productCatalogText),
    };
    if (observation.selection.mode === 'api_key' || geminiSdk)
      observationIdentityManifest(
        observation.selection,
        observation.eligibility,
      );
    if (observation.eligibility.adapterIdentity)
      Object.freeze(observation.eligibility.adapterIdentity);
    Object.freeze(observation.selection);
    Object.freeze(observation.eligibility);
    Object.freeze(observation);
    this.observations.add(observation);
    return observation;
  }
  async prepare(
    manager: EntityManager,
    actor: NodiaAiAuthorizedActor,
    chat: Readonly<NodiaAiConversation>,
    now: Date,
    value: unknown,
  ) {
    if (!value || typeof value !== 'object' || !this.observations.has(value))
      throw new ConflictException('nodia_ai:eligibility_changed');
    // The WeakSet is a server-private capability; a JSON request can never manufacture an observation.
    const observation = value as Awaited<
      ReturnType<PrepareNodiaAiAdmissionUseCase['observe']>
    >;
    const selection: NodiaAiSelection = {
      connection_id: chat.selected_connection_id!,
      mode: chat.selected_mode!,
      model_id: chat.selected_model_id!,
      effort_id: chat.selected_effort_id,
    };
    const { eligibility } = observation;
    const age =
      now.getTime() - new Date(eligibility.observedAt).getTime();
    if (
      observation.actorId !== actor.actorId ||
      observation.sessionId !== actor.sessionId ||
      observation.conversationId !== chat.id ||
      observation.revision !== chat.revision ||
      canonicalKnowledge(selection) !==
        canonicalKnowledge(observation.selection) ||
      !Number.isFinite(age) ||
      age < 0 ||
      age > this.policy.timing.eligibility_observation_seconds * 1000
    )
      throw new ConflictException('nodia_ai:eligibility_changed');
    if (!eligibility.available || !eligibility.resourceKey)
      throw new ServiceUnavailableException('nodia_ai:mode_unavailable');
    let adapterManifest: ReturnType<typeof observationIdentityManifest>;
    try {
      adapterManifest = observationIdentityManifest(
        selection,
        observation.eligibility,
      );
    } catch {
      throw new ConflictException('nodia_ai:eligibility_changed');
    }
    const codex = eligibility.source === 'codex_live_session_and_catalog';
    const geminiSdk =
      eligibility.source === 'gemini_sdk_live_session_and_catalog';
    const gemini = geminiSdk || eligibility.source === 'gemini_live_session_and_catalog';
    const qualifiedGeminiMcp =
      selection.mode === 'agentic' &&
      eligibility.source === 'gemini_live_session_and_catalog' &&
      eligibility.adapterIdentity === undefined &&
      eligibility.supportsMcp === true &&
      /^gemini-profile:[a-f0-9]{64}$/.test(eligibility.resourceKey);
    if (
      (geminiSdk &&
        observation.toolProfileId !== undefined &&
        !isGeminiSdkToolProfile(observation.toolProfileId)) ||
      (observation.toolProfileId === GEMINI_SDK_PRODUCT_UPDATE_PROFILE &&
        !observation.productUpdateProposal)
    )
      throw new BadRequestException('nodia_ai:sdk_pilot_scope_unsupported');
    await this.adapter.verifyConfiguration(
      selection,
      observation.eligibility.configurationGeneration,
      manager,
    );
    const modules = actor.modules.map((item) => item.route).sort();
    const knowledge = this.knowledge.manifest;
    const visible = await this.tools.visible(manager, actor, modules);
    // The intent can choose a profile only after tool support and both
    // published read capabilities have been checked in the current authority.
    const useCatalogReadProfile =
      observation.productCatalogRead &&
      ((selection.mode === 'api_key' && supportsNodiaAiTools(eligibility)) ||
        (geminiSdk && supportsNodiaAiTools(eligibility)) ||
        qualifiedGeminiMcp ||
        (selection.mode === 'agentic' &&
          codex &&
          eligibility.supportsMcp === true &&
          adapterManifest.adapter_identity !== undefined)) &&
      GEMINI_SDK_PRODUCT_TOOLS.every((id) =>
        visible.some((tool) => tool.capabilityId === id && tool.kind === 'read'),
      );
    if (
      geminiSdk &&
      (observation.toolProfileId === 'product_catalog_reads' ||
        (observation.toolProfileId === undefined && observation.productCatalogRead)) &&
      !useCatalogReadProfile
    )
      throw new ForbiddenException('nodia_ai:capability_denied');
    const toolProfileId =
      observation.toolProfileId ??
      (observation.productUpdateProposal
        ? GEMINI_SDK_PRODUCT_UPDATE_PROFILE
        : useCatalogReadProfile
          ? 'product_catalog_reads'
          : geminiSdk
            ? GEMINI_SDK_BUSINESS_PROFILE
            : undefined);
    const productUpdateProposal =
      toolProfileId === GEMINI_SDK_PRODUCT_UPDATE_PROFILE;
    const publishedCapabilityIds = knowledge.capability_contracts.map(
      (item) => item.capability_id,
    );
    const ocrMediaTypes = invoiceOcrMediaTypes(eligibility);
    const invoiceOcr =
      supportsNodiaAiTools(eligibility) &&
      (!geminiSdk || toolProfileId === GEMINI_SDK_BUSINESS_PROFILE) &&
      ocrMediaTypes.length > 0 &&
      publishedCapabilityIds.includes(NODIA_AI_INVOICE_OCR_TOOL) &&
      visible.some((item) => item.capabilityId === NODIA_AI_INVOICE_OCR_TOOL);
    const prepareProductUpdate = visible.find(
      (tool) =>
        tool.kind === 'prepare_change' &&
        tool.capabilityId === GEMINI_SDK_PRODUCT_UPDATE_TOOL &&
        tool.toolName === GEMINI_SDK_PRODUCT_UPDATE_TOOL,
    );
    if (
      productUpdateProposal &&
      (!supportsNodiaAiTools(eligibility) ||
        !prepareProductUpdate ||
        !publishedCapabilityIds.includes(prepareProductUpdate.capabilityId))
    )
      throw new ForbiddenException('nodia_ai:capability_denied');
    const useOnlyRegisteredTools =
      geminiSdk ||
      (qualifiedGeminiMcp && toolProfileId === 'product_catalog_reads');
    const authorized = useOnlyRegisteredTools
      ? visible.filter(
          (tool) =>
            tool.kind === 'read' ||
            (geminiSdk &&
              toolProfileId === GEMINI_SDK_BUSINESS_PROFILE &&
              tool.kind === 'read_artifact') ||
            (geminiSdk && invoiceOcr && tool.kind === 'analyze_attachment' &&
              tool.toolName === NODIA_AI_INVOICE_OCR_TOOL &&
              tool.capabilityId === NODIA_AI_INVOICE_OCR_TOOL) ||
            (productUpdateProposal && tool === prepareProductUpdate),
        )
      : visible;
    let selected: ReturnType<SelectNodiaAiTurnToolsUseCase['execute']>;
    try {
      selected = this.selector.execute({
        profileId: toolProfileId,
        registeredTools: this.tools.registeredCatalog(),
        publishedCapabilityIds,
        authorizedToolNames: authorized.map((item) => item.toolName),
        technicalTools: [
          ...NODIA_AI_KNOWLEDGE_TOOLS.map((descriptor) => ({
            descriptor,
            contractHash: knowledgeHash(canonicalKnowledge(descriptor)),
          })),
          ...this.tools.descriptors().map((descriptor) => ({
            descriptor,
            contractHash: this.tools.contractHash(descriptor.name),
          })),
        ],
      });
    } catch (error: unknown) {
      if (!(error instanceof NodiaAiKnownPreDispatchError)) throw error;
      if (
        error.errorCode === 'nodia_ai:tool_selection_unknown' ||
        (observation.toolProfileId !== undefined &&
          error.errorCode === 'nodia_ai:tool_selection_invalid')
      )
        throw new BadRequestException(error.errorCode);
      if (error.errorCode === 'nodia_ai:tool_selection_changed')
        throw new ConflictException(error.errorCode);
      if (error.errorCode === 'nodia_ai:capability_denied')
        throw new ForbiddenException(error.errorCode);
      if (
        [
          'nodia_ai:tool_catalog_limit',
          'nodia_ai:tool_selection_unpublished',
          'nodia_ai:tool_selection_invalid',
        ].includes(error.errorCode)
      )
        throw new ServiceUnavailableException(error.errorCode);
      throw error;
    }
    const automatic = selected.profile.profile_id === 'automatic_discovery';
    const contracts = useOnlyRegisteredTools
      ? Object.fromEntries(
          authorized
            .filter(
              (item) =>
                selected.capabilityIds.includes(item.capabilityId) &&
                selected.toolContracts[item.toolName] === item.contractHash,
            )
            .map((item) => [item.toolName, item.contractHash]),
        )
      : {
          ...selected.toolContracts,
          ...(automatic
            ? {
                [this.selectionFlow.descriptor().name]:
                  this.selectionFlow.contractHash(),
              }
            : {}),
        };
    if (
      useOnlyRegisteredTools &&
      Object.keys(contracts).length !== selected.capabilityIds.length
    )
      throw new ConflictException('nodia_ai:tool_selection_changed');
    const verifiedCodexMediaTypes = (
      observation.eligibility.verifiedAttachmentMediaTypes ?? []
    ).filter(
      (mime) => isCodexChatImageMime(mime) || isCodexChatAudioMime(mime),
    );
    return {
      selection,
      catalogVersion: knowledge.catalog_release,
      contextManifest: {
        schema_version: 1,
        ...(invoiceOcr
          ? {
              invoice_ocr_capability: true,
              ...(gemini ? { invoice_ocr_media_types: [...ocrMediaTypes] } : {}),
            }
          : {}),
        ...adapterManifest,
        verified_modalities: [
          ...(!codex
            ? (observation.eligibility.verifiedModalities ?? [])
            : [
                ...(verifiedCodexMediaTypes.some(isCodexChatImageMime)
                  ? ['image']
                  : []),
                ...(verifiedCodexMediaTypes.some(isCodexChatAudioMime)
                  ? ['audio']
                  : []),
              ]),
        ],
        verified_attachment_media_types: [
          ...(!codex
            ? (observation.eligibility.verifiedAttachmentMediaTypes ?? [])
            : verifiedCodexMediaTypes),
        ],
        knowledge_release: knowledge.release_id,
        resource_key: observation.eligibility.resourceKey,
        configuration_generation:
          observation.eligibility.configurationGeneration,
        session_generation: observation.eligibility.sessionGeneration,
        module_routes: modules,
        tool_catalog_version: knowledge.catalog_release,
        tool_contracts: contracts,
        tool_selection_profile: { ...selected.profile },
        tool_selection: {
          schema_version: 1,
          phase: automatic ? 'discovery' : 'execution',
          catalog_hash: this.selectionFlow.catalogHash(),
        },
      },
      grantScope: { schema_version: 1, module_routes: modules },
      allowedModules: modules,
      allowedOperations: ['chat:respond', ...Object.keys(contracts).sort()],
    };
  }
}
