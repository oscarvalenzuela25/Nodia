import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import type { NodiaAiSelection } from '../../nodia-ai-conversation/types/nodia-ai-persistence.types.js';
import {
  NodiaAiAdapterError,
  NodiaAiAdapterPort,
  type NodiaAiAdapterRequest,
  type NodiaAiContextMeasureInput,
} from '../types/nodia-ai-adapter.types.js';
import { GeminiNodiaAiAdapterUseCase } from './gemini-nodia-ai-adapter.use-case.js';
import { CodexNodiaAiAdapterUseCase } from './codex-nodia-ai-adapter.use-case.js';
import { ResolveNodiaAiAdapterUseCase } from './resolve-nodia-ai-adapter.use-case.js';
import { ApiNodiaAiAdapterUseCase } from './api-nodia-ai-adapter.use-case.js';
import { GeminiSdkNodiaAiAdapterUseCase } from './gemini-sdk-nodia-ai-adapter.use-case.js';

@Injectable()
export class RouteNodiaAiAdapterUseCase extends NodiaAiAdapterPort {
  constructor(
    private readonly resolver: ResolveNodiaAiAdapterUseCase,
    private readonly gemini: GeminiNodiaAiAdapterUseCase,
    private readonly codex: CodexNodiaAiAdapterUseCase,
    private readonly api: ApiNodiaAiAdapterUseCase,
    private readonly geminiSdk: GeminiSdkNodiaAiAdapterUseCase,
  ) {
    super();
  }

  private adapter(
    resolved: Awaited<ReturnType<ResolveNodiaAiAdapterUseCase['execute']>>,
  ): NodiaAiAdapterPort {
    if (resolved === 'api') return this.api;
    if (resolved === 'gemini_sdk') return this.geminiSdk;
    return resolved === 'gemini' ? this.gemini : this.codex;
  }
  async measureContext(
    input: NodiaAiContextMeasureInput,
    signal?: AbortSignal,
  ) {
    return this.adapter(await this.resolver.execute(input.selection)).measureContext(input, signal);
  }
  async observe(selection: NodiaAiSelection, signal?: AbortSignal) {
    return this.adapter(await this.resolver.execute(selection)).observe(selection, signal);
  }
  async verifyConfiguration(
    selection: NodiaAiSelection,
    generation: string,
    manager?: EntityManager,
  ) {
    return this.adapter(await this.resolver.execute(selection, manager)).verifyConfiguration(
      selection,
      generation,
      manager,
    );
  }
  async execute(request: NodiaAiAdapterRequest, signal?: AbortSignal) {
    const resolved = await this.resolver.execute(request.selection);
    if ((resolved === 'gemini_sdk') !== (request.adapterIdentity !== undefined))
      throw new NodiaAiAdapterError('adapter_configuration_changed', 'not_dispatched');
    return this.adapter(resolved).execute(request, signal);
  }
}
