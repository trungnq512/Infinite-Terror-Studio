import type { ModelCapabilityDescriptor, ProviderCatalogEntryV1, ProviderCatalogResponseV1, ProviderId } from '../types.js';

interface ProviderFetchResult {
  models: ModelCapabilityDescriptor[];
}

export interface ApiHandlerResult<T = unknown> {
  statusCode: number;
  body: T;
}

export interface TestConnectionRequestBody {
  providerId?: string;
  modelId?: string;
  apiKey?: string;
}

class ProviderApiError extends Error {
  constructor(
    readonly statusCode: number,
    message: string,
  ) {
    super(message);
    this.name = 'ProviderApiError';
  }
}

const providerRouteAliases: Record<string, ProviderId> = {
  gemini: 'google',
  google: 'google',
  groq: 'groq',
  groqcloud: 'groq',
  'agnes-ai': 'agnes-ai',
  agnes: 'agnes-ai',
  puter: 'puter',
};

function normalizeProviderId(providerId: string | undefined | null): ProviderId | null {
  if (!providerId) {
    return null;
  }

  return providerRouteAliases[providerId.trim().toLowerCase()] ?? null;
}

function getProviderApiKey(providerId: ProviderId): string | undefined {
  return undefined;
}

function getProviderDisplayName(providerId: ProviderId): string {
  switch (providerId) {
    case 'google':
      return 'Google Gemini';
    case 'groq':
      return 'GroqCloud';
    case 'agnes-ai':
      return 'Agnes AI';
    case 'puter':
      return 'Puter.js (Cloud & AI)';
  }
}

function toRedactedError(error: unknown, fallback: string): string {
  if (typeof error === 'string' && error.trim()) {
    return fallback;
  }

  if (error && typeof error === 'object') {
    const maybeMessage = (error as { message?: unknown }).message;
    if (typeof maybeMessage === 'string' && maybeMessage.trim()) {
      return fallback;
    }
  }

  return fallback;
}

function isGoogleTextGenerationMethod(methods?: string[]): boolean {
  if (!methods || !Array.isArray(methods) || methods.length === 0) {
    return false;
  }
  const supportedLower = methods.map((m) => String(m).toLowerCase());
  return supportedLower.some(
    (m) =>
      m === 'generatecontent' ||
      m === 'generatetext' ||
      m === 'generatemessage' ||
      m.includes('generatecontent') ||
      m.includes('generatetext') ||
      m.includes('generatedtext') ||
      m.includes('generatedlanguage') ||
      m.includes('generatelanguage')
  );
}

function isTextGenerationCandidate(providerId: ProviderId, modelId: string): boolean {
  const normalizedModelId = modelId.toLowerCase();

  if (
    normalizedModelId.includes('embed') ||
    normalizedModelId.includes('embedding') ||
    normalizedModelId.includes('image') ||
    normalizedModelId.includes('imagen') ||
    normalizedModelId.includes('dall-e') ||
    normalizedModelId.includes('audio') ||
    normalizedModelId.includes('speech') ||
    normalizedModelId.includes('tts') ||
    normalizedModelId.includes('whisper') ||
    normalizedModelId.includes('video') ||
    normalizedModelId.includes('transcribe') ||
    normalizedModelId.includes('moderation') ||
    normalizedModelId.includes('aqa') ||
    normalizedModelId.includes('realtime')
  ) {
    return false;
  }

  switch (providerId) {
    case 'google':
      return (
        normalizedModelId.startsWith('gemini-') ||
        normalizedModelId.startsWith('learnlm-') ||
        normalizedModelId.startsWith('gemma-') ||
        normalizedModelId.startsWith('text-') ||
        normalizedModelId.startsWith('chat-')
      );
    case 'groq':
      if (normalizedModelId.includes('/') && !normalizedModelId.includes(':free')) {
        return false;
      }
      return true;
    case 'agnes-ai':
      return normalizedModelId.startsWith('agnes-') || normalizedModelId.startsWith('agnes_');
    case 'puter':
      return true;
  }
}

function normalizeGoogleModels(rawModels: Array<{ name?: string; displayName?: string; supportedGenerationMethods?: string[] }>): ModelCapabilityDescriptor[] {
  return rawModels.reduce<ModelCapabilityDescriptor[]>((descriptors, model) => {
    const normalizedId = (model.name || '').replace(/^models\//, '').trim();
    if (!normalizedId) {
      return descriptors;
    }

    if (model.supportedGenerationMethods && !isGoogleTextGenerationMethod(model.supportedGenerationMethods)) {
      return descriptors;
    }

    if (!isTextGenerationCandidate('google', normalizedId)) {
      return descriptors;
    }

    const displayName = model.displayName || normalizedId;
    descriptors.push({
      id: normalizedId,
      modelId: normalizedId,
      providerId: 'google',
      providerName: getProviderDisplayName('google'),
      label: displayName,
      name: displayName,
      displayName,
      supportsTextGeneration: true,
      supportsStructuredOutput: true,
      supportsSystemInstructions: true,
      supportsStreaming: true,
      source: 'google-models',
    });
    return descriptors;
  }, []);
}

function normalizeGroqModels(rawModels: Array<{ id?: string }>): ModelCapabilityDescriptor[] {
  return rawModels.reduce<ModelCapabilityDescriptor[]>((descriptors, model) => {
    const normalizedId = (model.id || '').trim();
    if (!normalizedId || !isTextGenerationCandidate('groq', normalizedId)) {
      return descriptors;
    }

    descriptors.push({
      id: normalizedId,
      modelId: normalizedId,
      providerId: 'groq',
      providerName: getProviderDisplayName('groq'),
      label: normalizedId,
      name: normalizedId,
      displayName: normalizedId,
      supportsTextGeneration: true,
      supportsStructuredOutput: true,
      supportsSystemInstructions: true,
      supportsStreaming: true,
      source: 'groq-models',
    });
    return descriptors;
  }, []);
}

function normalizeAgnesModels(rawModels: Array<{ id?: string; name?: string }>): ModelCapabilityDescriptor[] {
  return rawModels.reduce<ModelCapabilityDescriptor[]>((descriptors, model) => {
    const normalizedId = (model.id || model.name || '').trim();
    if (!normalizedId || !isTextGenerationCandidate('agnes-ai', normalizedId)) {
      return descriptors;
    }

    descriptors.push({
      id: normalizedId,
      modelId: normalizedId,
      providerId: 'agnes-ai',
      providerName: getProviderDisplayName('agnes-ai'),
      label: normalizedId,
      name: normalizedId,
      displayName: normalizedId,
      supportsTextGeneration: true,
      supportsStructuredOutput: true,
      supportsSystemInstructions: true,
      supportsStreaming: true,
      source: 'agnes-ai-models',
    });
    return descriptors;
  }, []);
}

function normalizePuterModels(rawModels: Array<{ id?: string; name?: string }>): ModelCapabilityDescriptor[] {
  return rawModels.reduce<ModelCapabilityDescriptor[]>((descriptors, model) => {
    const normalizedId = (model.id || model.name || '').trim();
    if (!normalizedId || !isTextGenerationCandidate('puter', normalizedId)) {
      return descriptors;
    }

    descriptors.push({
      id: normalizedId,
      modelId: normalizedId,
      providerId: 'puter',
      providerName: getProviderDisplayName('puter'),
      label: normalizedId,
      name: normalizedId,
      displayName: normalizedId,
      supportsTextGeneration: true,
      supportsStructuredOutput: true,
      supportsSystemInstructions: true,
      supportsStreaming: true,
      source: 'puter-models',
    });
    return descriptors;
  }, []);
}

function buildProviderCatalogEntry(providerId: ProviderId, models: ModelCapabilityDescriptor[], error?: string, technicalError?: string): ProviderCatalogEntryV1 {
  return {
    providerId,
    providerName: getProviderDisplayName(providerId),
    status: error ? 'unavailable' : 'available',
    models,
    capabilities: models,
    ...(error ? { error, technicalError } : {}),
  };
}

function toAvailableModelIds(models: ModelCapabilityDescriptor[]): string[] {
  return Array.from(
    new Set(
      models
        .map((model) => model.modelId || model.id || model.name)
        .filter((modelId): modelId is string => typeof modelId === 'string' && !!modelId.trim())
    )
  );
}

function matchesRequestedModel(requestedModelId: string | undefined, availableModels: string[]): boolean {
  const normalizedRequestedModelId = requestedModelId?.trim().toLowerCase();
  if (!normalizedRequestedModelId || availableModels.length === 0) {
    return true;
  }

  return availableModels.some((modelId) => {
    const normalizedModelId = modelId.toLowerCase();
    return normalizedModelId === normalizedRequestedModelId || normalizedModelId.includes(normalizedRequestedModelId);
  });
}

async function fetchProviderModels(providerId: ProviderId, apiKey: string): Promise<ProviderFetchResult> {
  if (providerId === 'google') {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`);
    const parsed = (await response.json().catch(() => ({}))) as {
      error?: { message?: string };
      models?: Array<{ name?: string; displayName?: string; supportedGenerationMethods?: string[] }>;
    };
    if (!response.ok) {
      throw new ProviderApiError(response.status, parsed.error?.message || `Google Gemini API rejected the request (HTTP ${response.status}).`);
    }

    return {
      models: normalizeGoogleModels(parsed.models || []),
    };
  }

  if (providerId === 'groq') {
    const response = await fetch('https://api.groq.com/openai/v1/models', {
      headers: {
        Authorization: 'Bearer ' + apiKey,
      },
    });
    const parsed = (await response.json().catch(() => ({}))) as { error?: { message?: string }; data?: Array<{ id?: string }> };
    if (!response.ok) {
      throw new ProviderApiError(response.status, parsed.error?.message || `Groq API rejected the request (HTTP ${response.status}).`);
    }

    return {
      models: normalizeGroqModels(parsed.data || []),
    };
  }

  if (providerId === 'agnes-ai') {
    const response = await fetch('https://apihub.agnes-ai.com/v1/models', {
      headers: {
        Authorization: 'Bearer ' + apiKey,
      },
    });
    const parsed = (await response.json().catch(() => ({}))) as { error?: { message?: string }; data?: Array<{ id?: string; name?: string }> };
    if (!response.ok) {
      throw new ProviderApiError(response.status, parsed.error?.message || `Agnes AI API rejected the request (HTTP ${response.status}).`);
    }

    return {
      models: normalizeAgnesModels(parsed.data || []),
    };
  }

  if (providerId === 'puter') {
    const response = await fetch('https://api.puter.com/puterai/openai/v1/models', {
      headers: {
        Authorization: 'Bearer ' + apiKey,
      },
    });
    const parsed = (await response.json().catch(() => ({}))) as { error?: { message?: string }; data?: Array<{ id?: string }> };
    if (!response.ok) {
      throw new ProviderApiError(response.status, parsed.error?.message || `Puter API rejected the request (HTTP ${response.status}).`);
    }

    return {
      models: normalizePuterModels(parsed.data || []),
    };
  }

  throw new ProviderApiError(400, `Provider "${providerId}" chưa được hỗ trợ.`);
}

export async function getProviderCatalogEntry(providerId: ProviderId): Promise<ProviderCatalogEntryV1> {
  const apiKey = getProviderApiKey(providerId);
  if (!apiKey) {
    return buildProviderCatalogEntry(
      providerId,
      [],
      'Provider API key is not configured on the server.',
      'Missing server environment variable.'
    );
  }

  try {
    const { models } = await fetchProviderModels(providerId, apiKey);
    return buildProviderCatalogEntry(providerId, models);
  } catch (error) {
    return buildProviderCatalogEntry(
      providerId,
      [],
      'Provider catalog is temporarily unavailable. Please verify the server-side API key and provider connectivity.',
      toRedactedError(error, 'Provider catalog request failed.')
    );
  }
}

async function fetchProviderModel(providerId: ProviderId, modelId:string, apiKey: string): Promise<ProviderFetchResult> {
  if (providerId === 'google') {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'GET',
      },
    );
    const parsed = (await response.json().catch(() => ({}))) as {
      error?: { message?: string };
      models?: Array<{ name?: string; displayName?: string; supportedGenerationMethods?: string[] }>;
    };
    if (!response.ok) {
      throw new ProviderApiError(response.status, parsed.error?.message || `Google Gemini API rejected the request (HTTP ${response.status}).`);
    }

    return {
      models: normalizeGoogleModels(parsed.models || []),
    };
  }

  if (providerId === 'groq') {
    const response = await fetch('https://api.groq.com/openai/v1/models', {
      headers: {
        Authorization: 'Bearer ' + apiKey,
      },
    });
    const parsed = (await response.json().catch(() => ({}))) as { error?: { message?: string }; data?: Array<{ id?: string }> };
    if (!response.ok) {
      throw new ProviderApiError(response.status, parsed.error?.message || `Groq API rejected the request (HTTP ${response.status}).`);
    }

    return {
      models: normalizeGroqModels(parsed.data || []),
    };
  }

  if (providerId === 'agnes-ai') {
    const response = await fetch('https://apihub.agnes-ai.com/v1/models', {
      headers: {
        Authorization: 'Bearer ' + apiKey,
      },
    });
    const parsed = (await response.json().catch(() => ({}))) as { error?: { message?: string }; data?: Array<{ id?: string; name?: string }> };
    if (!response.ok) {
      throw new ProviderApiError(response.status, parsed.error?.message || `Agnes AI API rejected the request (HTTP ${response.status}).`);
    }

    return {
      models: normalizeAgnesModels(parsed.data || []),
    };
  }

  if (providerId === 'puter') {
    const response = await fetch('https://api.puter.com/puterai/openai/v1/models', {
      headers: {
        Authorization: 'Bearer ' + apiKey,
      },
    });
    const parsed = (await response.json().catch(() => ({}))) as { error?: { message?: string }; data?: Array<{ id?: string }> };
    if (!response.ok) {
      throw new ProviderApiError(response.status, parsed.error?.message || `Puter API rejected the request (HTTP ${response.status}).`);
    }

    return {
      models: normalizePuterModels(parsed.data || []),
    };
  }

  throw new ProviderApiError(400, `Provider "${providerId}" chưa được hỗ trợ.`);
}

export async function getProviderCatalogResponse(): Promise<ProviderCatalogResponseV1> {
  const providers = await Promise.all([
    getProviderCatalogEntry('google'),
    getProviderCatalogEntry('groq'),
    getProviderCatalogEntry('agnes-ai'),
    getProviderCatalogEntry('puter'),
  ]);

  return {
    version: 1,
    providers,
  };
}

export async function getProviderModelsResponse(
  providerRouteId: string | undefined,
  userApiKey?: string,
): Promise<ApiHandlerResult<ProviderCatalogEntryV1 | { error: string }>> {
  const providerId = normalizeProviderId(providerRouteId);
  if (!providerId) {
    return {
      statusCode: 400,
      body: {
        error: `Provider \"${providerRouteId || 'unknown'}\" chưa được hỗ trợ.`,
      },
    };
  }

  const apiKey = userApiKey?.trim() || getProviderApiKey(providerId);
  if (!apiKey) {
    return {
      statusCode: 503,
      body: buildProviderCatalogEntry(
        providerId,
        [],
        `Server chưa cấu hình API key cho ${getProviderDisplayName(providerId)}.`,
        'Missing server environment variable.'
      ),
    };
  }

  try {
    const { models } = await fetchProviderModels(providerId, apiKey);
    return {
      statusCode: 200,
      body: buildProviderCatalogEntry(providerId, models),
    };
  } catch (error) {
    const statusCode = error instanceof ProviderApiError && (error.statusCode === 401 || error.statusCode === 403) ? 502 : 502;
    return {
      statusCode,
      body: buildProviderCatalogEntry(
        providerId,
        [],
        `Không thể tải danh sách model của ${getProviderDisplayName(providerId)} từ máy chủ.`,
        toRedactedError(error, 'Provider catalog request failed.')
      ),
    };
  }
}

export async function testProviderConnection(body: TestConnectionRequestBody): Promise<ApiHandlerResult<{ valid: boolean; success?: boolean; message?: string; error?: string; availableModels?: string[] }>> {
  const providerId = normalizeProviderId(body.providerId);
  if (!providerId) {
    return {
      statusCode: 400,
      body: {
        valid: false,
        error: `Provider \"${body.providerId || 'unknown'}\" chưa được hỗ trợ.`,
      },
    };
  }

  const apiKey = body.apiKey?.trim();
  if (!apiKey) {
    return {
      statusCode: 400,
      body: {
        valid: false,
        error: 'Thiếu API key. Vui lòng nhập API key để xác thực.',
      },
    };
  }

  const requestedModelId = body.modelId?.trim();
  if (!requestedModelId) {
    return {
      statusCode: 400,
      body: {
        valid: false,
        error: 'Thiếu model ID. Vui lòng chọn một model để xác thực.',
      },
    };
  }

  try {
    const { models } = await fetchProviderModel(providerId, requestedModelId, apiKey);
    const availableModels = toAvailableModelIds(models);
    if (!matchesRequestedModel(requestedModelId, availableModels)) {
      return {
        statusCode: 422,
        body: {
          valid: false,
          error: `Model "${requestedModelId}" không khớp với các model khả dụng cho ${getProviderDisplayName(providerId)}.`,
          availableModels,
        },
      };
    }

    return {
      statusCode: 200,
      body: {
        valid: true,
        success: true,
        message: `Kết nối ${getProviderDisplayName(providerId)} thành công.`,
        availableModels,
      },
    };
  } catch (error) {
    if (error instanceof ProviderApiError && (error.statusCode === 401 || error.statusCode === 403)) {
      return {
        statusCode: 401,
        body: {
          valid: false,
          error: `API key ${getProviderDisplayName(providerId)} không hợp lệ hoặc không có quyền truy cập.`,
        },
      };
    }

    return {
      statusCode: 502,
      body: {
        valid: false,
        error: `Lỗi kết nối tới ${getProviderDisplayName(providerId)}. Vui lòng thử lại sau.`,
      },
    };
  }
}
