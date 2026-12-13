import { Inject, Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import type { EntityManager } from 'typeorm';
import { envs } from '../../config/envs.config.js';
import type { NodiaAiSelection } from '../../nodia-ai-conversation/types/nodia-ai-persistence.types.js';
import {
  NODIA_AI_RUNTIME_POLICY,
  type NodiaAiRuntimePolicy,
} from '../../nodia-ai-runtime/config/runtime-policy.js';
import type { NodiaAiGeminiSdkRuntimeProofRequest } from '../../nodia-ai-runtime/types/reconciliation.types.js';
import {
  GEMINI_SDK_BUSINESS_PROFILE,
  GEMINI_SDK_ATTACHMENT_TOTAL_BYTES,
  GEMINI_SDK_CHAT_CONTRACT,
  GEMINI_SDK_CHAT_ROUTE,
  GEMINI_SDK_PRODUCT_TOOLS,
  GEMINI_SDK_PRODUCT_UPDATE_PROFILE,
  GEMINI_SDK_PRODUCT_UPDATE_TOOL,
  GEMINI_SDK_PRODUCT_UPDATE_TOOLS,
  type GeminiSdkToolProfile,
} from '../gemini-sdk-chat-policy.js';
import { parseNativeTerminalProof } from '../native-terminal-proof.js';
import { assertNativeAttachments, NODIA_AI_NATIVE_ATTACHMENT_COUNT } from '../native-attachments.js';
import { NodiaAiAdapterTransport } from '../nodia-ai-adapter.service.js';
import {
  isNodiaAiMcpToolDescriptorValid,
  isNodiaAiNativeFormatVerified,
  NodiaAiAdapterError,
  NODIA_AI_NATIVE_MEDIA_TYPES,
  NodiaAiAdapterPort,
  type NodiaAiAdapterObservation,
  type NodiaAiAdapterReply,
  type NodiaAiAdapterRequest,
  type NodiaAiContextMeasureInput,
  type NodiaAiContextMeasurement,
} from '../types/nodia-ai-adapter.types.js';
import { GeminiNodiaAiAdapterUseCase } from './gemini-nodia-ai-adapter.use-case.js';

const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/u;
const generation = /^[a-f0-9]{32}$/u;
const profile = /^gemini-profile:[a-f0-9]{64}$/u;
const maximumDispatches = 3;
const maximumBusinessTools = 16;
const maximumCatalogBytes = 128 * 1024;
const maxEventCount = maximumDispatches * 2;
// Allowance for the pinned harness envelope measured in GTC-01. The guard checks
// the actual encoded request, including continuations, before reserving a POST.
const initialEnvelopeAllowance = 16 * 1024;
const sdkPromptLimit = 180 * 1024;
const nativeMediaTypes = Object.keys(NODIA_AI_NATIVE_MEDIA_TYPES);
const observationFields = [
  'available', 'reason', 'resource_key', 'session_generation', 'supports_tools',
] as const;

function hasFields<T extends string>(
  value: unknown,
  ...fields: T[]
): value is Record<T, unknown> {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    Object.keys(value).length === fields.length &&
    fields.every((key) => Object.hasOwn(value, key))
  );
}

function text(value: unknown, limit: number): value is string {
  return (
    typeof value === 'string' &&
    value.trim().length > 0 &&
    Buffer.byteLength(value) <= limit
  );
}

function privateTools(
  tools: NodiaAiContextMeasureInput['tools'],
  toolProfile: GeminiSdkToolProfile = 'product_catalog_reads',
) {
  const names = new Set(tools?.map(({ name }) => name));
  const catalogMatches = toolProfile === 'product_catalog_reads'
    ? names.size === GEMINI_SDK_PRODUCT_TOOLS.length &&
      GEMINI_SDK_PRODUCT_TOOLS.every((name) => names.has(name))
    : toolProfile === GEMINI_SDK_PRODUCT_UPDATE_PROFILE
      ? names.has(GEMINI_SDK_PRODUCT_UPDATE_TOOL) &&
        [...names].every((name) => GEMINI_SDK_PRODUCT_UPDATE_TOOLS.includes(name))
      : toolProfile === GEMINI_SDK_BUSINESS_PROFILE && names.size <= maximumBusinessTools;
  if (
    !tools ||
    names.size !== tools.length ||
    !tools.every(
      (tool) => tool.name.startsWith('nodia_') && isNodiaAiMcpToolDescriptorValid(tool),
    ) ||
    !catalogMatches
  )
    throw new NodiaAiAdapterError(
      'sdk_pilot_scope_unsupported',
      'not_dispatched',
    );
  const catalog = tools.map(({ name, description, inputSchema }) => ({
    name,
    description,
    input_schema: inputSchema,
  }));
  if (Buffer.byteLength(JSON.stringify(catalog)) > maximumCatalogBytes)
    throw new NodiaAiAdapterError('context_limit', 'not_dispatched');
  return catalog;
}

function protocolError(): never {
  throw new NodiaAiAdapterError('sdk_chat_protocol_invalid', 'unknown');
}

@Injectable()
export class GeminiSdkNodiaAiAdapterUseCase extends NodiaAiAdapterPort {
  constructor(
    private readonly transport: NodiaAiAdapterTransport,
    private readonly geminiConfiguration: GeminiNodiaAiAdapterUseCase,
    @Inject(NODIA_AI_RUNTIME_POLICY)
    private readonly policy: NodiaAiRuntimePolicy,
  ) {
    super();
  }

  private async configurationGeneration(
    selection: NodiaAiSelection,
    manager?: EntityManager,
  ) {
    if (
      selection.mode !== 'agentic' ||
      selection.connection_id !== envs.NODIA_AI_GEMINI_SDK_CONNECTION_ID
    )
      throw new NodiaAiAdapterError(
        'adapter_configuration_changed',
        'not_dispatched',
      );
    const generation = await this.geminiConfiguration.configurationGeneration(
      selection,
      manager,
    );
    return createHash('sha256')
      .update(`${GEMINI_SDK_CHAT_CONTRACT}\0${generation}`)
      .digest('hex');
  }

  async verifyConfiguration(
    selection: NodiaAiSelection,
    expected: string,
    manager?: EntityManager,
  ) {
    if ((await this.configurationGeneration(selection, manager)) !== expected)
      throw new NodiaAiAdapterError(
        'adapter_configuration_changed',
        'not_dispatched',
      );
  }

  async observe(
    selection: NodiaAiSelection,
    signal?: AbortSignal,
  ): Promise<NodiaAiAdapterObservation> {
    const configurationGeneration =
      await this.configurationGeneration(selection);
    const timeout = AbortSignal.timeout(30_000);
    const value = await this.transport.request(
      `${GEMINI_SDK_CHAT_ROUTE}/observe`,
      {
        model_id: selection.model_id,
        effort_id: selection.effort_id,
        configuration_generation: configurationGeneration,
      },
      signal ? AbortSignal.any([signal, timeout]) : timeout,
    );
    if (
      (!hasFields(value, ...observationFields) &&
        !hasFields(value, ...observationFields, 'attachment_media_types')) ||
      typeof value.available !== 'boolean' ||
      typeof value.supports_tools !== 'boolean' ||
      value.supports_tools !== value.available ||
      !(
        value.resource_key === null ||
        (typeof value.resource_key === 'string' &&
          profile.test(value.resource_key))
      ) ||
      !(
        value.session_generation === null ||
        (typeof value.session_generation === 'string' &&
          generation.test(value.session_generation))
      )
    )
      throw new NodiaAiAdapterError(
        'adapter_invalid_observation',
        'not_dispatched',
      );
    const formats = 'attachment_media_types' in value ? value.attachment_media_types : [];
    if (!Array.isArray(formats) || formats.length > nativeMediaTypes.length ||
        new Set(formats).size !== formats.length ||
        !formats.every((mime): mime is keyof typeof NODIA_AI_NATIVE_MEDIA_TYPES =>
          typeof mime === 'string' && Object.hasOwn(NODIA_AI_NATIVE_MEDIA_TYPES, mime)))
      throw new NodiaAiAdapterError('adapter_invalid_observation', 'not_dispatched');
    if (!value.available) {
      if (!text(value.reason, 128) || !/^[a-z][a-z0-9_]*$/.test(value.reason))
        throw new NodiaAiAdapterError(
          'adapter_invalid_observation',
          'not_dispatched',
        );
      throw new NodiaAiAdapterError(value.reason, 'not_dispatched');
    }
    if (
      value.reason !== null ||
      value.resource_key === null ||
      value.session_generation === null
    )
      throw new NodiaAiAdapterError(
        'adapter_invalid_observation',
        'not_dispatched',
      );
    await this.verifyConfiguration(selection, configurationGeneration);
    return {
      source: 'gemini_sdk_live_session_and_catalog',
      adapterContractVersion: GEMINI_SDK_CHAT_CONTRACT,
      adapterIdentity: {
        providerKey: 'gemini',
        contractVersion: GEMINI_SDK_CHAT_CONTRACT,
        connectionId: selection.connection_id,
      },
      available: true,
      observedAt: new Date(),
      configurationGeneration,
      sessionGeneration: value.session_generation,
      resourceKey: value.resource_key,
      supportsMcp: false,
      supportsTools: true,
      verifiedAttachmentMediaTypes: formats,
      verifiedModalities: [...new Set(formats.map((mime) => NODIA_AI_NATIVE_MEDIA_TYPES[mime]))],
      reason: null,
    };
  }

  async measureContext(
    input: NodiaAiContextMeasureInput,
    signal?: AbortSignal,
  ): Promise<NodiaAiContextMeasurement> {
    signal?.throwIfAborted();
    if (input.attachments && (
      input.attachments.length > NODIA_AI_NATIVE_ATTACHMENT_COUNT ||
      input.attachments.some(({ kind, media_type: mime }) =>
        mime === undefined ? !Object.values(NODIA_AI_NATIVE_MEDIA_TYPES).includes(kind) :
          !isNodiaAiNativeFormatVerified(nativeMediaTypes, kind, mime))
    ))
      throw new NodiaAiAdapterError(
        'sdk_pilot_scope_unsupported',
        'not_dispatched',
      );
    const maxUtf8Bytes = this.policy.results.assembled_context_utf8_bytes;
    if (!text(input.canonicalPrompt, Math.min(maxUtf8Bytes, sdkPromptLimit)))
      throw new NodiaAiAdapterError('context_limit', 'not_dispatched');
    const tools = privateTools(input.tools, input.geminiSdkToolProfile);
    const canonicalUtf8Bytes = Buffer.byteLength(input.canonicalPrompt);
    const catalogUtf8Bytes = Buffer.byteLength(JSON.stringify(tools));
    const overheadUtf8Bytes =
      initialEnvelopeAllowance +
      Buffer.byteLength(JSON.stringify(input.canonicalPrompt)) -
      canonicalUtf8Bytes;
    return {
      measurementContractVersion: 'nodia-ai-context-budget/1',
      measurementScope: 'initial_sdk_input',
      measurementKind: 'upper_bound',
      canonicalUtf8Bytes,
      catalogUtf8Bytes,
      overheadUtf8Bytes,
      totalUtf8Bytes: canonicalUtf8Bytes + catalogUtf8Bytes + overheadUtf8Bytes,
      maxUtf8Bytes,
      modelContextTokens: null,
      firstMcpListingUpperBoundUtf8Bytes: 0,
    };
  }

  async execute(
    request: NodiaAiAdapterRequest,
    signal?: AbortSignal,
  ): Promise<NodiaAiAdapterReply> {
    const {
      selection,
      adapterIdentity,
      onProviderDispatch,
      onToolCall,
      onLeaseCheck,
    } = request;
    if (
      !adapterIdentity ||
      adapterIdentity.providerKey !== 'gemini' ||
      adapterIdentity.contractVersion !== GEMINI_SDK_CHAT_CONTRACT ||
      adapterIdentity.connectionId !== selection.connection_id ||
      !uuid.test(request.attemptId) ||
      !profile.test(request.resourceKey) ||
      !generation.test(request.sessionGeneration) ||
      !onProviderDispatch ||
      !onLeaseCheck ||
      request.imageGeneration
    )
      throw new NodiaAiAdapterError(
        'sdk_pilot_scope_unsupported',
        'not_dispatched',
      );
    assertNativeAttachments(request.attachments, GEMINI_SDK_ATTACHMENT_TOTAL_BYTES);
    const measure = await this.measureContext(request, signal);
    if (measure.totalUtf8Bytes > measure.maxUtf8Bytes)
      throw new NodiaAiAdapterError('context_limit', 'not_dispatched');
    await this.verifyConfiguration(selection, request.configurationGeneration);

    const seconds = Math.min(
      this.policy.timing.provider_dispatch_seconds,
      Math.floor((request.deadlineAt.getTime() - Date.now()) / 1000),
    );
    if (!Number.isFinite(seconds) || seconds < 1)
      throw new NodiaAiAdapterError(
        'sdk_chat_deadline_expired',
        'not_dispatched',
      );
    const timeout = AbortSignal.timeout(seconds * 1000);
    const abort = signal ? AbortSignal.any([signal, timeout]) : timeout;
    const expected: NodiaAiGeminiSdkRuntimeProofRequest = {
      engine: 'agentic',
      attemptId: request.attemptId,
      operationRef: request.attemptId,
      resourceKey: request.resourceKey,
      sessionGeneration: request.sessionGeneration,
      adapterIdentity,
    };
    const reference = {
      resource_key: expected.resourceKey,
      session_generation: expected.sessionGeneration,
      operation_ref: expected.operationRef,
    };
    const path = `${GEMINI_SDK_CHAT_ROUTE}/attempts/${request.attemptId}`;
    const toolProfile = request.geminiSdkToolProfile ?? 'product_catalog_reads';
    const productCatalog = toolProfile === 'product_catalog_reads';
    const tools = privateTools(request.tools, toolProfile);
    if (tools.length > 0 && !onToolCall)
      throw new NodiaAiAdapterError('sdk_pilot_scope_unsupported', 'not_dispatched');
    const authorizedNames = new Set(tools.map(({ name }) => name));
    await onLeaseCheck(abort);
    abort.throwIfAborted();
    try {
      const start = await this.transport.request(
        `${GEMINI_SDK_CHAT_ROUTE}/start`,
        {
          attempt_id: expected.attemptId,
          model_id: selection.model_id,
          effort_id: selection.effort_id,
          canonical_prompt: request.canonicalPrompt,
          resource_key: reference.resource_key,
          session_generation: reference.session_generation,
          configuration_generation: request.configurationGeneration,
          timeout_seconds: seconds,
          ...(request.attachments?.length ? { attachments: request.attachments } : {}),
          ...(productCatalog ? {} : { tool_profile: toolProfile }),
          tools,
        },
        abort,
        true,
      );
      if (
        !hasFields(start, 'attempt_id', 'state') ||
        start.attempt_id !== expected.attemptId ||
        start.state !== 'running'
      )
        protocolError();

      let cursor = 0;
      let dispatches = 0;
      let lastToolDispatch = 0;
      const calls = new Set<string>();
      const names = new Set<string>();
      while (!abort.aborted) {
        const snapshot = await this.transport.request(
          `${path}/events`,
          { ...reference, after: cursor },
          abort,
          true,
        );
        if (
          !hasFields(snapshot, 'attempt_id', 'state', 'events') ||
          snapshot.attempt_id !== expected.attemptId ||
          !Array.isArray(snapshot.events) ||
          snapshot.events.length + cursor > maxEventCount
        )
          protocolError();
        if (snapshot.state === 'unknown')
          throw new NodiaAiAdapterError('sdk_chat_outcome_unknown', 'unknown');
        if (snapshot.state !== 'running' && snapshot.state !== 'completed')
          protocolError();

        // One pending request at a time. A terminal snapshot is published only after local close.
        if (snapshot.events.length > 1) protocolError();
        const event: unknown = snapshot.events[0];
        if (event === undefined && snapshot.state === 'running') {
          await delay(180, undefined, { signal: abort });
          continue;
        }
        const seq = ++cursor;
        let reply: object;
        if (snapshot.state === 'completed') {
          if (
            !hasFields(event, 'seq', 'kind', 'text', 'proof') ||
            event.kind !== 'answer' ||
            event.seq !== seq ||
            !text(event.text, this.policy.results.assistant_text_utf8_bytes) ||
            (productCatalog && calls.size === 0) ||
            dispatches !== calls.size + 1 ||
            dispatches <= lastToolDispatch
          )
            protocolError();
          const terminalProof = parseNativeTerminalProof(event.proof, expected);
          if (terminalProof.outcome !== 'completed') protocolError();
          return { kind: 'answer', text: event.text, terminalProof };
        }
        if (
          hasFields(event, 'seq', 'kind', 'ordinal') &&
          event.kind === 'dispatch'
        ) {
          if (
            event.seq !== seq ||
            event.ordinal !== dispatches + 1 ||
            event.ordinal >
              Math.min(
                maximumDispatches,
                this.policy.budget.provider_dispatches_per_run,
              ) ||
            (dispatches > 0 && lastToolDispatch !== dispatches)
          )
            protocolError();
          await onProviderDispatch(event.ordinal, abort);
          dispatches = event.ordinal;
          reply = { permit: true };
        } else if (
          hasFields(event, 'seq', 'kind', 'call_id', 'name', 'arguments') &&
          event.kind === 'tool_call'
        ) {
          if (
            event.seq !== seq ||
            !onToolCall ||
            dispatches <= lastToolDispatch ||
            typeof event.call_id !== 'string' ||
            !/^[!-~]{1,512}$/u.test(event.call_id) ||
            calls.has(event.call_id) ||
            typeof event.name !== 'string' ||
            !authorizedNames.has(event.name) ||
            dispatches >= maximumDispatches ||
            (productCatalog &&
              (names.has(event.name) ||
                (event.name === 'nodia_products_list' && !names.has('nodia_businesses_list'))))
          )
            protocolError();
          await onLeaseCheck(abort);
          const result = await onToolCall(
            {
              callId: event.call_id,
              name: event.name,
              arguments: event.arguments,
            },
            abort,
          );
          if (
            Buffer.byteLength(JSON.stringify(result)) >
            this.policy.results.tool_result_utf8_bytes
          )
            protocolError();
          calls.add(event.call_id);
          names.add(event.name);
          lastToolDispatch = dispatches;
          reply = { result };
        } else protocolError();
        abort.throwIfAborted();
        const accepted = await this.transport.request(
          `${path}/reply`,
          { ...reference, seq, ...reply },
          abort,
          true,
        );
        if (!hasFields(accepted, 'accepted') || accepted.accepted !== true)
          protocolError();
      }
      throw new NodiaAiAdapterError('sdk_chat_outcome_unknown', 'unknown');
    } catch (error: unknown) {
      await this.transport
        .request(`${path}/cancel`, reference, AbortSignal.timeout(6000), true)
        .catch(() => undefined);
      const code =
        error instanceof NodiaAiAdapterError
          ? error.code
          : 'sdk_chat_outcome_unknown';
      throw new NodiaAiAdapterError(code, 'unknown');
    }
  }
}
