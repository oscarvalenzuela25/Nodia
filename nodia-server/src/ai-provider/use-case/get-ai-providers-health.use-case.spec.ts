import { describe, it, expect, vi, beforeEach } from 'vitest';
import { GetAiProvidersHealthUseCase } from './get-ai-providers-health.use-case.js';
import type { AiProviderService } from '../ai-provider.service.js';
import type { GeminiService } from '../../common/ai/gemini.service.js';
import type { CodexRuntimeService } from '../../common/ai/codex/codex-runtime.service.js';
import type { AiProvider } from '../entities/ai-provider.entity.js';
import {
  AiConnectionMode,
  AiKeyHealthState,
} from '../types/ai-provider.types.js';

describe('GetAiProvidersHealthUseCase', () => {
  let useCase: GetAiProvidersHealthUseCase;
  let aiProviderServiceMock: Partial<AiProviderService>;
  let geminiServiceMock: Partial<GeminiService>;

  beforeEach(() => {
    aiProviderServiceMock = {
      findAllProviders: vi.fn().mockResolvedValue({
        data: [
          {
            id: '1',
            key: 'gemini',
            is_active: true,
            is_default: true,
            mode: AiConnectionMode.AGENTIC,
            use_agentic: true,
            fields: { selected_model: 'gemini-flash' },
            api_keys: [],
          },
          {
            id: '2',
            key: 'mistral',
            is_active: true,
            is_default: false,
            mode: AiConnectionMode.API_KEY,
            use_api_key: true,
            auto_rotate_api_keys: true,
            fields: {
              ocr_model: 'mistral-ocr-v1',
              selected_model: 'mistral-large-latest',
            },
            api_keys: [
              {
                id: 'k1',
                label: 'mistral-prod-primary',
                health_state: AiKeyHealthState.COOLDOWN,
                is_active: true,
              },
              {
                id: 'k2',
                label: 'mistral-prod-sec',
                health_state: AiKeyHealthState.VALID,
                is_active: true,
              },
            ],
          },
        ],
      }),
    };

    geminiServiceMock = {
      getModelsAndQuota: vi.fn(),
      getDualEngineStatus: vi.fn().mockResolvedValue({
        agentic: { available: false, authenticated: false },
      }),
    };

    useCase = new GetAiProvidersHealthUseCase(
      aiProviderServiceMock as AiProviderService,
      geminiServiceMock as GeminiService,
    );
  });

  it('detects unavailable Agentic adapter and generates incident alert', async () => {
    const result = await useCase.execute();

    expect(result.overallStatus).toBe('incident');
    expect(result.providers).toHaveLength(2);

    const geminiHealth = result.providers.find((p) => p.key === 'gemini');
    expect(geminiHealth?.status).toBe('expired');
    expect(geminiHealth?.statusBadge).toBe('INCIDENTE ACTIVO');
    expect(geminiHealth?.is_default).toBe(true);

    const incidentAlert = result.alerts.find((a) => a.provider === 'gemini');
    expect(incidentAlert).toBeDefined();
    expect(incidentAlert?.title).toContain('INCIDENTE ACTIVO');
    expect(incidentAlert?.title).toContain('MODO AGÉNTICO');
    expect(incidentAlert?.actionType).toBe('check_status');
  });
  it('checks independent Codex profiles and Gemini concurrently, retaining each session identity', async () => {
    const pending = new Map<
      string,
      (value: Awaited<ReturnType<CodexRuntimeService['snapshot']>>) => void
    >();
    const snapshot = vi.fn(
      (id: string) =>
        new Promise<Awaited<ReturnType<CodexRuntimeService['snapshot']>>>(
          (resolve) => pending.set(id, resolve),
        ),
    );
    const engines = {
      web: { engine: 'web', available: true, authenticated: false },
      agentic: { engine: 'agentic', available: false, authenticated: false },
    };
    const dual = vi.fn().mockResolvedValue(engines);
    vi.mocked(aiProviderServiceMock.findAllProviders!).mockResolvedValue({
      data: [
        {
          id: '41',
          key: 'openai',
          is_active: true,
          use_agentic: true,
          default_mode: 'agentic',
          fields: {},
        },
        {
          id: '42',
          key: 'openai',
          is_active: true,
          use_agentic: true,
          default_mode: 'agentic',
          fields: {},
        },
        {
          id: '43',
          key: 'gemini',
          is_active: true,
          use_agentic: true,
          default_mode: 'agentic',
          fields: {},
        },
      ] as unknown as AiProvider[],
    });
    const concurrent = new GetAiProvidersHealthUseCase(
      aiProviderServiceMock as AiProviderService,
      { ...geminiServiceMock, getDualEngineStatus: dual } as GeminiService,
      { snapshot } as unknown as CodexRuntimeService,
    );
    const result = concurrent.execute();
    await vi.waitFor(() => {
      expect(snapshot).toHaveBeenCalledTimes(2);
      expect(dual).toHaveBeenCalledOnce();
    });
    const session = {
      available: true,
      authenticated: false,
      planType: null,
      checkedAt: null,
      reason: 'codex_session_required',
      quotas: null,
      lastInferenceAt: null,
      usageAllowed: null,
    };
    pending.get('41')!({ ...session, authenticated: true });
    pending.get('42')!(session);
    const health = await result;
    expect(
      health.providers.find((p) => p.id === '41')?.codexSession?.authenticated,
    ).toBe(true);
    expect(
      health.providers.find((p) => p.id === '42')?.codexSession?.authenticated,
    ).toBe(false);
    expect(dual).toHaveBeenCalledOnce();
  });

  it.each([
    {
      name: 'a cold snapshot',
      session: { available: false, authenticated: null, reason: 'codex_runtime_unverified' },
      status: 'unverified',
      badge: 'SIN VERIFICAR',
      message: 'Estado de Codex sin verificar',
      alert: 'service_status_unknown',
      action: 'check_status',
    },
    {
      name: 'a profile lease held by another operation',
      session: { available: false, authenticated: null, reason: 'codex_profile_busy' },
      status: 'unverified',
      badge: 'SIN VERIFICAR',
      message: 'Estado de Codex sin verificar',
      alert: 'service_status_unknown',
      action: 'check_status',
    },
    {
      name: 'an observed unavailable runtime',
      session: { available: false, authenticated: null, reason: 'codex_runtime_unavailable' },
      status: 'degraded',
      badge: 'DEGRADADO',
      message: 'Runtime Codex no disponible',
      alert: 'agentic_adapter_unavailable',
      action: 'check_status',
    },
    {
      name: 'an observed missing login',
      session: { available: true, authenticated: false, reason: 'codex_session_required' },
      status: 'expired',
      badge: 'REQUIERE INICIAR SESIÓN',
      message: 'Codex requiere inicio de sesión',
      alert: 'agentic_session_required',
      action: 'authenticate_agentic',
    },
    {
      name: 'an authenticated account',
      session: { available: true, authenticated: true, reason: null },
      status: 'unverified',
      badge: 'SIN VERIFICAR',
      message: 'Runtime Codex disponible',
      alert: null,
      action: null,
    },
  ])('projects $name without starting an observation', async ({
    session, status, badge, message, alert, action,
  }) => {
    vi.mocked(aiProviderServiceMock.findAllProviders!).mockResolvedValue({
      data: [{
        id: '41',
        key: 'openai',
        is_active: true,
        use_agentic: true,
        default_mode: 'agentic',
        fields: { agentic: { selected_model: 'qa-model' } },
      }],
    } as Awaited<ReturnType<AiProviderService['findAllProviders']>>);
    const snapshot = vi.fn().mockResolvedValue({
      ...session,
      planType: null,
      checkedAt: null,
      quotas: null,
      lastInferenceAt: null,
      usageAllowed: null,
    });
    const observe = vi.fn();
    const openAiHealth = new GetAiProvidersHealthUseCase(
      aiProviderServiceMock as AiProviderService,
      geminiServiceMock as GeminiService,
      { snapshot, observe } as unknown as CodexRuntimeService,
    );

    const result = await openAiHealth.execute();

    expect(result.providers[0]).toMatchObject({
      status,
      statusBadge: badge,
      serviceState: message,
      lastCheck: null,
      codexSession: session,
    });
    if (alert) expect(result.alerts).toMatchObject([{ reason: alert, actionType: action }]);
    else expect(result.alerts).toEqual([]);
    expect(snapshot).toHaveBeenCalledExactlyOnceWith('41');
    expect(observe).not.toHaveBeenCalled();
  });

  it('does not claim API key availability, failover or latency from saved key health', async () => {
    const result = await useCase.execute();

    const mistralHealth = result.providers.find((p) => p.key === 'mistral');
    expect(mistralHealth?.status).toBe('unconfigured');
    expect(mistralHealth?.latencyMs).toBeNull();
    expect(mistralHealth?.lastCheck).toBeNull();
    expect(mistralHealth?.serviceState).toBe(
      'Sin integración de sesión verificada',
    );

    const failoverAlert = result.alerts.find(
      (a) => a.provider === 'mistral' && a.type === 'failover',
    );
    expect(failoverAlert).toBeUndefined();
  });

  it('reports a real healthy Agentic session while legacy API integration stays unverified', async () => {
    (geminiServiceMock.getDualEngineStatus as any).mockResolvedValue({
      agentic: { available: true, authenticated: true },
    });
    (aiProviderServiceMock.findAllProviders as any).mockResolvedValue({
      data: [
        {
          id: '1',
          key: 'gemini',
          is_active: true,
          use_agentic: true,
          mode: AiConnectionMode.AGENTIC,
          api_keys: [],
        },
        {
          id: '2',
          key: 'mistral',
          is_active: true,
          use_api_key: true,
          mode: AiConnectionMode.API_KEY,
          fields: {},
          api_keys: [
            {
              id: 'k1',
              label: 'mistral-primary',
              health_state: AiKeyHealthState.VALID,
              is_active: true,
            },
          ],
        },
      ],
    });

    const result = await useCase.execute();
    expect(result.overallStatus).toBe('degraded');
    expect(result.summary.healthyProviders).toBe(1);
    expect(result.alerts).toHaveLength(1);
  });

  it('detects unavailable agentic session and generates agentic incident alert', async () => {
    (geminiServiceMock.getDualEngineStatus as any).mockResolvedValue({
      agentic: { available: false, authenticated: false },
    });
    (aiProviderServiceMock.findAllProviders as any).mockResolvedValue({
      data: [
        {
          id: '1',
          key: 'gemini',
          is_active: true,
          use_agentic: true,
          use_api_key: false,
          fields: { selected_model: 'gemini-3.1-pro' },
          api_keys: [],
        },
      ],
    });

    const result = await useCase.execute();
    expect(result.overallStatus).toBe('incident');
    const geminiHealth = result.providers.find((p) => p.key === 'gemini');
    expect(geminiHealth?.status).toBe('expired');

    const agenticAlert = result.alerts.find(
      (a) => a.provider === 'gemini' && a.id.includes('agentic'),
    );
    expect(agenticAlert).toBeDefined();
    expect(agenticAlert?.title).toContain('MODO AGÉNTICO');
    expect(agenticAlert?.message).toContain('Antigravity');
    expect(agenticAlert?.actionType).toBe('check_status');
    expect(agenticAlert?.reason).toBe('agentic_adapter_unavailable');
  });

  it('ignores retired Web status when Agentic is independently healthy', async () => {
    geminiServiceMock.getDualEngineStatus = vi.fn().mockResolvedValue({
      agentic: { available: true, authenticated: true },
      web: { authenticated: false },
    });
    vi.mocked(aiProviderServiceMock.findAllProviders!).mockResolvedValue({
      data: [
        {
          id: '1',
          key: 'gemini',
          is_active: true,
          use_agentic: true,
          default_mode: 'agentic',
          fields: {},
        },
      ],
    } as never);
    const result = await useCase.execute();
    expect(result.providers[0].status).toBe('healthy');
    expect(result.alerts).toEqual([]);
  });
  it('generates warning alert when provider is active but has no connection modes enabled', async () => {
    (aiProviderServiceMock.findAllProviders as any).mockResolvedValue({
      data: [
        {
          id: '1',
          key: 'gemini',
          is_active: true,
          use_agentic: false,
          use_api_key: false,
          api_keys: [],
        },
      ],
    });

    const result = await useCase.execute();
    const geminiHealth = result.providers.find((p) => p.key === 'gemini');
    expect(geminiHealth?.status).toBe('unconfigured');
    expect(geminiHealth?.statusBadge).toBe('SIN CONFIGURAR');

    const unconfiguredAlert = result.alerts.find(
      (a) => a.provider === 'gemini' && a.id.includes('no-modes'),
    );
    expect(unconfiguredAlert).toBeDefined();
    expect(unconfiguredAlert?.severity).toBe('warning');
  });

  it('does not revive a retired Web-only connection from historical flags', async () => {
    vi.mocked(aiProviderServiceMock.findAllProviders!).mockResolvedValue({
      data: [
        {
          id: '1',
          key: 'gemini',
          is_active: true,
          use_token_plan_web: true,
          default_mode: 'token_plan_web',
          fields: {},
        },
      ],
    } as never);
    const result = await useCase.execute();
    expect(result.providers[0].hasConnection).toBe(false);
    expect(result.providers[0].status).toBe('unconfigured');
    expect(result.alerts[0].actionType).toBe('configure');
    expect(geminiServiceMock.getDualEngineStatus).not.toHaveBeenCalled();
  });
  it.each([true, false])(
    'does not mark an agentic adapter without a session healthy (dual status=%s)',
    async (dual) => {
      vi.mocked(aiProviderServiceMock.findAllProviders!).mockResolvedValue({
        data: [
          {
            id: '1',
            key: 'gemini',
            is_active: true,
            use_agentic: true,
            fields: {},
          },
        ],
        meta: { page: 1, limit: 1, total_items: 1, total_pages: 1 },
      });
      const agentic = {
        available: true,
        authenticated: false,
        has_active_session: false,
      };
      if (dual) {
        geminiServiceMock.getDualEngineStatus = vi
          .fn()
          .mockResolvedValue({ active_engine: 'agentic', agentic, web: {} });
      } else {
        geminiServiceMock.getDualEngineStatus = vi
          .fn()
          .mockResolvedValue({ agentic });
      }
      const result = await useCase.execute();
      expect(result.providers[0].status).not.toBe('healthy');
      expect(
        result.alerts.some((alert) => alert.id.includes('agentic-unavailable')),
      ).toBe(true);
      expect(result.alerts[0]).toMatchObject({
        type: 'warning',
        severity: 'warning',
        actionType: 'authenticate_agentic',
        reason: 'agentic_session_required',
      });
    },
  );

  it.each([null, {}, new Error('synthetic service outage')])(
    'offers a real recheck without claiming a session error for unknown status %s',
    async (status) => {
      vi.mocked(aiProviderServiceMock.findAllProviders!).mockResolvedValue({
        data: [
          {
            id: '7',
            key: 'gemini',
            name: 'Second connection',
            is_active: true,
            use_agentic: true,
          },
        ],
        meta: { page: 1, limit: 1, total_items: 1, total_pages: 1 },
      });
      geminiServiceMock.getDualEngineStatus =
        status instanceof Error
          ? vi.fn().mockRejectedValue(status)
          : vi.fn().mockResolvedValue(status);
      const result = await useCase.execute();
      expect(result.alerts[0]).toMatchObject({
        actionType: 'check_status',
        reason: 'service_status_unknown',
        providerName: 'Second connection',
      });
      expect(result.alerts[0].actionType).not.toBe('configure');
      if (status instanceof Error || status === null)
        expect(result.engines).toBeNull();
    },
  );

  it('preserves scoped unknown models without assigning the first model or invented capabilities', async () => {
    vi.mocked(aiProviderServiceMock.findAllProviders!).mockResolvedValue({
      data: [
        {
          id: '1',
          key: 'gemini',
          is_active: true,
          use_agentic: true,
          default_mode: 'agentic',
          fields: {
            selected_model: 'other-mode-model',
            available_models: [{ id: 'other-mode-model' }],
            agentic: { available_models: [{ id: 'discovered-flash' }] },
          },
        },
      ],
      meta: { page: 1, limit: 1, total_items: 1, total_pages: 1 },
    });
    const result = await useCase.execute();
    expect(result.providers[0].selectedModel).toBe('');
    expect(result.providers[0].availableModels?.[0]).toMatchObject({
      id: 'discovered-flash',
      contextWindow: null,
      capabilities: [],
      isRecommended: false,
    });
    expect(result.providers[0].availableModels?.[0]).not.toHaveProperty('role');
  });

  it('includes session status when API is the default without claiming API inference health', async () => {
    vi.mocked(aiProviderServiceMock.findAllProviders!).mockResolvedValue({
      data: [
        {
          id: '9',
          key: 'gemini',
          is_active: true,
          use_api_key: true,
          default_mode: 'api_key',
          use_agentic: true,
        },
      ],
      meta: { page: 1, limit: 1, total_items: 1, total_pages: 1 },
    });
    geminiServiceMock.getDualEngineStatus = vi.fn().mockResolvedValue({
      agentic: { available: true, authenticated: true },
      web: { available: true, authenticated: true },
    });
    const result = await useCase.execute();
    expect(geminiServiceMock.getDualEngineStatus).toHaveBeenCalledOnce();
    expect(result.engines).toMatchObject({
      agentic: { available: true, authenticated: true },
    });
    expect(result.providers[0]).toMatchObject({
      status: 'degraded',
      statusBadge: 'SIN VERIFICAR',
    });
    expect(result.alerts).toEqual([]);
  });

  it('reports unverified status with selectedApiKey for configured API provider', async () => {
    vi.mocked(aiProviderServiceMock.findAllProviders!).mockResolvedValue({
      data: [
        {
          id: '10',
          key: 'openai',
          name: 'OpenAI Production',
          is_active: true,
          use_api_key: true,
          default_mode: 'api_key',
          auto_rotate_api_keys: true,
          fields: {
            api_key: {
              selected_model: 'gpt-4o',
              ocr_model: 'gpt-4o-mini',
              thinking_level: 'high',
            },
          },
          api_keys: [
            {
              id: 'k1',
              label: 'openai-main',
              display_hint: 'sk-...4321',
              is_selected: true,
              is_active: true,
            },
            {
              id: 'k2',
              label: 'openai-backup',
              display_hint: 'sk-...9876',
              is_selected: false,
              is_active: true,
            },
          ],
        },
      ],
      meta: { page: 1, limit: 1, total_items: 1, total_pages: 1 },
    });

    const result = await useCase.execute();
    const openai = result.providers.find((p) => p.key === 'openai');
    expect(openai).toBeDefined();
    expect(openai?.status).toBe('unverified');
    expect(openai?.statusBadge).toBe('SIN VERIFICAR');
    expect(openai?.serviceState).toBe(
      'API configurada; inferencia sin verificar',
    );
    expect(openai?.hasConnection).toBe(true);
    expect(openai?.selectedModel).toBe('gpt-4o');
    expect(openai?.apiKeysCount).toBe(2);
    expect(openai?.validKeysCount).toBe(2);
    expect(openai?.selectedApiKey).toEqual({
      id: 'k1',
      label: 'openai-main',
      display_hint: 'sk-...4321',
      is_active: true,
    });
  });

  it('distinguishes missing key and missing model on API provider', async () => {
    vi.mocked(aiProviderServiceMock.findAllProviders!).mockResolvedValue({
      data: [
        {
          id: '11',
          key: 'openai',
          name: 'Missing Key',
          is_active: true,
          use_api_key: true,
          fields: {
            api_key: { selected_model: 'gpt-4o' },
          },
          api_keys: [],
        },
        {
          id: '12',
          key: 'openai',
          name: 'Missing Model',
          is_active: true,
          use_api_key: true,
          fields: {},
          api_keys: [
            {
              id: 'k1',
              label: 'primary',
              display_hint: 'sk-...1111',
              is_selected: true,
              is_active: true,
            },
          ],
        },
      ],
      meta: { page: 1, limit: 2, total_items: 2, total_pages: 1 },
    });

    const result = await useCase.execute();
    const missingKey = result.providers.find((p) => p.id === '11');
    const missingModel = result.providers.find((p) => p.id === '12');

    expect(missingKey?.status).toBe('degraded');
    expect(missingKey?.statusBadge).toBe('SIN VERIFICAR');
    expect(missingKey?.serviceState).toBe('Falta configurar clave API');
    expect(missingKey?.selectedApiKey).toBeNull();

    expect(missingModel?.status).toBe('degraded');
    expect(missingModel?.statusBadge).toBe('SIN VERIFICAR');
    expect(missingModel?.serviceState).toBe('Falta seleccionar modelo');
    expect(missingModel?.selectedApiKey).toBeDefined();
  });

  it('marks deactivated API provider as DESACTIVADO', async () => {
    vi.mocked(aiProviderServiceMock.findAllProviders!).mockResolvedValue({
      data: [
        {
          id: '13',
          key: 'openai',
          name: 'Deactivated Provider',
          is_active: false,
          use_api_key: true,
          fields: {
            api_key: { selected_model: 'gpt-4o' },
          },
          api_keys: [
            {
              id: 'k1',
              label: 'key',
              display_hint: 'sk-...2222',
              is_selected: true,
              is_active: true,
            },
          ],
        },
      ],
      meta: { page: 1, limit: 1, total_items: 1, total_pages: 1 },
    });

    const result = await useCase.execute();
    const deactivated = result.providers.find((p) => p.id === '13');
    expect(deactivated?.statusBadge).toBe('DESACTIVADO');
    expect(deactivated?.serviceState).toBe('Proveedor desactivado');
    expect(deactivated?.isActive).toBe(false);
  });

  it('shares one session check across many Gemini connections with one Agentic observation', async () => {
    vi.mocked(aiProviderServiceMock.findAllProviders!).mockResolvedValue({
      data: Array.from({ length: 10 }, (_, index) => ({
        id: String(index),
        key: 'gemini',
        is_active: true,
        use_agentic: true,
        fields: {},
      })),
      meta: { page: 1, limit: 10, total_items: 10, total_pages: 1 },
    });
    geminiServiceMock.getDualEngineStatus = vi.fn().mockResolvedValue({
      active_engine: 'agentic',
      agentic: { available: true, has_active_session: true },
      web: { available: false, authenticated: false },
    });
    const result = await useCase.execute();
    expect(result.providers).toHaveLength(10);
    expect(
      result.providers.every((provider) => provider.status === 'healthy'),
    ).toBe(true);
    expect(geminiServiceMock.getDualEngineStatus).toHaveBeenCalledTimes(1);
    expect(geminiServiceMock.getModelsAndQuota).not.toHaveBeenCalled();
    expect(result.engines).toMatchObject({
      agentic: { available: true, has_active_session: true },
      web: { available: false, authenticated: false },
    });
  });
});
