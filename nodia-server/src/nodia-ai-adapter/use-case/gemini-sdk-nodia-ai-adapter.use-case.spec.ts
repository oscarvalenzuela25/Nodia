import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import type { NodiaAiRuntimePolicy } from '../../nodia-ai-runtime/config/runtime-policy.js';
import {
  GEMINI_SDK_PRODUCT_UPDATE_PROFILE,
  GEMINI_SDK_PRODUCT_UPDATE_TOOL,
} from '../gemini-sdk-chat-policy.js';
import type { NodiaAiAdapterTransport } from '../nodia-ai-adapter.service.js';
import type { NodiaAiAdapterRequest } from '../types/nodia-ai-adapter.types.js';
import type { GeminiNodiaAiAdapterUseCase } from './gemini-nodia-ai-adapter.use-case.js';
import { GeminiSdkNodiaAiAdapterUseCase } from './gemini-sdk-nodia-ai-adapter.use-case.js';

vi.mock('../../config/envs.config.js', () => ({
  envs: { NODIA_AI_GEMINI_SDK_CONNECTION_ID: '4' },
}));

const policy = JSON.parse(
  readFileSync(
    new URL(
      '../../../../docs/mvp/nodia-ai-v1-runtime-policy.json',
      import.meta.url,
    ),
    'utf8',
  ),
) as NodiaAiRuntimePolicy;
const identity = {
  providerKey: 'gemini',
  contractVersion: 'nodia-ai-gemini-sdk-chat/1',
  connectionId: '4',
} as const;

async function fixture() {
  const trace: string[] = [];
  const events: Record<string, unknown>[] = [];
  const request = vi.fn<NodiaAiAdapterTransport['request']>(
    async (path, value) => {
      if (path.endsWith('/observe'))
        return {
          available: true,
          reason: null,
          resource_key: `gemini-profile:${'a'.repeat(64)}`,
          session_generation: 'b'.repeat(32),
          supports_tools: true,
        };
      if (path.endsWith('/start'))
        return { attempt_id: attemptId, state: 'running' };
      if (path.endsWith('/events')) {
        const event = events[(value as { after: number }).after];
        expect(event).toBeDefined();
        return {
          attempt_id: attemptId,
          state: event.kind === 'answer' ? 'completed' : 'running',
          events: [event],
        };
      }
      if (path.endsWith('/reply')) {
        trace.push(`reply:${(value as { seq: number }).seq}`);
        return { accepted: true };
      }
      if (path.endsWith('/cancel')) {
        trace.push('cancel');
        return {};
      }
      throw Error('unexpected private route');
    },
  );
  const subject = new GeminiSdkNodiaAiAdapterUseCase(
    { request },
    {
      configurationGeneration: async () => 'configuration',
    } as unknown as GeminiNodiaAiAdapterUseCase,
    policy,
  );
  const selection = {
    mode: 'agentic',
    connection_id: '4',
    model_id: 'exact-fixture-model',
    effort_id: 'medium',
  } as const;
  const attemptId = 'eadf13a7-4182-4793-b143-869529a38c49';
  const observation = await subject.observe(selection);
  const onProviderDispatch = vi.fn<
    NonNullable<NodiaAiAdapterRequest['onProviderDispatch']>
  >(async (ordinal) => {
    trace.push(`reserve:${ordinal}`);
  });
  const onToolCall = vi.fn<NonNullable<NodiaAiAdapterRequest['onToolCall']>>(
    async ({ name }) => {
      trace.push(name);
      return { total: 1 };
    },
  );
  const input: NodiaAiAdapterRequest = {
    attemptId,
    selection,
    canonicalPrompt: 'Fixture Productos',
    deadlineAt: new Date(Date.now() + 20_000),
    resourceKey: observation.resourceKey!,
    sessionGeneration: observation.sessionGeneration,
    configurationGeneration: observation.configurationGeneration,
    adapterIdentity: identity,
    onProviderDispatch,
    onLeaseCheck: async () => undefined,
    onToolCall,
    tools: ['nodia_businesses_list', 'nodia_products_list'].map((name) => ({
      name,
      description: 'Fixture',
      inputSchema: { type: 'object', additionalProperties: false },
    })),
  };
  const proof = {
    attempt_id: attemptId,
    operation_ref: attemptId,
    terminal_proof_id: '1797da24-fc13-4f29-a252-9562e071ca36',
    resource_key: input.resourceKey,
    session_generation: input.sessionGeneration,
    process_closed: true,
    outcome: 'completed',
    observed_at: new Date().toISOString(),
  };
  events.push(
    { seq: 1, kind: 'dispatch', ordinal: 1 },
    {
      seq: 2,
      kind: 'tool_call',
      call_id: 'business-id',
      name: 'nodia_businesses_list',
      arguments: { page: 1 },
    },
    { seq: 3, kind: 'dispatch', ordinal: 2 },
    {
      seq: 4,
      kind: 'tool_call',
      call_id: 'products-id',
      name: 'nodia_products_list',
      arguments: { q: { business_id_eq: 'fixture' } },
    },
    { seq: 5, kind: 'dispatch', ordinal: 3 },
    { seq: 6, kind: 'answer', text: 'Un producto', proof },
  );
  return {
    subject,
    input,
    request,
    trace,
    onProviderDispatch,
    onToolCall,
    events,
    proof,
  };
}

describe('Gemini SDK private attempt', () => {
  it('reserves each exchange before replying to the owning host and accepts the bound terminal proof', async () => {
    const f = await fixture();
    const answer = await f.subject.execute(f.input);
    expect(f.trace).toEqual([
      'reserve:1',
      'reply:1',
      'nodia_businesses_list',
      'reply:2',
      'reserve:2',
      'reply:3',
      'nodia_products_list',
      'reply:4',
      'reserve:3',
      'reply:5',
    ]);
    expect(answer).toMatchObject({
      text: 'Un producto',
      terminalProof: { adapterIdentity: identity, processClosed: true },
    });
    expect(f.onToolCall.mock.calls[1][0]).toEqual({
      callId: 'products-id',
      name: 'nodia_products_list',
      arguments: { q: { business_id_eq: 'fixture' } },
    });
  });
  it('stops after a refused continuation permit without sending the reply or replaying', async () => {
    const f = await fixture();
    f.onProviderDispatch.mockImplementation(async (ordinal) => {
      if (ordinal === 2) throw Error('execution_limit');
    });
    await expect(f.subject.execute(f.input)).rejects.toMatchObject({
      outcome: 'unknown',
    });
    expect(f.trace).toEqual([
      'reply:1',
      'nodia_businesses_list',
      'reply:2',
      'cancel',
    ]);
    expect(f.onProviderDispatch).toHaveBeenCalledTimes(2);
  });
  it('accepts text-only completion with one reserved dispatch and no business callbacks', async () => {
    const f = await fixture();
    f.events.splice(1, 5, { seq: 2, kind: 'answer', text: 'Hola', proof: f.proof });
    const answer = await f.subject.execute({
      ...f.input, geminiSdkToolProfile: 'business_reads', tools: [], onToolCall: undefined,
    });
    expect(answer).toMatchObject({ kind: 'answer', text: 'Hola' });
    expect(f.onProviderDispatch.mock.calls.map(([ordinal]) => ordinal)).toEqual([1]);
    expect(f.onToolCall).not.toHaveBeenCalled();
    expect(f.request).toHaveBeenCalledWith(
      expect.stringMatching(/\/start$/),
      expect.objectContaining({ tool_profile: 'business_reads', tools: [] }),
      expect.any(AbortSignal),
      true,
    );
  });
  it('projects only exact attested media and forwards original bytes with the configuration identity', async () => {
    const f = await fixture();
    f.request.mockResolvedValueOnce({
      available: true, reason: null, resource_key: f.input.resourceKey,
      session_generation: f.input.sessionGeneration, supports_tools: true,
      attachment_media_types: ['application/pdf', 'audio/wav'],
    });
    const observation = await f.subject.observe(f.input.selection);
    expect(observation.verifiedAttachmentMediaTypes).toEqual(['application/pdf', 'audio/wav']);
    expect(observation.verifiedModalities).toEqual(['pdf', 'audio']);
    const bytes = Buffer.from('Synthetic original', 'utf8');
    const file = {
      kind: 'pdf' as const, media_type: 'application/pdf',
      sha256: createHash('sha256').update(bytes).digest('hex'), content_base64: bytes.toString('base64'),
    };
    f.events.splice(1, 5, { seq: 2, kind: 'answer', text: 'Resultado', proof: f.proof });
    const input = {
      ...f.input, geminiSdkToolProfile: 'business_reads' as const, tools: [], onToolCall: undefined,
    };
    await expect(f.subject.execute({
      ...input, attachments: [{ ...file, sha256: '0'.repeat(64) }],
    })).rejects.toMatchObject({ code: 'adapter_invalid_attachments', outcome: 'not_dispatched' });
    expect(f.request).not.toHaveBeenCalledWith(expect.stringMatching(/\/start$/), expect.anything(), expect.anything(), true);
    await expect(f.subject.execute({ ...input, attachments: [file] })).resolves.toMatchObject({ text: 'Resultado' });
    expect(f.request).toHaveBeenCalledWith(
      expect.stringMatching(/\/start$/),
      expect.objectContaining({ configuration_generation: input.configurationGeneration, attachments: [file] }),
      expect.any(AbortSignal),
      true,
    );
  });
  it('rejects a tool callback handler omission before starting a tool-enabled turn', async () => {
    const f = await fixture();
    await expect(f.subject.execute({ ...f.input, onToolCall: undefined }))
      .rejects.toMatchObject({ code: 'sdk_pilot_scope_unsupported' });
    expect(f.request).not.toHaveBeenCalledWith(expect.stringMatching(/\/start$/), expect.anything(), expect.anything(), true);
  });
  it('allows repeated reads with distinct call IDs and rejects a callback outside the catalog', async () => {
    const f = await fixture();
    const input = { ...f.input, geminiSdkToolProfile: 'business_reads' as const, tools: [{
      ...f.input.tools![0], name: 'nodia_providers_list',
    }] };
    f.events[1].name = 'nodia_providers_list';
    f.events[3].name = 'nodia_providers_list';
    await expect(f.subject.execute(input)).resolves.toMatchObject({ kind: 'answer' });
    expect(f.onToolCall.mock.calls.map(([call]) => [call.name, call.callId])).toEqual([
      ['nodia_providers_list', 'business-id'],
      ['nodia_providers_list', 'products-id'],
    ]);
    const outsideCatalog = await fixture();
    await expect(outsideCatalog.subject.execute({
      ...outsideCatalog.input, geminiSdkToolProfile: 'business_reads', tools: input.tools,
    })).rejects.toMatchObject({ code: 'sdk_chat_protocol_invalid' });
    expect(outsideCatalog.onToolCall).not.toHaveBeenCalled();
    expect(outsideCatalog.trace).toEqual(['reserve:1', 'reply:1', 'cancel']);
  });
  it('routes the published Product update preparer through the authorized callback', async () => {
    const f = await fixture();
    const arguments_ = { partial: { business_id: 'business', id: '31', command: { is_active: false } } };
    f.events[1].name = 'nodia_products_list';
    f.events[3].name = GEMINI_SDK_PRODUCT_UPDATE_TOOL;
    f.events[3].arguments = arguments_;
    const lookup = f.input.tools![1];
    const tools = [lookup, { ...lookup, name: GEMINI_SDK_PRODUCT_UPDATE_TOOL }];

    await expect(f.subject.execute({
      ...f.input, geminiSdkToolProfile: GEMINI_SDK_PRODUCT_UPDATE_PROFILE, tools,
    })).resolves.toMatchObject({ kind: 'answer' });

    expect(f.onToolCall).toHaveBeenNthCalledWith(2, {
      callId: 'products-id', name: GEMINI_SDK_PRODUCT_UPDATE_TOOL, arguments: arguments_,
    }, expect.any(AbortSignal));
    expect(f.onProviderDispatch.mock.calls.map(([ordinal]) => ordinal)).toEqual([1, 2, 3]);
    expect(f.request).toHaveBeenCalledWith(
      expect.stringMatching(/\/start$/),
      expect.objectContaining({
        tool_profile: GEMINI_SDK_PRODUCT_UPDATE_PROFILE,
        tools: tools.map(({ name, description, inputSchema }) => ({ name, description, input_schema: inputSchema })),
      }),
      expect.any(AbortSignal),
      true,
    );
  });
  it('rejects a proposal catalog without the exact Product preparer or with an extra preparer', async () => {
    const f = await fixture();
    const lookup = f.input.tools![1];
    const preparer = { ...lookup, name: GEMINI_SDK_PRODUCT_UPDATE_TOOL };
    for (const tools of [
      [lookup],
      [lookup, preparer, { ...lookup, name: 'nodia_sales_prepare_create' }],
    ]) {
      await expect(f.subject.execute({
        ...f.input, geminiSdkToolProfile: GEMINI_SDK_PRODUCT_UPDATE_PROFILE, tools,
      })).rejects.toMatchObject({ code: 'sdk_pilot_scope_unsupported' });
    }
    expect(f.onProviderDispatch).not.toHaveBeenCalled();
    expect(f.request.mock.calls.some(([path]) => path.endsWith('/start'))).toBe(false);
  });
  it('rejects a repeated or skipped ordinal and a terminal proof for another session', async () => {
    const changedOrdinal = await fixture();
    changedOrdinal.events[2].ordinal = 1;
    await expect(
      changedOrdinal.subject.execute(changedOrdinal.input),
    ).rejects.toMatchObject({ code: 'sdk_chat_protocol_invalid' });
    expect(changedOrdinal.onProviderDispatch).toHaveBeenCalledOnce();

    const changedProof = await fixture();
    changedProof.proof.session_generation = 'c'.repeat(32);
    await expect(
      changedProof.subject.execute(changedProof.input),
    ).rejects.toMatchObject({ code: 'adapter_terminal_proof_invalid' });
    expect(changedProof.trace.at(-1)).toBe('cancel');
  });
});
