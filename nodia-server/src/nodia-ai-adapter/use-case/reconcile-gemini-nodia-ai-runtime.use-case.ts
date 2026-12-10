import { Injectable } from '@nestjs/common';
import { runtimeProofDescriptor } from '../../nodia-ai-runtime/use-case/runtime-reconciliation-descriptor.js';
import { GEMINI_SDK_CHAT_CONTRACT, GEMINI_SDK_CHAT_ROUTE } from '../gemini-sdk-chat-policy.js';
import { parseNativeTerminalProof } from '../native-terminal-proof.js';
import { NodiaAiAdapterTransport } from '../nodia-ai-adapter.service.js';
import {
  NodiaAiRuntimeReconciliationPort,
  type NodiaAiRuntimeProofRequest,
  type NodiaAiRuntimeTerminalProof,
} from '../../nodia-ai-runtime/types/reconciliation.types.js';

function record(input: unknown): Record<string, unknown> | null {
  return input !== null && typeof input === 'object' && !Array.isArray(input)
    ? (input as Record<string, unknown>)
    : null;
}
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
function attemptPath(request: NodiaAiRuntimeProofRequest): string {
  if (request.engine === 'agentic' &&
    request.adapterIdentity?.providerKey === 'gemini' &&
    request.adapterIdentity.contractVersion === GEMINI_SDK_CHAT_CONTRACT) {
    runtimeProofDescriptor(request);
    return `${GEMINI_SDK_CHAT_ROUTE}/attempts/${request.attemptId}`;
  }
  if (
    request.adapterIdentity !== undefined ||
    !['web', 'agentic'].includes(request.engine) ||
    !uuid.test(request.attemptId) ||
    !/^gemini-profile:[a-f0-9]{64}$/.test(request.resourceKey) ||
    !/^[a-f0-9]{32}$/.test(request.sessionGeneration) ||
    request.operationRef !== request.attemptId
  )
    throw Error('nodia_ai:invalid_reconciliation');
  return `/nodia-ai/${request.engine}/attempts/${request.attemptId}`;
}
function payload(request: NodiaAiRuntimeProofRequest) {
  return {
    resource_key: request.resourceKey,
    session_generation: request.sessionGeneration,
    operation_ref: request.operationRef,
  };
}
@Injectable()
export class ReconcileGeminiNodiaAiRuntimeUseCase extends NodiaAiRuntimeReconciliationPort {
  constructor(private readonly transport: NodiaAiAdapterTransport) {
    super();
  }
  async reconcile(
    request: NodiaAiRuntimeProofRequest,
    signal: AbortSignal,
  ): Promise<NodiaAiRuntimeTerminalProof> {
    const proof = await this.readProof(request, signal, false);
    if (!proof) throw Error('nodia_ai:invalid_terminal_proof');
    return proof;
  }

  async observeTerminal(request: NodiaAiRuntimeProofRequest, signal: AbortSignal) {
    if (request.engine !== 'agentic') return null;
    return this.readProof(request, signal, true);
  }

  private async readProof(
    request: NodiaAiRuntimeProofRequest,
    signal: AbortSignal,
    allowPending: boolean,
  ): Promise<NodiaAiRuntimeTerminalProof | null> {
    const path = `${attemptPath(request)}/reconcile`;
    let pending = false;
    const body = await (allowPending
      ? this.transport.request(path, payload(request), signal, false, (body, status) => {
          const code = record(body)?.code;
          pending = (status === 404 && code === 'native_proof_missing') ||
            (status === 409 && (
              code === 'native_operation_active_or_unverified' ||
              code === 'native_proof_missing' ||
              code === 'runtime_busy'
            ));
        })
      : this.transport.request(path, payload(request), signal)
    ).catch((error: unknown) => {
      if (pending) return null;
      throw error;
    });
    if (allowPending && pending && body === null) return null;
    try {
      return parseNativeTerminalProof(body, request);
    } catch {
      throw Error('nodia_ai:invalid_terminal_proof');
    }
  }
  async acknowledge(
    proof: NodiaAiRuntimeTerminalProof,
    signal: AbortSignal,
  ): Promise<void> {
    const path = attemptPath(proof);
    if (!uuid.test(proof.terminalProofId) || proof.processClosed !== true)
      throw Error('nodia_ai:invalid_terminal_proof');
    const response = record(
      await this.transport.request(
        `${path}/acknowledge`,
        { ...payload(proof), terminal_proof_id: proof.terminalProofId },
        signal,
      ),
    );
    if (
      !response ||
      Object.keys(response).length !== 1 ||
      response.acknowledged !== true
    )
      throw Error('nodia_ai:reconciliation_cleanup_pending');
  }
}
