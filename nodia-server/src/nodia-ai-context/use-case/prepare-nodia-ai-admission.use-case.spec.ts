import { describe, expect, it, vi } from 'vitest';
import type { EntityManager } from 'typeorm';
import { readFileSync } from 'node:fs';
import { PrepareNodiaAiAdmissionUseCase } from './prepare-nodia-ai-admission.use-case.js';
import type { NodiaAiAdapterPort } from '../../nodia-ai-adapter/types/nodia-ai-adapter.types.js';
import type { LoadNodiaAiKnowledgeUseCase } from './load-nodia-ai-knowledge.use-case.js';
import type { NodiaAiRuntimePolicy } from '../../nodia-ai-runtime/config/runtime-policy.js';
import type {
  NodiaAiConversationSummary,
  NodiaAiSelection,
} from '../../nodia-ai-conversation/types/nodia-ai-persistence.types.js';
import type { NodiaAiConversation } from '../../nodia-ai-conversation/entities/nodia-ai-conversation.entity.js';
import type { NodiaAiAuthorizedActor } from '../../nodia-ai/types/nodia-ai-authorization.types.js';
import {
  DiscoverNodiaAiToolsUseCase,
  NODIA_AI_COMMON_TOOL_NAMES,
} from '../../nodia-ai-tools/use-case/discover-nodia-ai-tools.use-case.js';
import {
  loadNodiaAiToolSelectionProfiles,
  SelectNodiaAiTurnToolsUseCase,
} from '../../nodia-ai-tools/use-case/select-nodia-ai-turn-tools.use-case.js';
import type {
  NodiaAiSelectTurnToolsInput,
  NodiaAiSelectedTurnTools,
} from '../../nodia-ai-tools/types/tool-selection.types.js';
import { isNodiaAiMcpExecutableRegistration } from '../../nodia-ai-tools/types/tool-registry.types.js';
import type { NodiaAiRegisteredTool } from '../../nodia-ai-tools/types/tool-registry.types.js';
import type { NodiaAiToolSelectionFlowUseCase } from '../../nodia-ai-tools/use-case/nodia-ai-tool-selection-flow.use-case.js';
import { NodiaAiKnownPreDispatchError } from '../../nodia-ai-runtime/types/worker.types.js';
import {
  GEMINI_SDK_PRODUCT_UPDATE_PROFILE,
  GEMINI_SDK_PRODUCT_UPDATE_TOOL,
} from '../../nodia-ai-adapter/gemini-sdk-chat-policy.js';

const now = new Date('2026-10-15T15:00:00Z');
const identity = {
  userId: '1',
  sessionId: '5a18024c-e748-493d-8bed-9d0431b915bc',
};
const selection: NodiaAiSelection = {
  connection_id: '2',
  mode: 'agentic',
  model_id: 'fixture-model',
  effort_id: null,
};
function fixture() {
  const policy = JSON.parse(
    readFileSync(
      new URL(
        '../../../../docs/mvp/nodia-ai-v1-runtime-policy.json',
        import.meta.url,
      ),
      'utf8',
    ),
  ) as NodiaAiRuntimePolicy;
  const eligibility = {
    available: true,
    observedAt: now,
    source: 'gemini_live_session_and_catalog',
    resourceKey: 'gemini-profile:' + '1'.repeat(64),
    configurationGeneration: '2'.repeat(64),
    sessionGeneration: '3'.repeat(32),
    supportsMcp: false,
  };
  const adapter = {
    observe: vi.fn().mockResolvedValue(eligibility),
    verifyConfiguration: vi.fn().mockResolvedValue(undefined),
  };
  const knowledge = {
    manifest: {
      release_id: 'release',
      catalog_release: 'catalog',
      capability_contracts: [] as { capability_id: string }[],
    },
    execute: vi.fn().mockReturnValue({
      releaseId: 'release',
      catalogVersion: 'catalog',
      fragments: [],
    }),
  };
  const tools = {
    descriptors: vi.fn(() =>
      NODIA_AI_COMMON_TOOL_NAMES.map((name) => ({ name })),
    ),
    contractHash: vi.fn(() => '4'.repeat(64)),
    visible: vi.fn().mockResolvedValue([]),
    registeredCatalog: vi.fn(() => [] as NodiaAiRegisteredTool[]),
  };
  const selectionFlow = {
    descriptor: () => ({ name: 'nodia_capabilities_select' }),
    contractHash: () => 'c'.repeat(64),
    catalogHash: () => 'd'.repeat(64),
  };
  // These tests focus on admission identity/eligibility. Explicit deployment
  // profiles and catalog byte limits are exercised by the real selector suite.
  const selector = {
    execute: vi.fn((input: NodiaAiSelectTurnToolsInput): NodiaAiSelectedTurnTools => {
      const selected = input.registeredTools.filter(
        (tool) =>
          input.authorizedToolNames.includes(tool.toolName) &&
          isNodiaAiMcpExecutableRegistration(tool),
      );
      return {
        profile: {
          schema_version: 1,
          profile_id: input.profileId ?? 'published_reads',
          revision: 1,
          sha256: 'b'.repeat(64),
        },
        capabilityIds: selected.map((tool) => tool.capabilityId),
        toolContracts: Object.fromEntries([
          ...input.technicalTools.map((item) => [
            item.descriptor.name,
            item.contractHash,
          ]),
          ...selected.map((tool) => [tool.toolName, tool.contractHash]),
        ]),
        descriptors: [],
        catalogUtf8Bytes: 0,
      };
    }),
  };
  const subject = new PrepareNodiaAiAdmissionUseCase(
    adapter as unknown as NodiaAiAdapterPort,
    knowledge as unknown as LoadNodiaAiKnowledgeUseCase,
    policy,
    tools as unknown as DiscoverNodiaAiToolsUseCase,
    selector as unknown as SelectNodiaAiTurnToolsUseCase,
    selectionFlow as unknown as NodiaAiToolSelectionFlowUseCase,
  );
  const summary = {
    conversation_id: 'chat',
    revision: 4,
    selection: structuredClone(selection),
  } as unknown as NodiaAiConversationSummary;
  const chat = {
    id: 'chat',
    revision: 4,
    selected_connection_id: '2',
    selected_mode: 'agentic',
    selected_model_id: 'fixture-model',
    selected_effort_id: null,
  } as NodiaAiConversation;
  const actor: NodiaAiAuthorizedActor = {
    actorId: '1',
    sessionId: identity.sessionId,
    isSuperAdmin: false,
    modules: [
      { id: '2', key: 'finance', route: '/finance' },
      { id: '1', key: 'nodia_ai', route: '/nodia-ai' },
    ],
  };
  const manager = {} as EntityManager;
  return {
    subject,
    adapter,
    knowledge,
    policy,
    eligibility,
    chat,
    actor,
    manager,
    summary,
    tools,
    selector,
  };
}

function publishedFixture() {
  const f = fixture();
  const selector = new SelectNodiaAiTurnToolsUseCase();
  const inputSchema = { type: 'object', additionalProperties: false, properties: {} };
  const technicalTools = loadNodiaAiToolSelectionProfiles().technical_tool_names.map(
    (name) => ({
      descriptor: { name, description: 'Synthetic technical tool.', inputSchema },
      contractHash: '4'.repeat(64),
    }),
  );
  f.selector.execute.mockImplementation((input) =>
    selector.execute({ ...input, technicalTools }),
  );
  const tools = [
    ['nodia_businesses_list', 'read'],
    ['nodia_products_list', 'read'],
    ['nodia_products_get', 'read'],
    ['nodia_providers_list', 'read'],
    [GEMINI_SDK_PRODUCT_UPDATE_TOOL, 'prepare_change'],
    ['nodia_products_prepare_create', 'prepare_change'],
  ].map(([name, kind]) => ({
    capabilityId: name,
    toolName: name,
    kind,
    publication: 'published',
    description: 'Synthetic registered tool.',
    inputSchema,
    contractHash: 'd'.repeat(64),
  }));
  f.knowledge.manifest.capability_contracts = tools.map((tool) => ({
    capability_id: tool.capabilityId,
  }));
  f.tools.visible.mockResolvedValue(tools);
  f.tools.registeredCatalog.mockReturnValue(tools as unknown as NodiaAiRegisteredTool[]);
  return { ...f, publishedTools: tools };
}

function sdkProposalFixture() {
  const f = publishedFixture();
  Object.assign(f.eligibility, {
    source: 'gemini_sdk_live_session_and_catalog',
    supportsTools: true,
    adapterContractVersion: 'nodia-ai-gemini-sdk-chat/1',
    adapterIdentity: {
      providerKey: 'gemini',
      contractVersion: 'nodia-ai-gemini-sdk-chat/1',
      connectionId: '2',
    },
  });
  return f;
}

describe('Prepare NodiaAI admission', () => {
  it('freezes only the two business reads for the qualified Gemini MCP count', async () => {
    const f = publishedFixture();
    f.eligibility.supportsMcp = true;
    const observation = await f.subject.observe(identity, f.summary, {
      productCatalogText: '¿Cuántos productos tiene GTC-01 QA Negocio B?',
    });
    const prepared = await f.subject.prepare(f.manager, f.actor, f.chat, now, observation);
    expect(prepared.contextManifest.tool_selection_profile).toMatchObject({
      profile_id: 'product_catalog_reads',
    });
    expect(prepared.contextManifest.tool_contracts).toEqual({
      nodia_businesses_list: 'd'.repeat(64),
      nodia_products_list: 'd'.repeat(64),
    });
    expect(prepared.allowedOperations).toEqual([
      'chat:respond',
      'nodia_businesses_list',
      'nodia_products_list',
    ]);
  });

  it('freezes the published Product update preparer and its authorized lookup tools for explicit SDK intent', async () => {
    const f = sdkProposalFixture();
    f.tools.visible.mockResolvedValue(
      f.publishedTools.filter((tool) => tool.capabilityId !== 'nodia_products_get'),
    );
    const observation = await f.subject.observe(identity, f.summary, {
      productCatalogText: 'Prepara una propuesta para desactivar el producto Almendras del Negocio A.',
    });
    const prepared = await f.subject.prepare(f.manager, f.actor, f.chat, now, observation);
    expect(prepared.contextManifest.tool_selection_profile).toMatchObject({
      profile_id: GEMINI_SDK_PRODUCT_UPDATE_PROFILE,
    });
    expect(prepared.contextManifest.tool_contracts).toEqual({
      nodia_businesses_list: 'd'.repeat(64),
      nodia_products_list: 'd'.repeat(64),
      [GEMINI_SDK_PRODUCT_UPDATE_TOOL]: 'd'.repeat(64),
    });
    expect(prepared.allowedOperations).toEqual([
      'chat:respond',
      'nodia_businesses_list',
      'nodia_products_list',
      GEMINI_SDK_PRODUCT_UPDATE_TOOL,
    ]);
  });

  it('selects only additionally published and authorized Business artifacts in SDK turns', async () => {
    const f = sdkProposalFixture();
    const artifacts = [
      'nodia_products_export_csv',
      'nodia_providers_export_csv',
      'nodia_invoices_file',
    ];
    const profile = loadNodiaAiToolSelectionProfiles().profiles.find(
      (entry) => entry.profile_id === 'business_reads',
    );
    const registered = profile!.capability_ids.map((id) => ({
      ...f.publishedTools[0], capabilityId: id, toolName: id,
      kind: artifacts.includes(id) ? 'read_artifact' : id === 'nodia_invoices_ocr' ? 'analyze_attachment' : 'read',
      ...(id === 'nodia_invoices_ocr' ? { external: { prepare: vi.fn() } } : {}),
    }));
    const [authorized, denied, independent] = artifacts;
    f.tools.registeredCatalog.mockReturnValue(registered as unknown as NodiaAiRegisteredTool[]);
    f.tools.visible.mockResolvedValue(registered.filter((tool) => tool.capabilityId !== denied));
    f.knowledge.manifest.capability_contracts = registered.map((tool) => ({ capability_id: tool.capabilityId }));
    const observation = await f.subject.observe(identity, f.summary, {
      productCatalogText: 'Exporta un CSV de Productos de mi negocio.',
    });
    const result = await f.subject.prepare(f.manager, f.actor, f.chat, now, observation);
    expect(result.contextManifest.tool_selection_profile).toMatchObject({
      profile_id: 'business_reads', revision: 2,
    });
    expect(result.contextManifest.tool_contracts).toHaveProperty(authorized, 'd'.repeat(64));
    expect(result.allowedOperations).toEqual(expect.arrayContaining([authorized, independent]));
    expect(result.allowedOperations).not.toContain(denied);
    expect(result.allowedOperations).not.toContain('nodia_invoices_ocr');
    f.knowledge.manifest.capability_contracts = f.knowledge.manifest.capability_contracts.filter(
      (tool) => tool.capability_id !== independent,
    );
    await expect(f.subject.prepare(f.manager, f.actor, f.chat, now, observation))
      .rejects.toThrow('tool_selection_unpublished');
  });

  it.each(['unpublished', 'unauthorized'] as const)(
    'refuses an explicit SDK Product update when the preparer is %s',
    async (reason) => {
      const f = sdkProposalFixture();
      if (reason === 'unpublished')
        f.knowledge.manifest.capability_contracts = f.knowledge.manifest.capability_contracts.filter(
          (tool) => tool.capability_id !== GEMINI_SDK_PRODUCT_UPDATE_TOOL,
        );
      if (reason === 'unauthorized')
        f.tools.visible.mockResolvedValue(
          f.publishedTools.filter((tool) => tool.capabilityId !== GEMINI_SDK_PRODUCT_UPDATE_TOOL),
        );
      const observation = await f.subject.observe(identity, f.summary, {
        productCatalogText: 'Desactiva el producto Almendras.',
      });
      await expect(f.subject.prepare(f.manager, f.actor, f.chat, now, observation))
        .rejects.toThrow('capability_denied');
      expect(f.selector.execute).not.toHaveBeenCalled();
    },
  );

  it('rejects an unverified SDK observation before selecting a Product proposal profile', async () => {
    const f = sdkProposalFixture();
    Object.assign(f.eligibility, { supportsTools: false });
    await expect(f.subject.observe(identity, f.summary, {
      productCatalogText: 'Desactiva el producto Almendras.',
    })).rejects.toThrow('eligibility_changed');
    expect(f.selector.execute).not.toHaveBeenCalled();
  });

  it.each(['without update intent', 'without SDK'] as const)(
    'refuses the trusted explicit Product proposal profile %s',
    async (missing) => {
      const f = missing === 'without SDK' ? publishedFixture() : sdkProposalFixture();
      const observation = await f.subject.observe(identity, f.summary, {
        toolProfileId: GEMINI_SDK_PRODUCT_UPDATE_PROFILE,
        productCatalogText: missing === 'without SDK' ? 'Desactiva el producto Almendras.' : 'Muestra los productos de mi negocio.',
      });
      await expect(f.subject.prepare(f.manager, f.actor, f.chat, now, observation))
        .rejects.toThrow('sdk_pilot_scope_unsupported');
    },
  );

  it.each([
    { label: 'authorized Gemini MCP', supportsMcp: true, hasBothReads: true, expected: 'product_catalog_reads' },
    { label: 'unverified Gemini MCP', supportsMcp: false, hasBothReads: true, expected: undefined },
    { label: 'missing current product authority', supportsMcp: true, hasBothReads: false, expected: undefined },
  ])('chooses the product read profile for $label only when allowed', async ({ supportsMcp, hasBothReads, expected }) => {
    const f = fixture();
    f.eligibility.supportsMcp = supportsMcp;
    f.tools.visible.mockResolvedValue([
      { capabilityId: 'nodia_businesses_list', toolName: 'nodia_businesses_list', kind: 'read' },
      ...(hasBothReads
        ? [{ capabilityId: 'nodia_products_list', toolName: 'nodia_products_list', kind: 'read' }]
        : []),
    ]);
    const observation = await f.subject.observe(identity, f.summary, {
      productCatalogText: 'Lista los productos y sus precios',
    });

    await f.subject.prepare(f.manager, f.actor, f.chat, now, observation);

    expect(f.selector.execute).toHaveBeenCalledWith(
      expect.objectContaining({ profileId: expected }),
    );
  });
  it.each([
    { label: 'qualified Codex', codex: true, supportsMcp: true, hasBothReads: true, expected: 'product_catalog_reads' },
    { label: 'unverified Codex', codex: true, supportsMcp: false, hasBothReads: true, expected: undefined },
    { label: 'Codex without Products', codex: true, supportsMcp: true, hasBothReads: false, expected: undefined },
    { label: 'Gemini on the extended grammar', codex: false, supportsMcp: true, hasBothReads: true, expected: undefined },
  ])('checks the named catalog read profile for $label', async ({ codex, supportsMcp, hasBothReads, expected }) => {
    const f = fixture();
    f.eligibility.supportsMcp = supportsMcp;
    if (codex) {
      Object.assign(f.eligibility, {
        source: 'codex_live_session_and_catalog',
        resourceKey: 'codex-profile:' + 'a'.repeat(64),
        adapterContractVersion: 'nodia-ai-codex-chat/1',
        adapterIdentity: {
          providerKey: 'openai',
          contractVersion: 'nodia-ai-codex-chat/1',
          connectionId: '2',
        },
        supportsTools: true,
      });
    }
    f.tools.visible.mockResolvedValue([
      { capabilityId: 'nodia_businesses_list', toolName: 'nodia_businesses_list', kind: 'read' },
      ...(hasBothReads
        ? [{ capabilityId: 'nodia_products_list', toolName: 'nodia_products_list', kind: 'read' }]
        : []),
    ]);
    const observation = await f.subject.observe(identity, f.summary, {
      productCatalogText: 'Ve y búscame la lista de productos activos del Mercado Roble. Muéstrame los primeros 5 ordenados por nombre con su precio de venta vigente en CLP y dime cuántos productos activos hay en total.',
    });

    const prepared = await f.subject.prepare(f.manager, f.actor, f.chat, now, observation);

    expect(f.selector.execute).toHaveBeenCalledWith(
      expect.objectContaining({ profileId: expected }),
    );
    if (expected) {
      expect(prepared.contextManifest.tool_selection).toMatchObject({ phase: 'execution' });
      expect(prepared.contextManifest.tool_contracts).not.toHaveProperty('nodia_capabilities_select');
    }
  });

  it('freezes a private Codex identity independently from mutable adapter objects', async () => {
    const f = fixture();
    f.summary.selection!.mode = 'agentic';
    f.chat.selected_mode = 'agentic';
    const identityValue = {
      providerKey: 'openai',
      contractVersion: 'nodia-ai-codex-chat/1',
      connectionId: '2',
    };
    Object.assign(f.eligibility, {
      resourceKey: 'codex-profile:' + 'a'.repeat(64),
      source: 'codex_live_session_and_catalog',
      adapterContractVersion: 'nodia-ai-codex-chat/1',
      adapterIdentity: identityValue,
      verifiedModalities: ['image'],
      verifiedAttachmentMediaTypes: ['image/png'],
    });
    const observation = await f.subject.observe(identity, f.summary, {
      productCatalogText: 'Lista los productos y sus precios',
    });
    identityValue.connectionId = '4';
    const prepared = await f.subject.prepare(
      f.manager,
      f.actor,
      f.chat,
      now,
      observation,
    );
    expect(prepared.contextManifest).toHaveProperty('adapter_identity', {
      provider_key: 'openai',
      contract_version: 'nodia-ai-codex-chat/1',
      connection_id: '2',
    });
    expect(Object.isFrozen(observation.eligibility.adapterIdentity)).toBe(true);
    expect(f.selector.execute).toHaveBeenCalledWith(
      expect.objectContaining({ profileId: undefined }),
    );
    expect(prepared.contextManifest.verified_modalities).toEqual(['image']);
    expect(prepared.contextManifest.verified_attachment_media_types).toEqual([
      'image/png',
    ]);
    expect(prepared.allowedOperations).toEqual(
      expect.arrayContaining(['chat:respond']),
    );
  });
  it('freezes only the two published read grants for the SDK catalog pilot', async () => {
    const f = fixture();
    const tools = ['nodia_businesses_list', 'nodia_products_list'].map((name) => ({
      capabilityId: name, toolName: name, kind: 'read', publication: 'published',
      contractHash: 'd'.repeat(64),
    }));
    Object.assign(f.eligibility, {
      source: 'gemini_sdk_live_session_and_catalog',
      supportsTools: true,
      adapterContractVersion: 'nodia-ai-gemini-sdk-chat/1',
      adapterIdentity: {
        providerKey: 'gemini', contractVersion: 'nodia-ai-gemini-sdk-chat/1', connectionId: '2',
      },
    });
    f.tools.visible.mockResolvedValue(tools);
    f.tools.registeredCatalog.mockReturnValue(tools as unknown as NodiaAiRegisteredTool[]);
    const observed = await f.subject.observe(identity, f.summary, {
      productCatalogText: 'Muéstrame los productos activos de GTC-01 QA Negocio A. Muestra los primeros 5 productos ordenados por nombre con sus precios vigentes en CLP y dime cuántos productos activos hay en total.',
    });
    const admitted = await f.subject.prepare(f.manager, f.actor, f.chat, now, observed);
    expect(admitted.allowedOperations).toEqual(['chat:respond', 'nodia_businesses_list', 'nodia_products_list']);
    expect(admitted.contextManifest.tool_contracts).toEqual({
      nodia_businesses_list: 'd'.repeat(64), nodia_products_list: 'd'.repeat(64),
    });
    expect(admitted.contextManifest.tool_selection).toMatchObject({ phase: 'execution' });
    expect(admitted.contextManifest).toMatchObject({
      adapter_identity: { contract_version: 'nodia-ai-gemini-sdk-chat/1' },
    });
    f.tools.visible.mockResolvedValue([tools[0]]);
    await expect(f.subject.prepare(f.manager, f.actor, f.chat, now, observed)).rejects.toThrow('capability_denied');
  });
  it('admits text and freezes only authorized business reads for the SDK', async () => {
    const f = fixture();
    const tools = [
      ['nodia_providers_list', 'read'],
      ['nodia_products_prepare_update', 'prepare_change'],
      ['nodia_sales_list', 'read'],
    ].map(([name, kind]) => ({
      capabilityId: name, toolName: name, kind, publication: 'published',
      contractHash: 'd'.repeat(64),
    }));
    Object.assign(f.eligibility, {
      source: 'gemini_sdk_live_session_and_catalog',
      supportsTools: true,
      adapterContractVersion: 'nodia-ai-gemini-sdk-chat/1',
      adapterIdentity: {
        providerKey: 'gemini', contractVersion: 'nodia-ai-gemini-sdk-chat/1', connectionId: '2',
      },
    });
    f.tools.visible.mockResolvedValue(tools.slice(0, 2));
    f.tools.registeredCatalog.mockReturnValue(tools as unknown as NodiaAiRegisteredTool[]);
    const observation = await f.subject.observe(identity, f.summary, {
      productCatalogText: 'Quiero ver los proveedores de mi negocio.',
    });
    const admitted = await f.subject.prepare(f.manager, f.actor, f.chat, now, observation);
    expect(admitted.contextManifest.tool_selection_profile).toMatchObject({ profile_id: 'business_reads' });
    expect(admitted.allowedOperations).toEqual(['chat:respond', 'nodia_providers_list']);
    expect(admitted.contextManifest.tool_contracts).toEqual({ nodia_providers_list: 'd'.repeat(64) });
    expect(admitted.contextManifest.tool_selection).toMatchObject({ phase: 'execution' });

    f.tools.visible.mockResolvedValue([]);
    const text = await f.subject.prepare(f.manager, f.actor, f.chat, now, observation);
    expect(text.allowedOperations).toEqual(['chat:respond']);
    expect(text.contextManifest.tool_contracts).toEqual({});
  });
  it('never carries Codex PDF, unsupported audio or category-only claims into admission', async () => {
    const f = fixture();
    f.summary.selection!.mode = 'agentic';
    f.chat.selected_mode = 'agentic';
    Object.assign(f.eligibility, {
      resourceKey: 'codex-profile:' + 'a'.repeat(64),
      source: 'codex_live_session_and_catalog',
      adapterContractVersion: 'nodia-ai-codex-chat/1',
      adapterIdentity: {
        providerKey: 'openai',
        contractVersion: 'nodia-ai-codex-chat/1',
        connectionId: '2',
      },
      verifiedModalities: ['image', 'pdf', 'audio'],
      verifiedAttachmentMediaTypes: ['application/pdf', 'audio/webm'],
    });
    const observed = await f.subject.observe(identity, f.summary);
    const prepared = await f.subject.prepare(
      f.manager,
      f.actor,
      f.chat,
      now,
      observed,
    );
    expect(prepared.contextManifest.verified_modalities).toEqual([]);
    expect(prepared.contextManifest.verified_attachment_media_types).toEqual(
      [],
    );
  });
  it.each([
    {
      formats: ['audio/wav'],
      categories: [],
      expectedFormats: ['audio/wav'],
      expectedKinds: ['audio'],
    },
    {
      formats: ['image/png', 'audio/wav', 'application/pdf', 'audio/ogg'],
      categories: ['pdf'],
      expectedFormats: ['image/png', 'audio/wav'],
      expectedKinds: ['image', 'audio'],
    },
    {
      formats: [],
      categories: ['image', 'audio'],
      expectedFormats: [],
      expectedKinds: [],
    },
    {
      formats: ['audio/webm', 'audio/mpeg', 'audio/mp4', 'application/pdf'],
      categories: ['audio', 'pdf'],
      expectedFormats: [],
      expectedKinds: [],
    },
  ])(
    'derives Codex kinds only from exact accepted image/WAV formats: $formats',
    async ({ formats, categories, expectedFormats, expectedKinds }) => {
      const f = fixture();
      f.summary.selection!.mode = 'agentic';
      f.chat.selected_mode = 'agentic';
      Object.assign(f.eligibility, {
        resourceKey: 'codex-profile:' + 'a'.repeat(64),
        source: 'codex_live_session_and_catalog',
        adapterContractVersion: 'nodia-ai-codex-chat/1',
        adapterIdentity: {
          providerKey: 'openai',
          contractVersion: 'nodia-ai-codex-chat/1',
          connectionId: '2',
        },
        verifiedModalities: categories,
        verifiedAttachmentMediaTypes: formats,
      });
      const observation = await f.subject.observe(identity, f.summary);
      formats.push('image/jpeg');
      const prepared = await f.subject.prepare(
        f.manager,
        f.actor,
        f.chat,
        now,
        observation,
      );
      expect(prepared.contextManifest.verified_attachment_media_types).toEqual(
        expectedFormats,
      );
      expect(prepared.contextManifest.verified_modalities).toEqual(
        expectedKinds,
      );
    },
  );
  it.each(['connection', 'source', 'contract', 'agentic', 'implicit_prefix'])(
    'does not admit a forged Codex %s identity',
    async (change) => {
      const f = fixture();
      f.summary.selection!.mode = 'agentic';
      f.chat.selected_mode = 'agentic';
      Object.assign(f.eligibility, {
        resourceKey: 'codex-profile:' + 'a'.repeat(64),
        source: 'codex_live_session_and_catalog',
        adapterContractVersion: 'nodia-ai-codex-chat/1',
        adapterIdentity: {
          providerKey: 'openai',
          contractVersion: 'nodia-ai-codex-chat/1',
          connectionId: change === 'connection' ? '4' : '2',
        },
      });
      if (change === 'source')
        Object.assign(f.eligibility, {
          source: 'gemini_live_session_and_catalog',
        });
      if (change === 'contract')
        Object.assign(f.eligibility, {
          adapterContractVersion: 'nodia-ai-gemini-chat/1',
        });
      if (change === 'agentic') {
        f.summary.selection!.mode = 'api_key';
        f.chat.selected_mode = 'api_key';
      }
      if (change === 'implicit_prefix') {
        Reflect.deleteProperty(f.eligibility, 'adapterIdentity');
        Reflect.deleteProperty(f.eligibility, 'adapterContractVersion');
      }
      if (change === 'agentic') {
        await expect(f.subject.observe(identity, f.summary)).rejects.toThrow(
          'eligibility_changed',
        );
        return;
      }
      const observation = await f.subject.observe(identity, f.summary);
      await expect(
        f.subject.prepare(f.manager, f.actor, f.chat, now, observation),
      ).rejects.toThrow('eligibility_changed');
    },
  );
  it('freezes verified technical contracts without granting unpublished business operations', async () => {
    const f = fixture();
    const observation = await f.subject.observe(identity, f.summary);
    const prepared = await f.subject.prepare(
      f.manager,
      f.actor,
      f.chat,
      now,
      observation,
    );
    expect(prepared.allowedOperations).toEqual([
      'chat:respond',
      'nodia_capabilities_describe',
      'nodia_capabilities_search',
      'nodia_entities_search',
      'nodia_knowledge_get',
      'nodia_knowledge_index',
    ]);
    expect(prepared.contextManifest.tool_catalog_version).toBe('catalog');
    expect(prepared.contextManifest.tool_contracts).toEqual(
      expect.objectContaining({ nodia_capabilities_search: '4'.repeat(64) }),
    );
    expect(prepared.allowedModules).toEqual(['/finance', '/nodia-ai']);
    expect(prepared.contextManifest.session_generation).toBe('3'.repeat(32));
    expect(f.selector.execute).toHaveBeenCalledTimes(1);
    expect(prepared.contextManifest.tool_selection_profile).toEqual({
      schema_version: 1,
      profile_id: 'published_reads',
      revision: 1,
      sha256: 'b'.repeat(64),
    });
    expect(f.adapter.verifyConfiguration).toHaveBeenCalledWith(
      selection,
      '2'.repeat(64),
      f.manager,
    );
    expect(f.adapter.observe).toHaveBeenCalledTimes(1);
    expect(prepared.selection).toEqual(selection);
    expect(Object.isFrozen(observation)).toBe(true);
    expect(Object.isFrozen(observation.selection)).toBe(true);
    expect(Object.isFrozen(observation.eligibility)).toBe(true);
  });
  it('freezes authorized reads and all proposal preparer kinds while gating an analyzer without its external protocol', async () => {
    const f = fixture();
    const capabilities = [
      {
        toolName: 'synthetic_read',
        kind: 'read',
        contractHash: '5'.repeat(64),
      },
      {
        toolName: 'synthetic_artifact',
        kind: 'read_artifact',
        contractHash: '7'.repeat(64),
      },
      {
        toolName: 'synthetic_prepare',
        kind: 'prepare_change',
        contractHash: '6'.repeat(64),
      },
      {
        toolName: 'synthetic_secure',
        kind: 'prepare_secure_flow',
        contractHash: '8'.repeat(64),
      },
      {
        toolName: 'synthetic_analyzer_with_external_protocol',
        kind: 'analyze_attachment',
        contractHash: 'a'.repeat(64),
        external: {
          prepare: async () => {
            throw Error('admission must not invoke the external port');
          },
        },
      },
      ...(
        [
          'prepare_workflow',
          'prepare_preference_change',
          'analyze_attachment',
        ] as const
      ).map((kind) => ({
        toolName: 'synthetic_' + kind,
        kind,
        contractHash: '9'.repeat(64),
      })),
    ];
    f.tools.visible.mockResolvedValue(capabilities);
    f.tools.registeredCatalog.mockReturnValue(
      capabilities as unknown as NodiaAiRegisteredTool[],
    );
    const observation = await f.subject.observe(identity, f.summary);
    const result = await f.subject.prepare(
      f.manager,
      f.actor,
      f.chat,
      now,
      observation,
    );
    expect(result.allowedOperations).toContain('synthetic_read');
    expect(result.allowedOperations).toContain('synthetic_artifact');
    expect(result.allowedOperations).toContain('synthetic_prepare');
    expect(result.allowedOperations).toContain('synthetic_secure');
    expect(result.allowedOperations).toContain(
      'synthetic_analyzer_with_external_protocol',
    );
    expect(result.allowedOperations).toContain('synthetic_prepare_workflow');
    expect(result.allowedOperations).toContain(
      'synthetic_prepare_preference_change',
    );
    expect(result.allowedOperations).not.toContain(
      'synthetic_analyze_attachment',
    );
    expect(result.contextManifest.tool_contracts).toEqual(
      expect.objectContaining({
        synthetic_read: '5'.repeat(64),
        synthetic_prepare: '6'.repeat(64),
        synthetic_secure: '8'.repeat(64),
        synthetic_prepare_workflow: '9'.repeat(64),
        synthetic_prepare_preference_change: '9'.repeat(64),
        synthetic_analyzer_with_external_protocol: 'a'.repeat(64),
      }),
    );
    expect(f.tools.visible).toHaveBeenCalledExactlyOnceWith(
      f.manager,
      f.actor,
      ['/finance', '/nodia-ai'],
    );
  });
  it.each([null])(
    'rejects missing selection before live observation',
    async (rejected) => {
      const f = fixture();
      f.summary.selection = rejected as NodiaAiSelection | null;
      await expect(f.subject.observe(identity, f.summary)).rejects.toThrow(
        'mode_unavailable',
      );
      expect(f.adapter.observe).not.toHaveBeenCalled();
    },
  );
  it('serialized or manufactured observations cannot forge the server-private capability', async () => {
    const f = fixture();
    const observation = await f.subject.observe(identity, f.summary);
    await expect(
      f.subject.prepare(
        f.manager,
        f.actor,
        f.chat,
        now,
        JSON.parse(JSON.stringify(observation)),
      ),
    ).rejects.toThrow('eligibility_changed');
    expect(f.adapter.verifyConfiguration).not.toHaveBeenCalled();
  });
  it.each([
    'actor',
    'session',
    'conversation',
    'revision',
    'connection',
    'model',
    'mode',
    'effort',
  ])('rejects changed %s at transactional admission', async (field) => {
    const f = fixture();
    const observation = await f.subject.observe(identity, f.summary);
    if (field === 'actor') f.actor.actorId = '3';
    if (field === 'session') f.actor.sessionId = 'another-session';
    if (field === 'conversation') f.chat.id = 'another-chat';
    if (field === 'revision') f.chat.revision++;
    if (field === 'connection') f.chat.selected_connection_id = '3';
    if (field === 'model') f.chat.selected_model_id = 'another-model';
    if (field === 'mode') f.chat.selected_mode = 'api_key';
    if (field === 'effort') f.chat.selected_effort_id = 'high';
    await expect(
      f.subject.prepare(f.manager, f.actor, f.chat, now, observation),
    ).rejects.toThrow('eligibility_changed');
    expect(f.adapter.verifyConfiguration).not.toHaveBeenCalled();
    expect(f.knowledge.execute).not.toHaveBeenCalled();
  });
  it.each([-1, 300001, NaN])(
    'rejects stale, future or invalid observation age %s',
    async (age) => {
      const f = fixture();
      const observation = await f.subject.observe(identity, f.summary);
      await expect(
        f.subject.prepare(
          f.manager,
          f.actor,
          f.chat,
          new Date(now.getTime() + age),
          observation,
        ),
      ).rejects.toThrow('eligibility_changed');
    },
  );
  it.each(['unavailable', 'resource'])(
    'rejects %s before publishing grant/context',
    async (field) => {
      const f = fixture();
      if (field === 'unavailable') f.eligibility.available = false;
      else f.eligibility.resourceKey = null as unknown as string;
      const observation = await f.subject.observe(identity, f.summary);
      await expect(
        f.subject.prepare(f.manager, f.actor, f.chat, now, observation),
      ).rejects.toThrow('mode_unavailable');
      expect(f.knowledge.execute).not.toHaveBeenCalled();
    },
  );
  it('does not load knowledge or create a grant after configuration revocation', async () => {
    const f = fixture();
    const observation = await f.subject.observe(identity, f.summary);
    f.adapter.verifyConfiguration.mockRejectedValueOnce(
      new Error('configuration-revoked'),
    );
    await expect(
      f.subject.prepare(f.manager, f.actor, f.chat, now, observation),
    ).rejects.toThrow('configuration-revoked');
    expect(f.knowledge.execute).not.toHaveBeenCalled();
  });
  it('propagates an explicit selection rejection instead of granting every visible tool', async () => {
    const f = fixture();
    const observation = await f.subject.observe(identity, f.summary);
    f.selector.execute.mockImplementationOnce(() => {
      throw new Error('nodia_ai:tool_catalog_limit');
    });
    await expect(
      f.subject.prepare(f.manager, f.actor, f.chat, now, observation),
    ).rejects.toThrow('nodia_ai:tool_catalog_limit');
    expect(f.selector.execute).toHaveBeenCalledTimes(1);
  });
  it.each([
    ['tool_selection_unknown', 400],
    ['tool_selection_changed', 409],
    ['capability_denied', 403],
    ['tool_catalog_limit', 503],
    ['tool_selection_unpublished', 503],
  ] as const)(
    'maps trusted selection rejection %s to HTTP %s',
    async (code, status) => {
      const f = fixture();
      const observation = await f.subject.observe(identity, f.summary);
      f.selector.execute.mockImplementationOnce(() => {
        throw new NodiaAiKnownPreDispatchError(`nodia_ai:${code}`);
      });
      await expect(
        f.subject.prepare(f.manager, f.actor, f.chat, now, observation),
      ).rejects.toMatchObject({ status });
    },
  );
});

describe('API admission binding', () => {
  function apiFixture() {
    const f = fixture();
    f.summary.selection!.mode = 'api_key';
    f.chat.selected_mode = 'api_key';
    Object.assign(f.eligibility, {
      source: 'api_configuration_and_catalog',
      adapterContractVersion: 'nodia-ai-api-chat/1',
      supportsMcp: false,
      supportsTools: true,
      resourceKey: 'api-connection:' + 'a'.repeat(64),
      adapterIdentity: {
        providerKey: 'openai',
        contractVersion: 'nodia-ai-api-chat/1',
        connectionId: '2',
      },
      verifiedModalities: [],
      verifiedAttachmentMediaTypes: [],
    });
    return f;
  }
  it.each([
    { supportsTools: true, authorizedReads: true, catalogIntent: true, profileId: 'product_catalog_reads' },
    { supportsTools: false, authorizedReads: true, catalogIntent: true, profileId: undefined },
    { supportsTools: true, authorizedReads: false, catalogIntent: true, profileId: undefined },
    { supportsTools: true, authorizedReads: true, catalogIntent: false, profileId: undefined },
  ])('chooses the catalog execution profile only for an authorized API read with tools', async ({
    supportsTools,
    authorizedReads,
    catalogIntent,
    profileId,
  }) => {
    const f = apiFixture();
    Object.assign(f.eligibility, { supportsTools });
    f.tools.visible.mockResolvedValue([
      { capabilityId: 'nodia_businesses_list', toolName: 'nodia_businesses_list', kind: 'read' },
      ...(authorizedReads
        ? [{ capabilityId: 'nodia_products_list', toolName: 'nodia_products_list', kind: 'read' }]
        : []),
    ]);
    const observed = await f.subject.observe(identity, f.summary, {
      productCatalogText: catalogIntent ? 'Lista los productos y sus precios' : 'Explica mi catálogo',
    });
    const prepared = await f.subject.prepare(f.manager, f.actor, f.chat, now, observed);

    expect(f.selector.execute).toHaveBeenCalledWith(expect.objectContaining({ profileId }));
    if (profileId) {
      expect(prepared.contextManifest.tool_selection).toMatchObject({ phase: 'execution' });
      expect(prepared.contextManifest.tool_contracts).not.toHaveProperty('nodia_capabilities_select');
    }
  });

  it('freezes API function-calling identity and the same scoped grant without claiming native capabilities', async () => {
    const f = apiFixture();
    const observed = await f.subject.observe(identity, f.summary);
    const prepared = await f.subject.prepare(
      f.manager,
      f.actor,
      f.chat,
      now,
      observed,
    );
    expect(prepared.selection.mode).toBe('api_key');
    expect(prepared.contextManifest).toHaveProperty('adapter_identity', {
      provider_key: 'openai',
      contract_version: 'nodia-ai-api-chat/1',
      connection_id: '2',
    });
    expect(prepared.contextManifest.verified_attachment_media_types).toEqual(
      [],
    );
    expect(prepared.allowedOperations).toContain('nodia_knowledge_index');
    expect(prepared.grantScope).toEqual({
      schema_version: 1,
      module_routes: ['/finance', '/nodia-ai'],
    });
    expect(f.adapter.verifyConfiguration).toHaveBeenCalledWith(
      f.summary.selection,
      '2'.repeat(64),
      f.manager,
    );
  });
  it.each(['connection', 'contract', 'resource', 'fake_mcp'] as const)(
    'rejects forged API %s before admission',
    async (change) => {
      const f = apiFixture();
      if (change === 'connection')
        Object.assign(f.eligibility, {
          adapterIdentity: {
            providerKey: 'openai',
            contractVersion: 'nodia-ai-api-chat/1',
            connectionId: '9',
          },
        });
      if (change === 'contract')
        Object.assign(f.eligibility, {
          adapterContractVersion: 'nodia-ai-codex-chat/1',
        });
      if (change === 'resource')
        f.eligibility.resourceKey = 'codex-profile:' + 'a'.repeat(64);
      if (change === 'fake_mcp') f.eligibility.supportsMcp = true;
      await expect(f.subject.observe(identity, f.summary)).rejects.toThrow(
        'eligibility_changed',
      );
      expect(f.adapter.verifyConfiguration).not.toHaveBeenCalled();
    },
  );
});
