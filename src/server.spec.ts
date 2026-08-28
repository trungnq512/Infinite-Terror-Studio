// @vitest-environment node

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getProviderCatalogResponse, getProviderModelsResponse, testProviderConnection } from './server/provider-settings-api';

describe('getProviderCatalogResponse', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.unstubAllGlobals();
    delete process.env.GEMINI_API_KEY;
    delete process.env.OPENROUTER_API_KEY;
    delete process.env.OPENAI_API_KEY;
    delete process.env.AGNES_API_KEY;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.GEMINI_API_KEY;
    delete process.env.OPENROUTER_API_KEY;
    delete process.env.OPENAI_API_KEY;
    delete process.env.AGNES_API_KEY;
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
    process.env.OPENROUTER_API_KEY = 'openrouter-key';
    process.env.AGNES_API_KEY = 'agnes-key';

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
          data: [
            { id: 'google/gemini-2.5-flash:free', name: 'Google: Gemini Flash 2.5 (free)' },
            { id: 'meta-llama/llama-3.3-70b-instruct:free', name: 'Llama 3.3 70B Instruct (free)' },
            { id: 'openai/gpt-4o', name: 'OpenAI: GPT-4o', pricing: { prompt: '0.01', completion: '0.02' } }, // Should be filtered out because it is paid
          ],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          data: [{ id: 'agnes-2.5-flash' }, { id: 'agnes-2.0-flash' }, { id: 'agnes-image-2.1-flash' }],
        }),
      });

    const response = await getProviderCatalogResponse();

    expect(response.providers[0].status).toBe('available');
    expect(response.providers[0].models.map((model) => model.modelId)).toEqual(['gemini-2.5-flash']);
    expect(response.providers[1].models.map((model) => model.modelId)).toEqual(['google/gemini-2.5-flash:free', 'meta-llama/llama-3.3-70b-instruct:free']);
    expect(response.providers[2].models.map((model) => model.modelId)).toEqual(['agnes-2.5-flash', 'agnes-2.0-flash']);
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
