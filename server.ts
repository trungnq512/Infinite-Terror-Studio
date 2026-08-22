import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import type { ModelCapabilityDescriptor, ProviderCatalogResponseV1, ProviderCatalogEntryV1, ProviderId } from './src/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function normalizeGoogleModelId(modelId?: string): string {
  const trimmed = modelId?.trim();
  if (trimmed && trimmed.startsWith('gemini-') && /^[a-z0-9.-]+$/i.test(trimmed)) {
    return trimmed;
  }
  return 'gemini-2.5-flash';
}

function buildGoogleGenerateContentUrl(modelId: string | undefined, apiKey: string): string {
  switch (normalizeGoogleModelId(modelId)) {
    case 'gemini-2.5-pro':
      return `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-pro:generateContent?key=${apiKey}`;
    case 'gemini-2.0-flash':
      return `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`;
    default:
      return `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;
  }
}

function getServerApiKey(providerId: ProviderId): string | undefined {
  switch (providerId) {
    case 'google':
      return process.env.GEMINI_API_KEY?.trim();
    case 'openai':
      return process.env.OPENAI_API_KEY?.trim();
    case 'xai':
      return process.env.XAI_API_KEY?.trim();
    default:
      return undefined;
  }
}

function getProviderDisplayName(providerId: ProviderId): string {
  switch (providerId) {
    case 'google':
      return 'Google Gemini';
    case 'openai':
      return 'OpenAI';
    case 'xai':
      return 'xAI';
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

function isTextGenerationCandidate(providerId: ProviderId, modelId: string): boolean {
  const normalizedModelId = modelId.toLowerCase();

  if (normalizedModelId.includes('embed') || normalizedModelId.includes('embedding')) {
    return false;
  }
  if (normalizedModelId.includes('image') || normalizedModelId.includes('vision')) {
    return false;
  }
  if (normalizedModelId.includes('audio') || normalizedModelId.includes('speech') || normalizedModelId.includes('tts')) {
    return false;
  }
  if (normalizedModelId.includes('video') || normalizedModelId.includes('transcribe')) {
    return false;
  }

  switch (providerId) {
    case 'google':
      return normalizedModelId.startsWith('gemini-');
    case 'openai':
      return normalizedModelId.startsWith('gpt-') || normalizedModelId.startsWith('o1') || normalizedModelId.startsWith('o3') || normalizedModelId.startsWith('o4');
    case 'xai':
      return normalizedModelId.startsWith('grok-');
    default:
      return false;
  }
}

function normalizeGoogleModels(rawModels: Array<{ name?: string; displayName?: string; supportedGenerationMethods?: string[] }>): ModelCapabilityDescriptor[] {
  return (rawModels || [])
    .map((model) => {
      const modelId = (model.name || '').replace(/^models\//, '');
      const normalizedId = modelId.trim();
      if (!normalizedId || !isTextGenerationCandidate('google', normalizedId)) {
        return null;
      }

      const displayName = model.displayName || normalizedId;
      const supportsStructuredOutput = true;
      const supportsSystemInstructions = true;

      return {
        id: normalizedId,
        modelId: normalizedId,
        providerId: 'google',
        providerName: getProviderDisplayName('google'),
        label: displayName,
        name: displayName,
        displayName,
        supportsTextGeneration: true,
        supportsStructuredOutput,
        supportsSystemInstructions,
        supportsStreaming: true,
        source: 'google-models',
      } satisfies ModelCapabilityDescriptor;
    })
    .filter((item): item is ModelCapabilityDescriptor => Boolean(item));
}

function normalizeOpenAiModels(rawModels: Array<{ id?: string; name?: string; object?: string }>): ModelCapabilityDescriptor[] {
  return (rawModels || [])
    .map((model) => {
      const candidateId = model.id || model.name || '';
      const normalizedId = candidateId.trim();
      if (!normalizedId || !isTextGenerationCandidate('openai', normalizedId)) {
        return null;
      }

      const displayName = normalizedId;
      const supportsStructuredOutput = true;
      const supportsSystemInstructions = true;

      return {
        id: normalizedId,
        modelId: normalizedId,
        providerId: 'openai',
        providerName: getProviderDisplayName('openai'),
        label: displayName,
        name: displayName,
        displayName,
        supportsTextGeneration: true,
        supportsStructuredOutput,
        supportsSystemInstructions,
        supportsStreaming: true,
        source: 'openai-models',
      } satisfies ModelCapabilityDescriptor;
    })
    .filter((item): item is ModelCapabilityDescriptor => Boolean(item));
}

function normalizeXaiModels(rawModels: Array<{ id?: string; name?: string; object?: string }>): ModelCapabilityDescriptor[] {
  return (rawModels || [])
    .map((model) => {
      const candidateId = model.id || model.name || '';
      const normalizedId = candidateId.trim();
      if (!normalizedId || !isTextGenerationCandidate('xai', normalizedId)) {
        return null;
      }

      const displayName = normalizedId;
      const supportsStructuredOutput = true;
      const supportsSystemInstructions = true;

      return {
        id: normalizedId,
        modelId: normalizedId,
        providerId: 'xai',
        providerName: getProviderDisplayName('xai'),
        label: displayName,
        name: displayName,
        displayName,
        supportsTextGeneration: true,
        supportsStructuredOutput,
        supportsSystemInstructions,
        supportsStreaming: true,
        source: 'xai-models',
      } satisfies ModelCapabilityDescriptor;
    })
    .filter((item): item is ModelCapabilityDescriptor => Boolean(item));
}

async function fetchProviderCatalog(providerId: ProviderId): Promise<ProviderCatalogEntryV1> {
  const apiKey = getServerApiKey(providerId);
  if (!apiKey) {
    return {
      providerId,
      providerName: getProviderDisplayName(providerId),
      status: 'unavailable',
      models: [],
      capabilities: [],
      error: 'Provider API key is not configured on the server.',
      technicalError: 'Missing server environment variable.',
    };
  }

  try {
    let response: Response;
    let parsed: any;

    if (providerId === 'google') {
      response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`);
      if (!response.ok) {
        throw new Error(`Google catalog request failed with status ${response.status}`);
      }
      parsed = (await response.json().catch(() => ({}))) as { models?: Array<{ name?: string; displayName?: string; supportedGenerationMethods?: string[] }> };
      return {
        providerId,
        providerName: getProviderDisplayName(providerId),
        status: 'available',
        models: normalizeGoogleModels(parsed.models || []),
        capabilities: normalizeGoogleModels(parsed.models || []),
      };
    }

    if (providerId === 'openai') {
      response = await fetch('https://api.openai.com/v1/models', {
        headers: {
          Authorization: 'Bearer ' + apiKey,
        },
      });
      if (!response.ok) {
        throw new Error(`OpenAI catalog request failed with status ${response.status}`);
      }
      parsed = (await response.json().catch(() => ({}))) as { data?: Array<{ id?: string; name?: string; object?: string }> };
      return {
        providerId,
        providerName: getProviderDisplayName(providerId),
        status: 'available',
        models: normalizeOpenAiModels(parsed.data || []),
        capabilities: normalizeOpenAiModels(parsed.data || []),
      };
    }

    response = await fetch('https://api.x.ai/v1/models', {
      headers: {
          Authorization: 'Bearer ' + apiKey,
      },
    });
    if (!response.ok) {
      throw new Error(`xAI catalog request failed with status ${response.status}`);
    }
    parsed = (await response.json().catch(() => ({}))) as { data?: Array<{ id?: string; name?: string; object?: string }> };
    return {
      providerId,
      providerName: getProviderDisplayName(providerId),
      status: 'available',
      models: normalizeXaiModels(parsed.data || []),
      capabilities: normalizeXaiModels(parsed.data || []),
    };
  } catch (error: unknown) {
    return {
      providerId,
      providerName: getProviderDisplayName(providerId),
      status: 'unavailable',
      models: [],
      capabilities: [],
      error: 'Provider catalog is temporarily unavailable. Please verify the server-side API key and provider connectivity.',
      technicalError: toRedactedError(error, 'Provider catalog request failed.'),
    };
  }
}

export async function getProviderCatalogResponse(): Promise<ProviderCatalogResponseV1> {
  const providers = await Promise.all([
    fetchProviderCatalog('google'),
    fetchProviderCatalog('openai'),
    fetchProviderCatalog('xai'),
  ]);

  return {
    version: 1,
    providers,
  };
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  app.get('/api/settings/providers/catalog', async (_req, res) => {
    try {
      const payload = await getProviderCatalogResponse();
      return res.status(200).json(payload);
    } catch (error: unknown) {
      return res.status(500).json({
        version: 1,
        providers: [
          {
            providerId: 'google',
            providerName: 'Google Gemini',
            status: 'unavailable',
            models: [],
            capabilities: [],
            error: 'Provider catalog is temporarily unavailable.',
            technicalError: 'Internal server error while building provider catalog.',
          },
          {
            providerId: 'openai',
            providerName: 'OpenAI',
            status: 'unavailable',
            models: [],
            capabilities: [],
            error: 'Provider catalog is temporarily unavailable.',
            technicalError: 'Internal server error while building provider catalog.',
          },
          {
            providerId: 'xai',
            providerName: 'xAI',
            status: 'unavailable',
            models: [],
            capabilities: [],
            error: 'Provider catalog is temporarily unavailable.',
            technicalError: 'Internal server error while building provider catalog.',
          },
        ],
      });
    }
  });

  // Verify Provider API endpoint
  app.post(['/api/verify-provider', '/api/test-connection'], async (req, res) => {
    try {
      const { providerId, modelId, apiKey } = req.body;

      if (!apiKey || typeof apiKey !== 'string' || !apiKey.trim()) {
        return res.status(400).json({
          valid: false,
          error: 'Thiếu API key. Vui lòng nhập API key để xác thực.',
        });
      }

      const cleanKey = apiKey.trim();

      // Check Google Gemini
      if (providerId === 'google') {
        try {
          const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models?key=${cleanKey}`
          );

          if (!response.ok) {
            const errData = (await response.json().catch(() => ({}))) as any;
            const errMsg =
              errData?.error?.message ||
              `Google Gemini API từ chối xác thực (HTTP ${response.status}).`;
            return res.status(200).json({
              valid: false,
              error: `API key Google Gemini không hợp lệ: ${errMsg}`,
            });
          }

          const data = (await response.json()) as { models?: Array<{ name: string }> };
          const modelList = data.models || [];
          const modelNames = modelList.map((m) => m.name.replace('models/', ''));

          // Check if selected model or standard alias matches
          const isModelFound =
            modelNames.includes(modelId) ||
            modelNames.some((m) => m.toLowerCase().includes(modelId.toLowerCase())) ||
            modelId.startsWith('gemini-');

          if (!isModelFound && modelNames.length > 0) {
            return res.status(200).json({
              valid: false,
              error: `Model "${modelId}" không khớp hoặc không khả dụng với API key này. Các model có sẵn: ${modelNames.slice(0, 4).join(', ')}...`,
            });
          }

          return res.status(200).json({
            valid: true,
            message: `Xác thực Google Gemini thành công với model ${modelId}.`,
            availableModels: modelNames.slice(0, 10),
          });
        } catch (fetchErr: any) {
          return res.status(200).json({
            valid: false,
            error: `Lỗi kết nối tới máy chủ Google Gemini: ${fetchErr?.message || 'Không thể kết nối'}`,
          });
        }
      }

      // Check OpenAI
      if (providerId === 'openai') {
        try {
          const response = await fetch('https://api.openai.com/v1/models', {
            headers: {
              Authorization: `Bearer ${cleanKey}`,
            },
          });

          if (!response.ok) {
            const errData = (await response.json().catch(() => ({}))) as any;
            const errMsg =
              errData?.error?.message ||
              `OpenAI API từ chối xác thực (HTTP ${response.status}).`;
            return res.status(200).json({
              valid: false,
              error: `API key OpenAI không hợp lệ: ${errMsg}`,
            });
          }

          const data = (await response.json()) as { data?: Array<{ id: string }> };
          const modelList = data.data || [];
          const modelIds = modelList.map((m) => m.id);

          const isModelFound =
            modelIds.includes(modelId) ||
            modelIds.some((m) => m.toLowerCase().includes(modelId.toLowerCase())) ||
            modelId.startsWith('gpt-');

          if (!isModelFound && modelIds.length > 0) {
            return res.status(200).json({
              valid: false,
              error: `Model "${modelId}" không khớp hoặc không có quyền truy cập trên tài khoản OpenAI này.`,
            });
          }

          return res.status(200).json({
            valid: true,
            message: `Xác thực OpenAI API thành công với model ${modelId}.`,
            availableModels: modelIds.filter((id) => id.includes('gpt')).slice(0, 10),
          });
        } catch (fetchErr: any) {
          return res.status(200).json({
            valid: false,
            error: `Lỗi kết nối tới OpenAI: ${fetchErr?.message || 'Không thể kết nối'}`,
          });
        }
      }

      // Check xAI Grok
      if (providerId === 'xai') {
        try {
          const response = await fetch('https://api.x.ai/v1/models', {
            headers: {
              Authorization: `Bearer ${cleanKey}`,
            },
          });

          if (!response.ok) {
            const errData = (await response.json().catch(() => ({}))) as any;
            const errMsg =
              errData?.error?.message ||
              `xAI API từ chối xác thực (HTTP ${response.status}).`;
            return res.status(200).json({
              valid: false,
              error: `API key xAI Grok không hợp lệ: ${errMsg}`,
            });
          }

          const data = (await response.json()) as { data?: Array<{ id: string }> };
          const modelList = data.data || [];
          const modelIds = modelList.map((m) => m.id);

          const isModelFound =
            modelIds.includes(modelId) ||
            modelIds.some((m) => m.toLowerCase().includes(modelId.toLowerCase())) ||
            modelId.startsWith('grok-');

          if (!isModelFound && modelIds.length > 0) {
            return res.status(200).json({
              valid: false,
              error: `Model "${modelId}" không khớp trong danh sách model xAI Grok khả dụng.`,
            });
          }

          return res.status(200).json({
            valid: true,
            message: `Xác thực xAI Grok thành công với model ${modelId}.`,
            availableModels: modelIds.slice(0, 10),
          });
        } catch (fetchErr: any) {
          return res.status(200).json({
            valid: false,
            error: `Lỗi kết nối tới xAI: ${fetchErr?.message || 'Không thể kết nối'}`,
          });
        }
      }

      return res.status(400).json({
        valid: false,
        error: `Provider "${providerId}" chưa được hỗ trợ.`,
      });
    } catch (err: any) {
      return res.status(500).json({
        valid: false,
        error: `Lỗi hệ thống khi xác thực: ${err?.message || 'Internal Server Error'}`,
      });
    }
  });

  // Generate Character via AI Provider
  app.post('/api/generate-character', async (req, res) => {
    try {
      const { providerId, modelId, apiKey } = req.body;

      if (!apiKey || typeof apiKey !== 'string' || !apiKey.trim()) {
        return res.status(400).json({
          success: false,
          error: 'Thiếu API key của provider. Vui lòng cấu hình trong Cài đặt chung.',
        });
      }

      const cleanKey = apiKey.trim();
      const promptText = `Bạn là Game Master của thế giới Vô Hạn Khủng Bố (Infinity Terror). Hãy tạo ngẫu nhiên một hồ sơ nhân vật con người bình thường (người trần mắt thịt, không có siêu năng lực trước khi vào không gian Chủ Thần).
Yêu cầu bắt buộc: Trả về DUY NHẤT một JSON hợp lệ (không kèm lời dẫn, không bọc markdown \`\`\`json) có đầy đủ các trường sau:
{
  "name": "Họ và tên nhân vật thực tế (người Việt)",
  "age": 26,
  "occupation": "Nghề nghiệp cụ thể đời thường",
  "background": "Bối cảnh đời sống, xuất thân, tính cách và hoàn cảnh trước khi bất ngờ nhìn thấy hộp thoại Chủ Thần",
  "humanTalents": "Kỹ năng đời thường con người (ví dụ: bơi lội tốt, ghi nhớ sơ đồ, bình tĩnh khi căng thẳng, sơ cứu cơ bản...)",
  "basicItems": "Vật dụng thường ngày mang theo người (ví dụ: điện thoại, ví tiền, bật lửa, dao rọc giấy mini, chìa khóa...)",
  "writingStyle": "creative_free"
}`;

      let jsonResponseText = '';

      if (providerId === 'google') {
        const geminiUrl = buildGoogleGenerateContentUrl(modelId, cleanKey);
        const response = await fetch(geminiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                parts: [{ text: promptText }],
              },
            ],
            generationConfig: {
              responseMimeType: 'application/json',
              temperature: 0.85,
            },
          }),
        });

        if (!response.ok) {
          const errData = (await response.json().catch(() => ({}))) as any;
          return res.status(400).json({
            success: false,
            error: `Google Gemini lỗi: ${errData?.error?.message || `HTTP ${response.status}`}`,
          });
        }

        const data = (await response.json()) as any;
        jsonResponseText =
          data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      } else if (providerId === 'openai') {
        const targetModel =
          modelId && !modelId.includes('5-mini') && !modelId.includes('5.4')
            ? modelId
            : 'gpt-4o-mini';

        const response = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${cleanKey}`,
          },
          body: JSON.stringify({
            model: targetModel,
            messages: [
              {
                role: 'system',
                content:
                  'Bạn là Game Master của Infinity Terror. Luôn xuất dữ liệu theo đúng cấu trúc JSON yêu cầu.',
              },
              {
                role: 'user',
                content: promptText,
              },
            ],
            response_format: { type: 'json_object' },
            temperature: 0.85,
          }),
        });

        if (!response.ok) {
          const errData = (await response.json().catch(() => ({}))) as any;
          return res.status(400).json({
            success: false,
            error: `OpenAI lỗi: ${errData?.error?.message || `HTTP ${response.status}`}`,
          });
        }

        const data = (await response.json()) as any;
        jsonResponseText = data?.choices?.[0]?.message?.content || '';
      } else if (providerId === 'xai') {
        const targetModel = modelId && !modelId.includes('4.') ? modelId : 'grok-2';

        const response = await fetch('https://api.x.ai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${cleanKey}`,
          },
          body: JSON.stringify({
            model: targetModel,
            messages: [
              {
                role: 'system',
                content: 'Bạn là Game Master của Infinity Terror. Hãy trả về JSON.',
              },
              {
                role: 'user',
                content: promptText,
              },
            ],
            temperature: 0.85,
          }),
        });

        if (!response.ok) {
          const errData = (await response.json().catch(() => ({}))) as any;
          return res.status(400).json({
            success: false,
            error: `xAI Grok lỗi: ${errData?.error?.message || `HTTP ${response.status}`}`,
          });
        }

        const data = (await response.json()) as any;
        jsonResponseText = data?.choices?.[0]?.message?.content || '';
      } else {
        return res.status(400).json({
          success: false,
          error: `Provider "${providerId}" chưa được hỗ trợ tạo nhân vật.`,
        });
      }

      // Clean markdown code blocks if any
      const cleaned = jsonResponseText
        .trim()
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/i, '');

      const parsedCharacter = JSON.parse(cleaned);

      return res.status(200).json({
        success: true,
        character: {
          name: String(parsedCharacter.name || 'Người Vô Danh'),
          age: Number(parsedCharacter.age) || 25,
          occupation: String(parsedCharacter.occupation || 'Tự do'),
          background: String(parsedCharacter.background || ''),
          humanTalents: String(parsedCharacter.humanTalents || ''),
          basicItems: String(parsedCharacter.basicItems || ''),
          writingStyle:
            parsedCharacter.writingStyle === 'canon_strict'
              ? 'canon_strict'
              : 'creative_free',
        },
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: `Lỗi xử lý tạo nhân vật bằng AI: ${err?.message || 'Không rõ lỗi'}`,
      });
    }
  });

  // Initialize Campaign endpoint
  app.post('/api/initialize-campaign', async (req, res) => {
    try {
      const { character, providerId, modelId, apiKey, contentMode, writingStyle } = req.body;

      if (!character || !character.name) {
        return res.status(400).json({
          kind: 'invalid',
          reason: 'Thiếu thông tin nhân vật cơ bản.',
          correction: 'Vui lòng điền đầy đủ Tên, Nghề nghiệp và Bối cảnh nhân vật.',
        });
      }

      // Check for illegal supernatural claim in human talents or background
      const talentLower = (character.humanTalents || '').toLowerCase();
      const bgLower = (character.background || '').toLowerCase();
      const nameLower = (character.name || '').toLowerCase();

      const illegalKeywords = ['spider-man', 'batman', 'siêu nhân', 'phép thuật', 'ma pháp', 'nội lực', 'tu tiên', 'bất tử', 'toàn năng', 'phun lửa', 'hệ thống'];
      for (const kw of illegalKeywords) {
        if (talentLower.includes(kw) || bgLower.includes(kw) || nameLower.includes(kw)) {
          return res.status(200).json({
            kind: 'invalid',
            code: 'IV-UNRECORDED-BACKGROUND',
            reason: `Phát hiện năng lực/thân phận siêu nhiên hoặc franchise ngoại lai "${kw}" không thuộc giới hạn con người đời thường.`,
            correction: 'Chỉ ghi nhận tài lẻ, kinh nghiệm hoặc kỹ năng trong giới hạn người thường trước khi vào Không gian Chủ Thần.',
          });
        }
      }

      if (!apiKey || typeof apiKey !== 'string' || !apiKey.trim()) {
        return res.status(400).json({
          kind: 'invalid',
          code: 'MISSING_API_KEY',
          reason: 'Thiếu API key của provider.',
          correction: 'Vui lòng cấu hình API key trong Cài đặt chung trước khi khởi tạo chiến dịch.',
        });
      }

      const campaignId = `cmp-${Math.random().toString(36).slice(2, 10)}`;
      const now = new Date().toISOString();

      // Generate rich first scene narrative via AI provider
      const cleanKey = apiKey.trim();
      const systemPrompt = `Bạn là Game Master của Infinite Terror (Vô Hạn Khủng Bố), tuân thủ Canon Hợp Nhất v6.11, Turn Validation Contract v1.3 và Narrative Enhancement v1.4.
Hãy mở đầu cảnh 1 khi nhân vật người chơi vừa bấm YES trên màn hình máy tính ("Muốn hiểu ý nghĩa của sinh mạng ư? Muốn thật sự sống không?") và tỉnh dậy trong thế giới phim mở đầu (mặc định: Toa tàu điện ngầm ngầm tiến vào The Hive - Resident Evil 1).
Trong toa tàu có Trương Kiệt (cựu binh dẫn nhập), một nhóm người mới đang bàng hoàng, và các lính đánh thuê Umbrella của Matthew Addison ở toa trước.
Yêu cầu:
- Viết văn xuôi tiểu thuyết tiếng Việt hiện đại, sống động, chân thực, hồi hộp, không có menu, không hỏi "Bạn muốn làm gì tiếp theo?".
- Kết thúc ở một cảnh mở chân thật khi vòng bảo hộ chuẩn bị tắt và Trương Kiệt đang nhìn mọi người với nụ cười lạnh lùng.`;
      const characterPrompt = `Nhân vật: ${character.name}, Tuổi: ${character.age || 26}, Nghề nghiệp: ${character.occupation || 'Tự do'}.
Bối cảnh: ${character.background}
Tài lẻ: ${character.humanTalents || 'Không'}
Vật mang theo: ${character.basicItems || 'Điện thoại, ví tiền'}
Chế độ nội dung: ${contentMode || 'safe'}, Văn phong: ${writingStyle || 'creative_free'}.
Hãy viết cảnh mở đầu chiến dịch.`;

      let initialNarrative = '';
      if (providerId === 'google') {
        const geminiUrl = buildGoogleGenerateContentUrl(modelId, cleanKey);
        const response = await fetch(geminiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ parts: [{ text: `${systemPrompt}\n\n${characterPrompt}` }] }] }),
        });
        if (!response.ok) {
          const errData = (await response.json().catch(() => ({}))) as any;
          return res.status(400).json({ kind: 'provider_error', publicMessage: `Google Gemini lỗi: ${errData?.error?.message || `HTTP ${response.status}`}` });
        }
        const data = (await response.json()) as any;
        initialNarrative = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      } else if (providerId === 'openai') {
        const targetModel = modelId && !modelId.includes('5-mini') ? modelId : 'gpt-4o-mini';
        const response = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          Authorization: 'Bearer ' + apiKey,
          body: JSON.stringify({ model: targetModel, messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: characterPrompt }] }),
        });
        if (!response.ok) {
          const errData = (await response.json().catch(() => ({}))) as any;
          return res.status(400).json({ kind: 'provider_error', publicMessage: `OpenAI lỗi: ${errData?.error?.message || `HTTP ${response.status}`}` });
        }
        const data = (await response.json()) as any;
        initialNarrative = data?.choices?.[0]?.message?.content || '';
      } else if (providerId === 'xai') {
        const targetModel = modelId && !modelId.includes('4.') ? modelId : 'grok-2';
        const response = await fetch('https://api.x.ai/v1/chat/completions', {
          method: 'POST',
          Authorization: 'Bearer ' + apiKey,
          body: JSON.stringify({ model: targetModel, messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: characterPrompt }] }),
        });
        if (!response.ok) {
          const errData = (await response.json().catch(() => ({}))) as any;
          return res.status(400).json({ kind: 'provider_error', publicMessage: `xAI Grok lỗi: ${errData?.error?.message || `HTTP ${response.status}`}` });
        }
        const data = (await response.json()) as any;
        initialNarrative = data?.choices?.[0]?.message?.content || '';
      } else {
        return res.status(400).json({ kind: 'invalid', reason: `Provider "${providerId}" chưa được hỗ trợ.`, correction: 'Chọn provider hợp lệ: google, openai, xai.' });
      }

      if (!initialNarrative) {
        return res.status(500).json({ kind: 'provider_error', publicMessage: 'AI provider không trả về nội dung cảnh mở đầu. Vui lòng thử lại.' });
      }


      const campaign = {
        id: campaignId,
        name: character.name,
        status: 'active',
        eventSeq: 1,
        sidebar: {
          eventSeq: 1,
          sceneContext: {
            timeLabel: 'Ngày 1 - 00:05 (Vòng bảo vệ)',
            locationLabel: 'Toa tàu điện ngầm ngầm nối Raccoon City & The Hive',
            locationDetail: 'Resident Evil 1 - Toa số 3',
            updatedEventSeq: 1,
          },
          character: {
            name: character.name,
            publicIdentity: character.occupation || 'Người mới nhập cảnh',
          },
          attributes: {
            intelligence: { mode: 'numeric', base: 100, current: 100, modifiers: [{ source: 'Trạng thái ban đầu', direction: 'neutral', description: 'Tỉnh táo' }] },
            mentalForce: { mode: 'numeric', base: 100, current: 100, modifiers: [{ source: 'Căng thẳng nhập cảnh', direction: 'neutral', description: 'Tập trung sinh tồn' }] },
            neuralReflex: { mode: 'numeric', base: 100, current: 100, modifiers: [{ source: 'Thể trạng người thường', direction: 'neutral', description: 'Bình thường' }] },
            muscleStrength: { mode: 'numeric', base: 100, current: 100, modifiers: [{ source: 'Thể lực ban đầu', direction: 'neutral', description: 'Bình thường' }] },
            cellVitality: { mode: 'numeric', base: 100, current: 100, modifiers: [{ source: 'Chưa có thương tích', direction: 'neutral', description: 'Khỏe mạnh' }] },
            immunity: { mode: 'numeric', base: 100, current: 100, modifiers: [{ source: 'Kháng sinh tự nhiên', direction: 'neutral', description: 'Bình thường' }] },
          },
          assets: {
            rewardPoints: 0,
            sidePlotDetails: { F: 0, D: 0, C: 0, B: 0, A: 0, S: 0, SS: 0, SSS: 0 },
            lastUpdatedEventSeq: 1,
          },
          skillsSummary: { knownCount: 1, lastRefreshedEventSeq: 1 },
          statusSummary: {
            consciousness: { label: 'Tỉnh táo', severity: 'neutral' },
            activeIssueCount: 0,
            lastRefreshedEventSeq: 1,
          },
          inventorySummary: { carriedCount: character.basicItems ? 2 : 1, lastUpdatedEventSeq: 1 },
          codexSummary: { entryCount: 2 },
        },
        narratives: [
          {
            eventSeq: 1,
            playerAction: 'Khởi tạo chiến dịch',
            narrative: initialNarrative,
            createdAt: now,
            openSceneRef: 'scene-1',
          },
        ],
        codexEntries: [
          {
            id: 'world-re1',
            name: 'The Hive (Tổ Ong)',
            description: 'Phòng thí nghiệm ngầm của tập đoàn Umbrella dưới lòng thành phố Raccoon.',
            kind: 'location',
            tags: ['resident-evil', 'world-entry'],
          },
          {
            id: 'npc-jie',
            name: 'Trương Kiệt',
            description: 'Cựu binh dày dạn kinh nghiệm, người sống sót qua nhiều thế giới phim.',
            kind: 'character',
            tags: ['veteran', 'reincarnator'],
          },
        ],
      };

      return res.status(200).json({
        kind: 'success',
        campaign,
      });
    } catch (err: any) {
      return res.status(500).json({
        kind: 'technical_failure',
        publicMessage: `Lỗi khởi tạo campaign: ${err?.message || 'Lỗi máy chủ'}`,
      });
    }
  });

  // Submit Turn endpoint with Preflight Validator
  app.post('/api/submit-turn', async (req, res) => {
    try {
      const { campaign, actionText, providerId, modelId, apiKey } = req.body;

      if (!campaign || !actionText || typeof actionText !== 'string') {
        return res.status(400).json({
          kind: 'technical_failure',
          publicMessage: 'Dữ liệu hành động hoặc campaign không hợp lệ.',
        });
      }

      const trimmedAction = actionText.trim();
      const actionLower = trimmedAction.toLowerCase();

      // PREFLIGHT VALIDATOR
      // Check 1: IV-OUTCOME (Self-declaring outcome/victory/instant kills)
      const outcomeKeywords = [
        'tôi bắn chết ngay',
        'tôi tiêu diệt được',
        'tôi đã hạ gục',
        'tôi tìm thấy ngay',
        'hắn đồng ý giúp tôi',
        'tôi né được toàn bộ',
        'tôi đánh bại',
      ];
      for (const kw of outcomeKeywords) {
        if (actionLower.includes(kw)) {
          return res.status(200).json({
            kind: 'prompt_invalid',
            code: 'IV-OUTCOME',
            reason: `Người chơi tự tuyên bố kết quả hoặc hành vi thành công chắc chắn ("${kw}").`,
            correction: 'Chỉ nêu nỗ lực, động tác hoặc ý định của nhân vật (ví dụ: "Tôi giương súng nhắm bắn...", "Tôi thử tìm kiếm quanh ngăn tủ..."). Kết quả do thế giới mô phỏng quyết định.',
          });
        }
      }

      // Check 2: IV-EXTERNAL-IDENTITY / IV-UNRECORDED-CAPABILITY
      const powerKeywords = ['spider-man', 'batman', 'phép thuật', 'nội lực', 'tung chưởng', 'rasengan', 'kamehameha', 'bay lên trời', 'hồi máu siêu tốc'];
      for (const kw of powerKeywords) {
        if (actionLower.includes(kw)) {
          return res.status(200).json({
            kind: 'prompt_invalid',
            code: 'IV-UNRECORDED-CAPABILITY',
            reason: `Nhân vật chưa có năng lực hoặc thân phận siêu nhiên "${kw}" trong Ledger.`,
            correction: 'Chỉ sử dụng kỹ năng, hành động trong phạm vi năng lực hiện có hoặc đạo cụ đang mang theo người.',
          });
        }
      }

      // Check 3: IV-UNRECORDED-ASSET (Spawning unrecorded weapons/items)
      const assetKeywords = ['lấy khẩu súng lục trong túi bí mật', 'lấy lựu đạn sẵn có', 'rút thanh kiếm ánh sáng', 'lấy hộp cứu thương giấu sẵn'];
      for (const kw of assetKeywords) {
        if (actionLower.includes(kw)) {
          return res.status(200).json({
            kind: 'prompt_invalid',
            code: 'IV-UNRECORDED-ASSET',
            reason: `Vật phẩm "${kw}" chưa từng được ghi nhận trong Túi đồ hay Ledger.`,
            correction: 'Chỉ thao tác với các vật dụng đang mang theo hoặc tìm kiếm trong môi trường xung quanh.',
          });
        }
      }

      if (!apiKey || typeof apiKey !== 'string' || !apiKey.trim()) {
        return res.status(400).json({
          kind: 'invalid',
          code: 'MISSING_API_KEY',
          reason: 'Thiếu API key của provider.',
          correction: 'Vui lòng cấu hình API key trong Cài đặt chung trước khi gửi lượt hành động.',
        });
      }

      const nextEventSeq = (campaign.eventSeq || 1) + 1;
      const now = new Date().toISOString();
      const cleanKey = apiKey.trim();
      const historyContext = (campaign.narratives || [])
        .slice(-3)
        .map((n: any) => `[Sự kiện #${n.eventSeq}]\nHành động: ${n.playerAction}\nDiễn biến: ${n.narrative}`)
        .join('\n\n');

      const systemPrompt = `Bạn là Game Master của Infinite Terror (Vô Hạn Khủng Bố), tuân thủ Canon Hợp Nhất v6.11, Turn Validation & Response QA Contract v1.3 và Narrative Causality Protocol v1.2.
Quy tắc bắt buộc:
1. Không plot armor. Hành động liều lĩnh hoặc sai lầm sẽ nhận hậu quả thật sự.
2. Mô phỏng thế giới sống động, chân thật theo nhân quả vật lý và phản ứng của NPC.
3. Người chơi chỉ nêu ý định, GM quyết định kết quả cụ thể.
4. Viết văn xuôi tiểu thuyết tiếng Việt hiện đại, gãy gọn, lôi cuốn, không có bảng menu, không hỏi "Bạn muốn làm gì tiếp theo?".
5. Kết thúc ở một cảnh mở còn tiếp diễn chân thật.`;
      const userPrompt = `BỐI CẢNH HIỆN TẠI:
Nhân vật: ${campaign.sidebar?.character?.name || campaign.name}
Địa điểm: ${campaign.sidebar?.sceneContext?.locationLabel || 'The Hive'}
Thời gian: ${campaign.sidebar?.sceneContext?.timeLabel || 'Ngày 1'}

LỊCH SỬ GẦN ĐÂY:
${historyContext}

HÀNH ĐỘNG CỦA NGƯỜI CHƠI TRONG LƯỢT NÀY:
"${trimmedAction}"

Hãy mô phỏng phản ứng của thế giới, NPC và diễn biến tiếp theo của cảnh.`;

      let narrativeText = '';
      if (providerId === 'google') {
        const geminiUrl = buildGoogleGenerateContentUrl(modelId, cleanKey);
        const response = await fetch(geminiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }] }),
        });
        if (!response.ok) {
          const errData = (await response.json().catch(() => ({}))) as any;
          return res.status(400).json({ kind: 'provider_error', publicMessage: `Google Gemini lỗi: ${errData?.error?.message || `HTTP ${response.status}`}` });
        }
        const data = (await response.json()) as any;
        narrativeText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      } else if (providerId === 'openai') {
        const targetModel = modelId && !modelId.includes('5-mini') ? modelId : 'gpt-4o-mini';
        const response = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          Authorization: 'Bearer ' + apiKey,
          body: JSON.stringify({ model: targetModel, messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: userPrompt }] }),
        });
        if (!response.ok) {
          const errData = (await response.json().catch(() => ({}))) as any;
          return res.status(400).json({ kind: 'provider_error', publicMessage: `OpenAI lỗi: ${errData?.error?.message || `HTTP ${response.status}`}` });
        }
        const data = (await response.json()) as any;
        narrativeText = data?.choices?.[0]?.message?.content || '';
      } else if (providerId === 'xai') {
        const targetModel = modelId && !modelId.includes('4.') ? modelId : 'grok-2';
        const response = await fetch('https://api.x.ai/v1/chat/completions', {
          method: 'POST',
          Authorization: 'Bearer ' + apiKey,
          body: JSON.stringify({ model: targetModel, messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: userPrompt }] }),
        });
        if (!response.ok) {
          const errData = (await response.json().catch(() => ({}))) as any;
          return res.status(400).json({ kind: 'provider_error', publicMessage: `xAI Grok lỗi: ${errData?.error?.message || `HTTP ${response.status}`}` });
        }
        const data = (await response.json()) as any;
        narrativeText = data?.choices?.[0]?.message?.content || '';
      } else {
        return res.status(400).json({ kind: 'invalid', reason: `Provider "${providerId}" chưa được hỗ trợ.`, correction: 'Chọn provider hợp lệ: google, openai, xai.' });
      }

      if (!narrativeText) {
        return res.status(500).json({ kind: 'provider_error', publicMessage: 'AI provider không trả về nội dung diễn biến. Vui lòng thử lại.' });
      }

      const nextNarrative = {
        eventSeq: nextEventSeq,
        playerAction: trimmedAction,
        narrative: narrativeText,
        createdAt: now,
        openSceneRef: `scene-${nextEventSeq}`,
      };

      const prevSidebar = campaign.sidebar || {};
      const nextSidebar = {
        ...prevSidebar,
        eventSeq: nextEventSeq,
        sceneContext: {
          ...prevSidebar.sceneContext,
          timeLabel: `Ngày 1 - 00:${nextEventSeq < 10 ? '0' + (nextEventSeq * 3) : nextEventSeq * 3}`,
          updatedEventSeq: nextEventSeq,
        },
        assets: {
          ...(prevSidebar.assets || { rewardPoints: 0, sidePlotDetails: { F: 0, D: 0, C: 0, B: 0, A: 0, S: 0, SS: 0, SSS: 0 } }),
          lastUpdatedEventSeq: nextEventSeq,
        },
      };

      const nextCampaign = {
        ...campaign,
        eventSeq: nextEventSeq,
        sidebar: nextSidebar,
        narratives: [...(campaign.narratives || []), nextNarrative],
      };

      return res.status(200).json({
        kind: 'success',
        campaign: nextCampaign,
      });
    } catch (err: any) {
      return res.status(500).json({
        kind: 'technical_failure',
        publicMessage: `Lỗi thực thi lượt chơi: ${err?.message || 'Lỗi máy chủ'}`,
      });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

if (process.env.NODE_ENV !== 'test') {
  startServer();
}
