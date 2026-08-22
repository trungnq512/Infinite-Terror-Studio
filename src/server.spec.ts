// @vitest-environment node

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getProviderCatalogResponse, getProviderModelsResponse, testProviderConnection } from './server/provider-settings-api';

describe('getProviderCatalogResponse', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.unstubAllGlobals();
    delete process.env.GEMINI_API_KEY;
    delete process.env.OPENAI_API_KEY;
    delete process.env.XAI_API_KEY;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.GEMINI_API_KEY;
    delete process.env.OPENAI_API_KEY;
    delete process.env.XAI_API_KEY;
  });

  it('returns providers as unavailable when the server env keys are missing', async () => {
    const response = await getProviderCatalogResponse();

    expect(response.version).toBe(1);
    const googleProvider = response.providers.find((provider) => provider.providerId === 'google');
    expect(googleProvider?.status).toBe('unavailable');
    expect(googleProvider?.technicalError).toBe('Missing server environment variable.');
    expect(googleProvider?.error).toContain('not configured');
  });

  it('normalizes provider catalogs for supported text-generation models', async () => {
    process.env.GEMINI_API_KEY = 'gemini-key';
    process.env.OPENAI_API_KEY = 'openai-key';
    process.env.XAI_API_KEY = 'xai-key';

    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock as typeof fetch);

    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          models: [
            { name: 'models/gemini-2.5-flash', displayName: 'Gemini 2.5 Flash' },
            { name: 'models/imagen-3.0-generate-002', displayName: 'Image model' },
          ],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: [{ id: 'gpt-4o-mini' }, { id: 'gpt-4o' }, { id: 'whisper-1' }],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: [{ id: 'grok-2' }, { id: 'grok-2-mini' }, { id: 'grok-2-image' }],
        }),
      });

    const response = await getProviderCatalogResponse();

    expect(response.providers[0].status).toBe('available');
    expect(response.providers[0].models.map((model) => model.modelId)).toEqual(['gemini-2.5-flash']);
    expect(response.providers[1].models.map((model) => model.modelId)).toEqual(['gpt-4o-mini', 'gpt-4o']);
    expect(response.providers[2].models.map((model) => model.modelId)).toEqual(['grok-2', 'grok-2-mini']);
  });

  it('returns a clear unavailable response when the server model route has no Gemini env key', async () => {
    const response = await getProviderModelsResponse('gemini');

    expect(response.statusCode).toBe(503);
    expect(response.body).toMatchObject({
      providerId: 'google',
      status: 'unavailable',
    });
  });

  it('validates provider credentials and returns available models', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        models: [{ name: 'models/gemini-2.5-flash', displayName: 'Gemini 2.5 Flash' }],
      }),
    });
    vi.stubGlobal('fetch', fetchMock as typeof fetch);

    const response = await testProviderConnection({
      providerId: 'google',
      modelId: 'gemini-2.5-flash',
      apiKey: 'user-entered-key',
    });

    expect(response.statusCode).toBe(200);
    expect(response.body).toEqual({
      valid: true,
      success: true,
      message: 'Kết nối Google Gemini thành công.',
      availableModels: ['gemini-2.5-flash'],
    });
  });
});
