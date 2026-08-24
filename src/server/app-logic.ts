import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { getProviderCatalogResponse, getProviderModelsResponse, testProviderConnection } from './provider-settings-api.js';
import { loadInitializedDocsData } from './docs-loader.js';

const __filename = typeof import.meta?.url === 'string' ? fileURLToPath(import.meta.url) : '';
const __dirname = __filename ? path.dirname(__filename) : process.cwd();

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
      return `https://generativelanguage.googleapis.com/v1beta/models/${modelId}:generateContent?key=${apiKey}`;
  }
}

function formatStandardGameTime(totalMinutes: number): string {
  const safeTotal = Math.max(0, Math.floor(totalMinutes));
  const days = Math.max(1, 1 + Math.floor(safeTotal / (24 * 60)));
  const dayMinutes = safeTotal % (24 * 60);
  const hours = Math.floor(dayMinutes / 60);
  const mins = dayMinutes % 60;
  const hh = String(hours).padStart(2, '0');
  const mm = String(mins).padStart(2, '0');
  return `Ngày ${days} - ${hh}:${mm}`;
}

function calculateGameTime(prevTimeLabel?: string, eventSeq: number = 1): string {
  let totalMinutes = 17 * 60 + 30; // Default in-world afternoon entry: 17:30
  if (prevTimeLabel && typeof prevTimeLabel === 'string') {
    const match = prevTimeLabel.match(/(?:Ngày\s+(\d+)\s*[-:]\s*)?(\d{1,2}):(\d{1,2})/i);
    if (match) {
      const day = match[1] ? Math.max(1, parseInt(match[1], 10)) : 1;
      const hour = Math.min(23, Math.max(0, parseInt(match[2], 10)));
      let rawMin = parseInt(match[3], 10);
      if (rawMin > 59) rawMin = rawMin % 60;
      const advance = eventSeq <= 1 ? 0 : 3; // Keep initial scene time exact on turn 1; advance ~3 mins on subsequent turns
      totalMinutes = (day - 1) * 24 * 60 + hour * 60 + rawMin + advance;
    }
  }
  return formatStandardGameTime(totalMinutes);
}

function localPostGenerationValidate(narrative: string, packet: any): string {
  if (!narrative) return '';
  let cleaned = narrative;

  const forbiddenTerms = [
    /thẻ biến số/gi,
    /bia biến số/gi,
    /normal mode/gi,
    /hell mode/gi,
    /chế độ địa ngục/gi,
    /game master/gi,
    /người chơi/gi,
    /chế độ game/gi,
    /hệ thống UI/gi,
  ];
  for (const term of forbiddenTerms) {
    cleaned = cleaned.replace(term, '');
  }

  const questionMatches = [
    /bạn có muốn/gi,
    /bạn sẽ làm gì/gi,
    /bạn định làm gì/gi,
    /quyết định của bạn/gi,
    /bạn sẽ chọn/gi,
  ];
  for (const q of questionMatches) {
    if (cleaned.match(q)) {
      cleaned = cleaned.replace(/[\s,.;-]*bạn sẽ làm gì tiếp theo\s*\??/gi, '...');
      cleaned = cleaned.replace(/[\s,.;-]*quyết định của bạn là gì\s*\??/gi, '...');
    }
  }

  return cleaned;
}

interface AICallOptions {
  providerId: string;
  modelId?: string;
  apiKey: string;
  systemInstruction?: string;
  prompt: string;
  isJsonMode?: boolean;
  temperature?: number;
  maxOutputTokens?: number;
}

async function callAIProvider(options: AICallOptions): Promise<string> {
  const { providerId, apiKey, systemInstruction, prompt, isJsonMode, temperature, maxOutputTokens } = options;
  const cleanKey = (apiKey || '').trim();
  if (!cleanKey) {
    throw new Error('Thiếu API key cho AI provider.');
  }
  const temp = temperature ?? (isJsonMode ? 0.7 : 0.85);

  let activeModelId = options.modelId;
  const maxAttempts = 5;
  let attempt = 0;

  while (attempt < maxAttempts) {
    attempt++;
    try {
      if (providerId === 'google') {
        const geminiUrl = buildGoogleGenerateContentUrl(activeModelId, cleanKey);
        const bodyObj: any = {
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: isJsonMode ? 'application/json' : 'text/plain',
            temperature: temp,
            ...(maxOutputTokens ? { maxOutputTokens } : {}),
          },
        };

        if (systemInstruction) {
          bodyObj.systemInstruction = {
            parts: [{ text: systemInstruction }],
          };
        }

        const response = await fetch(geminiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(bodyObj),
        });

        if (!response.ok) {
          const errData = (await response.json().catch(() => ({}))) as any;
          throw new Error(`Google Gemini lỗi: ${errData?.error?.message || `HTTP ${response.status}`}`);
        }

        const data = (await response.json()) as any;
        return data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      } else if (providerId === 'openrouter' || providerId === 'openai') {
        const targetModel = activeModelId && activeModelId.trim() ? activeModelId : 'google/gemini-2.5-flash:free';
        const messages: any[] = [];
        if (systemInstruction) {
          messages.push({ role: 'system', content: systemInstruction });
        }
        messages.push({ role: 'user', content: prompt });

        const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${cleanKey}`,
            'HTTP-Referer': 'https://infinite-terror-studio.app',
            'X-Title': 'Infinite Terror Studio',
          },
          body: JSON.stringify({
            model: targetModel,
            messages,
            ...(isJsonMode ? { response_format: { type: 'json_object' } } : {}),
            temperature: temp,
          }),
        });

        if (!response.ok) {
          const errData = (await response.json().catch(() => ({}))) as any;
          throw new Error(`OpenRouter lỗi: ${errData?.error?.message || errData?.message || `HTTP ${response.status}`}`);
        }

        const data = (await response.json()) as any;
        return data?.choices?.[0]?.message?.content || '';
      } else if (providerId === 'agnes-ai') {
        const targetModel = activeModelId && activeModelId.startsWith('agnes-') ? activeModelId : 'agnes-2.5-flash';
        const messages: any[] = [];
        if (systemInstruction) {
          messages.push({ role: 'system', content: systemInstruction });
        }
        messages.push({ role: 'user', content: prompt });

        const response = await fetch('https://apihub.agnes-ai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${cleanKey}`,
          },
          body: JSON.stringify({
            model: targetModel,
            messages,
            temperature: temp,
          }),
        });

        if (!response.ok) {
          const errData = (await response.json().catch(() => ({}))) as any;
          throw new Error(`Agnes AI lỗi: ${errData?.error?.message || `HTTP ${response.status}`}`);
        }

        const data = (await response.json()) as any;
        return data?.choices?.[0]?.message?.content || '';
      } else {
        throw new Error(`Provider "${providerId}" chưa được hỗ trợ.`);
      }
    } catch (err: any) {
      const errMsg = err?.message || '';
      const isQuotaError = errMsg.includes('Quota exceeded') || errMsg.includes('quota') || errMsg.includes('rate limit') || errMsg.includes('429');

      if (isQuotaError && attempt < maxAttempts) {
        console.warn(`[callAIProvider] Quota/Rate-limit encountered on attempt ${attempt}: ${errMsg}`);

        // Try to parse recommended backoff from Gemini response
        let waitMs = attempt * 2000;
        const match = errMsg.match(/Please retry in ([\d.]+)s/i);
        if (match) {
          const seconds = parseFloat(match[1]);
          if (!isNaN(seconds)) {
            waitMs = Math.ceil(seconds * 1000) + 500;
          }
        }

        // Auto-fallback model logic to bypass model-specific rate limiting
        if (providerId === 'google') {
          const modelLower = (activeModelId || '').toLowerCase();
          if (waitMs > 10000 || attempt >= 2) {
            if (modelLower.includes('3.6') || modelLower.includes('3.5')) {
              activeModelId = 'gemini-2.5-flash';
              console.warn(`[callAIProvider] Falling back to standard model ${activeModelId} due to high wait time (${waitMs}ms)`);
              waitMs = 1000; // Reset wait time to a short delay
            } else if (modelLower.includes('2.5-flash')) {
              activeModelId = 'gemini-2.0-flash';
              console.warn(`[callAIProvider] Falling back to alternative model ${activeModelId}`);
              waitMs = 1000;
            } else if (modelLower.includes('2.0-flash')) {
              activeModelId = 'gemini-1.5-flash';
              console.warn(`[callAIProvider] Falling back to legacy alternative model ${activeModelId}`);
              waitMs = 1000;
            }
          }
        }

        console.log(`[callAIProvider] Sleeping for ${waitMs}ms before retrying (Attempt ${attempt + 1}/${maxAttempts})...`);
        await new Promise(resolve => setTimeout(resolve, waitMs));
        continue;
      }

      // If we got here, it's either not a quota error, or we exhausted all retries
      throw err;
    }
  }
  throw new Error('Không thể hoàn thành yêu cầu AI sau nhiều lần thử lại.');
}

// AI initialization will handle worlds and guides
export const app = express();
app.use(express.json());

app.get('/api/settings/providers/catalog', async (_req, res) => {
  const payload = await getProviderCatalogResponse();
  return res.status(200).json(payload);
});

app.get('/api/settings/env-keys', (_req, res) => {
  return res.status(200).json({
    google: !!(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()),
    openrouter: !!((process.env.OPENROUTER_API_KEY && process.env.OPENROUTER_API_KEY.trim()) || (process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY.trim())),
    'agnes-ai': !!(process.env.AGNES_API_KEY && process.env.AGNES_API_KEY.trim()),
  });
});

app.get('/api/initialized-docs', (_req, res) => {
  const docsData = loadInitializedDocsData();
  return res.status(200).json(docsData);
});

app.get('/api/settings/providers/:providerId/models', async (req, res) => {
  const userApiKey = typeof req.query.apiKey === 'string' ? req.query.apiKey : undefined;
  const result = await getProviderModelsResponse(req.params.providerId, userApiKey);
  return res.status(result.statusCode).json(result.body);
});

app.post(['/api/verify-provider', '/api/test-connection'], async (req, res) => {
  const result = await testProviderConnection(req.body || {});
  return res.status(result.statusCode).json(result.body);
});

// Generate Character via AI Provider
app.post('/api/generate-character', async (req, res) => {
  try {
    const { providerId, modelId, apiKey } = req.body;
    const resolvedApiKey = apiKey?.trim();

    if (!resolvedApiKey) {
      return res.status(400).json({
        success: false,
        error: 'Thiếu API key của provider. Vui lòng cấu hình trong Cài đặt chung.',
      });
    }

    const promptText = `Bạn là Game Master của thế giới Vô Hạn Khủng Bố (Infinity Terror). Hãy tạo ngẫu nhiên một hồ sơ nhân vật con người bình thường (người trần mắt thịt, không có siêu năng lực trước khi vào không gian Chủ Thần).
Yêu cầu bắt buộc: Trả về DUY NHẤT một JSON hợp lệ (không kèm lời dẫn, không bọc markdown \`\`\`json) có đầy đủ các trường sau:
{
  "name": "Họ và tên nhân vật thực tế (người Việt)",
  "age": 26,
  "occupation": "Nghề nghiệp cụ thể đời thường",
  "bgOrigin": "Xuất thân & Hoàn cảnh gia đình",
  "bgPersonality": "Tính cách & Thế giới quan",
  "bgTurningPoint": "Sự kiện bước ngoặt hoặc bi kịch trong đời thường (không bắt buộc, có thể để trống)",
  "humanTalents": "Kỹ năng đời thường con người (ví dụ: bơi lội tốt, ghi nhớ sơ đồ, bình tĩnh khi căng thẳng, sơ cứu cơ bản...)",
  "basicItems": ["Điện thoại", "Ví tiền", "Bật lửa", "Chìa khóa"],
  "writingStyle": "creative_free"
}
Lưu ý basicItems là một MẢNG chứa các vật dụng, tối đa 5 vật dụng, không được chứa các từ nối như "và", "hoặc".`;

    const jsonResponseText = await callAIProvider({
      providerId,
      modelId,
      apiKey: resolvedApiKey,
      prompt: promptText,
      isJsonMode: true,
      temperature: 0.85,
    });

    if (!jsonResponseText) {
      return res.status(500).json({
        success: false,
        error: 'AI provider không trả về dữ liệu nhân vật. Vui lòng thử lại.',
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
        bgOrigin: String(parsedCharacter.bgOrigin || ''),
        bgPersonality: String(parsedCharacter.bgPersonality || ''),
        bgTurningPoint: String(parsedCharacter.bgTurningPoint || ''),
        humanTalents: String(parsedCharacter.humanTalents || ''),
        basicItems: Array.isArray(parsedCharacter.basicItems) ? parsedCharacter.basicItems.join(', ') : String(parsedCharacter.basicItems || ''),
        writingStyle:
          parsedCharacter.writingStyle === 'canon_strict'
            ? 'canon_strict'
            : 'creative_free',
        background: [
          parsedCharacter.bgOrigin ? `Xuất thân: ${parsedCharacter.bgOrigin}` : '',
          parsedCharacter.bgPersonality ? `Tính cách: ${parsedCharacter.bgPersonality}` : '',
          parsedCharacter.bgTurningPoint ? `Bước ngoặt: ${parsedCharacter.bgTurningPoint}` : '',
        ]
          .filter(Boolean)
          .join('\n\n'),
      },
    });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: `Lỗi xử lý tạo nhân vật bằng AI: ${err?.message || 'Không rõ lỗi'}`,
    });
  }
});

// Validate item AI
app.post('/api/validate-item-ai', async (req, res) => {
  try {
    const { itemName, providerId, modelId, apiKey } = req.body;
    const cleanItemName = (itemName || '').trim();
    const resolvedApiKey = apiKey?.trim();

    if (!cleanItemName) {
      return res.status(200).json({ valid: false, reason: 'Tên vật dụng không được bỏ trống.' });
    }

    // If key is missing, return fallback valid: true to rely on local regex
    if (!resolvedApiKey) {
      return res.status(200).json({ valid: true });
    }

    const promptText = `Bạn là Game Master tối cao của thế giới Vô Hạn Khủng Bố (Infinity Terror). Hãy phân tích xem một con người bình thường (người trần mắt thịt trong thế giới thực, kể cả một tỷ phú giàu nhất thế giới) có thể thực sự sở hữu hoặc mua/mang theo vật phẩm này bên mình một cách hợp pháp/thực tế hay không.
Vật phẩm cần kiểm tra: "${cleanItemName}"

Các quy tắc bác bỏ (TRẢ VỀ "valid": false):
1. Có tính chất siêu nhiên, ma thuật, phép thuật, thần thoại (ví dụ: gậy phép, kiếm có linh hồn, bùa hộ mệnh thực sự có tác dụng, linh đan, thần dược, nhẫn không gian, sổ sinh tử, đá vô cực, v.v.).
2. Thuộc công nghệ viễn tưởng tương lai, ngoài hành tinh hoặc khoa học giả tưởng (ví dụ: Omnitrix, T-virus, huyết thanh siêu chiến binh, súng laser, súng plasma, nanotech, giáp nano, v.v.).
3. Vũ khí quân dụng hạng nặng bị cấm hoặc chất nổ sát thương diện rộng (ví dụ: lựu đạn, mìn, bom, tên lửa, bazooka, súng chống tăng, v.v. - cho phép mang các loại dao xếp dã ngoại, bật lửa thông thường, đèn pin).
4. Các phương tiện, tài sản quá lớn không thể mang theo người thông thường (xe tăng, ô tô, biệt thự, máy bay).

Các trường hợp chấp nhận (TRẢ VỀ "valid": true):
- Các vật dụng đời thường, thực tế, hữu hình, hợp lý, có thể mua bằng tiền hoặc sở hữu trong thực tế (kể cả hàng cao cấp nếu tỷ phú mua được): ví tiền, điện thoại thông minh, bật lửa Zippo, dao xếp nhỏ dã ngoại, thuốc men thực tế (như huyết thanh chống độc rắn, insulin, thuốc giảm đau thực tế), đèn pin, sổ tay, bút viết, đồng hồ đeo tay thường, dây xích, la bàn thường, kính râm, v.v.

Hãy trả về DUY NHẤT một chuỗi JSON hợp lệ không kèm lời dẫn nào (không bọc trong \`\`\`json):
{
  "valid": true,
  "reason": "Giải thích ngắn gọn (tối đa 2 câu bằng tiếng Việt) lý do hợp lệ hoặc không hợp lệ theo quy chuẩn trên."
}`;

    const jsonResponseText = await callAIProvider({
      providerId,
      modelId,
      apiKey: resolvedApiKey,
      prompt: promptText,
      isJsonMode: true,
      temperature: 0.1,
    });

    if (jsonResponseText) {
      const cleaned = jsonResponseText
        .trim()
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/i, '');
      const parsed = JSON.parse(cleaned);
      return res.status(200).json({
        valid: typeof parsed.valid === 'boolean' ? parsed.valid : true,
        reason: String(parsed.reason || ''),
      });
    }

    return res.status(200).json({ valid: true });
  } catch (err) {
    return res.status(200).json({ valid: true });
  }
});

app.post('/api/initialize-campaign', async (req, res) => {
  try {
    const { character, providerId, modelId, apiKey, contentMode, writingStyle, isHellMode } = req.body;

    if (!character || !character.name || !character.occupation || !character.background) {
      return res.status(400).json({
        kind: 'invalid',
        reason: 'Thiếu thông tin nhân vật cơ bản.',
        correction: 'Vui lòng điền đầy đủ Tên, Nghề nghiệp và Bối cảnh nhân vật.',
      });
    }

    // Check occupation
    const occLower = (character.occupation || '').toLowerCase();
    const illegalOccKeywords = [
      'pháp sư', 'phù thủy', 'tu tiên', 'tu sĩ', 'thần tiên', 'thánh nữ', 'thần chết',
      'ma vương', 'quỷ vương', 'ma cà rồng', 'người sói', 'chủ thần', 'phép thuật',
      'hệ thống', 'alien', 'superman', 'batman', 'iron man', 'chúa tể', 'thần thánh', 'vô địch'
    ];
    for (const kw of illegalOccKeywords) {
      if (occLower.includes(kw)) {
        return res.status(200).json({
          kind: 'invalid',
          code: 'IV-UNRECORDED-OCCUPATION',
          reason: `Nghề nghiệp "${character.occupation}" chứa yếu tố siêu nhiên, viễn tưởng hoặc hư cấu ("${kw}") không thuộc giới hạn con người đời thường.`,
          correction: 'Chỉ chọn nghề nghiệp đời thường hợp lý (Lập trình viên, Bác sĩ, Quân nhân, Giáo viên, Học sinh, Đầu bếp...).',
        });
      }
    }

    // Check for illegal supernatural claim in human talents or background
    const talentLower = (character.humanTalents || '').toLowerCase();
    const bgLower = (character.background || '').toLowerCase();
    const nameLower = (character.name || '').toLowerCase();

    const illegalKeywords = [
      'spider-man', 'batman', 'siêu nhân', 'phép thuật', 'ma pháp', 'nội lực', 'tu tiên', 'bất tử',
      'toàn năng', 'phun lửa', 'hệ thống', 'bay', 'tàng hình', 'đọc suy nghĩ', 'đọc tâm trí', 'thôi miên',
      'di chuyển tức thời', 'xuyên tường', 'điều khiển thời gian', 'biến hình', 'thấu thị', 'thiên nhãn',
      'hồi máu', 'pháp bảo', 'siêu năng lực', 'sức mạnh thần', 'bất hoại', 'phân thân', 'superman', 'iron man', 'triệu hồi'
    ];
    for (const kw of illegalKeywords) {
      if (talentLower.includes(kw)) {
        return res.status(200).json({
          kind: 'invalid',
          code: 'IV-UNRECORDED-TALENT',
          reason: `Tài lẻ/Năng khiếu chứa kỹ năng siêu nhiên hoặc phi thực tế ("${kw}").`,
          correction: 'Chỉ ghi nhận tài lẻ, kinh nghiệm hoặc kỹ năng trong giới hạn người thường trước khi vào Không gian Chủ Thần (bơi lội, sơ cứu, phản xạ nhanh...).',
        });
      }
      if (bgLower.includes(kw) || nameLower.includes(kw)) {
        return res.status(200).json({
          kind: 'invalid',
          code: 'IV-UNRECORDED-BACKGROUND',
          reason: `Phát hiện năng lực/thân phận siêu nhiên hoặc franchise ngoại lai "${kw}" không thuộc giới hạn con người đời thường.`,
          correction: 'Chỉ ghi nhận tài lẻ, kinh nghiệm hoặc kỹ năng trong giới hạn người thường trước khi vào Không gian Chủ Thần.',
        });
      }
    }

    // Check for unrecorded/supernatural item claims in basicItems (IV-UNRECORDED-ASSET)
    const itemsLower = (character.basicItems || '').toLowerCase();
    const illegalItemKeywords = ['kiếm có linh hồn', 'nhẫn không gian', 'pháp bảo', 'linh đan', 'ma thuật', 'súng laser', 'súng plasma', 'bình máu', 'ma pháp', 'thần dược', 'gậy phép', 'bí kíp'];
    for (const kw of illegalItemKeywords) {
      if (itemsLower.includes(kw)) {
        return res.status(200).json({
          kind: 'invalid',
          code: 'IV-UNRECORDED-ASSET',
          reason: `Phát hiện vật phẩm mang theo không hợp lệ hoặc siêu nhiên "${kw}" không thuộc giới hạn con người đời thường.`,
          correction: 'Chỉ đề xuất các vật phẩm đời thường, hữu hình và hợp lý như điện thoại, ví tiền, đèn pin nhỏ, bật lửa...',
        });
      }
    }

    const resolvedApiKey = apiKey?.trim();

    if (!resolvedApiKey) {
      return res.status(400).json({
        kind: 'invalid',
        code: 'MISSING_API_KEY',
        reason: 'Thiếu API key của provider.',
        correction: 'Vui lòng cấu hình API key trong Cài đặt chung trước khi khởi tạo chiến dịch.',
      });
    }

    const cleanKey = resolvedApiKey;
    const campaignId = `cmp-${Math.random().toString(36).slice(2, 10)}`;
    const now = new Date().toISOString();

    // PASS 1: SIMULATION & EXTRACTION (JSON Mode)
    const simulationPrompt = `Bạn là Game Master tối cao của hệ thống Infinite Terror (Vô Hạn Khủng Bố), tuân thủ CANON HỢP NHẤT v6.11.
Hãy khởi tạo thông số, nhóm tân binh theo PIPELINE THỰC THI và bối cảnh khởi đầu cho chiến dịch.

=== QUY TRÌNH KỊCH BẢN PIPELINE KHỞI TẠO ĐỘI HÌNH ===

BƯỚC 1: RANDOMIZE SỐ LƯỢNG VÀ THUỘC TÍNH TÂN BINH (NEWBIES)
- Randomize số lượng tân binh cùng nhập cảnh dựa theo thế giới phim và độ khó chiến dịch (thường từ 3 đến 10 người; trong thế giới đại thảm họa hoặc Hell Mode có thể từ 6 đến 15 người).
- BẮT BUỘC RANDOMIZE TÀI NĂNG TÂN BINH:
  + Nhiều tân binh hoàn toàn là dân thường KHÔNG CÓ TÀI NĂNG ĐẶC BIỆT (ghi "Không có năng khiếu đặc biệt").
  + Một số tân binh có tài năng đời thường (sơ cứu, sửa xe, lập trình, phản xạ nhanh, tập bắn cung...).
  + CHẾ ĐỘ HIỆN TẠI IS_HELL_MODE = ${!!isHellMode}: ${isHellMode ? 'BẮT BUỘC TĂNG XÁC SUẤT xuất hiện tân binh có tài năng cao cấp, bối cảnh đặc biệt, thậm chí NGƯỜI BIẾN ĐỔI GEN (Genetic-modified human), sát thủ, lính đánh thuê hoặc vật thí nghiệm sinh học trốn thoát!' : 'Tỉ lệ dân thường chiếm đa số.'}
- QUY TẮC BẢO MẬT BẮT BUỘC DÀNH CHO TÂN BINH:
  + Mỗi tân binh BẮT BUỘC có trường "appearance" (Mô tả diện mạo / trang phục bên ngoài như "Thanh niên đeo kính gọng đen run rẩy", "Người phụ nữ mặc váy công sở", "Gã đàn ông béo bụng").
  + Tên thật (name), Nghề nghiệp (occupation), Bối cảnh (background) và Tài năng (talent) vẫn được AI khởi tạo ngầm để hệ thống theo dõi, nhưng CHƯA ĐƯỢC BỘC LỘ cho nhân vật chính biết khi mới tỉnh dậy.

BƯỚC 2: TÍNH TOÁN NĂNG LỰC ĐỘI & CHỌN THẾ GIỚI PHIM (BAO GỒM CẢ NGƯỜI DẪN NHẬP - GUIDER)
- Đội hình tính gồm: Nhân vật chính + Toàn bộ Tân binh + NGƯỜI DẪN NHẬP (Lưu ý: Người Dẫn Nhập hiện tại cực kỳ mạnh, là cựu binh đã sống sót qua ít nhất 3 thế giới).
- Tổng hợp kỹ năng, nghề nghiệp và hỏa lực của cả đội (kể cả sức mạnh gánh đội của Người Dẫn Nhập) để lựa chọn THẾ GIỚI PHIM phù hợp (ví dụ: Resident Evil, Alien, Silent Hill, Predator, Jurassic Park, The Thing, Deep Blue Sea, Starship Troopers...).

BƯỚC 3: SÀO LỌC / ĐÀO THẢI THÀNH VIÊN (CUT OUT MEMBERS)
- Ngay khi nhập cảnh hoặc dịch chuyển, Chủ Thần hoặc môi trường khắc nghiệt có thể lập tức loại bỏ / phân tách một vài thành viên không đủ khả năng thích nghi (ví dụ: 1-2 tân binh hoảng loạn tháo chạy ra khỏi bán kính 100m của Chủ Thần bị nổ tung đầu, hoặc ngất xỉu không chịu nổi áp lực không gian).
- Ghi nhận chi tiết quy trình này vào trường squadPipelineLog và openingFacts.

=== QUY TẮC VỀ BẢO MẬT DANH TÍNH TẤT CẢ NGƯỜI LẠ (GUIDER VÀ TÂN BINH) ===
- TUYỆT ĐỐI KHÔNG DÙNG NÊU TÊN "Người Dẫn Đường" HAY "Cựu binh bí ẩn".
- BẮT BUỘC miêu tả Người Dẫn Nhập và các Tân binh bằng diện mạo/độ tuổi/xưng hô đời thường của những NGƯỜI LẠ MẶT ngẫu nhiên mà nhân vật chính nhìn thấy khi mới tỉnh dậy.
- Trong trường scenario.guideName: Đặt tên theo xưng hô diện mạo đó (ví dụ: "Người đàn ông trung niên", "Phụ nữ trung niên tóc ngắn").
- Trong trường scenario.guideDesc: Mô tả chi tiết trang phục, khí chất lạnh lùng, vết sẹo và khẩu súng trên tay.
- TUYỆT ĐỐI KHÔNG TIẾT LỘ TÊN THẬT, NGHỀ NGHIỆP, BỐI CẢNH HOẶC TÀI NĂNG CỦA CÁC TÂN BINH VÀ NGƯỜI DẪN NHẬP TRONG DẪN TRUYỆN MỞ ĐẦU. Nhân vật chính và các tân binh khi mới tỉnh dậy KHÔNG HỂ BIẾT GÌ VỀ NHAU trừ khi mở lời hỏi hoặc được tự giới thiệu trong hội thoại về sau.

=== YÊU CẦU THÔNG SỐ VÀ NHIỆM VỤ ===
- Phân tích Nhân vật chính để trích xuất mentalState, bodyState, extractedStatuses, Thể lực fatigue (50-150) và 6 chỉ số (15-35).
- Tạo DUY NHẤT một NHIỆM VỤ CHÍNH (Main Mission) rõ ràng. Phần thưởng (reward) tuân thủ Canon v6.11: "1000 điểm thưởng + 1 Chi tiết phụ tuyến cấp D". Cấm các từ meta "Thẻ biến số", "Bia biến số".
- 3-4 gạch đầu dòng openingFacts phản ánh khoảnh khắc nhân vật chính cùng nhóm tân binh tỉnh dậy under sự giám sát của gã người lạ tay lăm lăm khẩu súng.
- LƯU Ý QUAN TRỌNG: TUYỆT ĐỐI KHÔNG ĐƯỢC chứa các từ meta "Hell Mode", "Chế độ địa ngục", "Normal Mode", "Game Master", "Người chơi", "Chế độ game" trong bất kỳ trường dữ liệu nào.

TRẢ VỀ DUY NHẤT MỘT JSON HỢP LỆ (không bọc markdown):
{
  "newbies": [
    {
      "appearance": "Mô tả diện mạo / trang phục bên ngoài đời thường (vd: Thanh niên đeo kính gọng đen run rẩy)",
      "name": "Tên thật ngầm",
      "age": 28,
      "occupation": "Nghề nghiệp ngầm",
      "background": "Mô tả ngắn bối cảnh ngầm",
      "talent": "Không có năng khiếu đặc biệt OR Mô tả tài năng/gen biến đổi ngầm",
      "status": "active",
      "isNameKnown": false,
      "isDetailsKnown": false
    }
  ],
  "squadPipelineLog": {
    "totalSummoned": 6,
    "guiderProfile": "Người đàn ông trung niên tay lăm lăm khẩu Desert Eagle",
    "cutOutReason": "1 tân binh hoảng loạn tháo chạy khỏi bán kính an toàn bị Chủ Thần xóa sổ",
    "activeCount": 5
  },
  "scenario": {
    "worldId": "id-phim",
    "worldName": "Tên phim",
    "location": "Địa điểm cụ thể",
    "time": "Ngày 1 - 17:30",
    "worldRole": "Vỏ bọc thân phận hợp thức hóa",
    "context": "Mô tả bối cảnh ban đầu và lý do Chủ Thần chọn thế giới này tương thích với tổ hợp năng lực của toàn đội (gồm cả guider)",
    "endScene": "Cảnh kết thúc của lượt dẫn",
    "guideId": "guide-01",
    "guideName": "Người đàn ông trung niên",
    "guideDesc": "Người đàn ông trung niên mang vết sẹo dài trên má, ánh mắt lạnh như băng, tay lăm lăm khẩu súng ngắn."
  },
  "openingFacts": [
    "Nhân vật chính cùng các tân binh khác tỉnh dậy trên sàn kim loại lạnh ngắt...",
    "Một người đàn ông trung niên lạ mặt lạnh lùng giám sát cả nhóm với khẩu súng trên tay...",
    "Thông báo cơ giới của Chủ Thần vang lên trong tâm trí toàn đội..."
  ],
  "mission": {
    "title": "Tên nhiệm vụ",
    "description": "Mô tả bối cảnh nhiệm vụ",
    "goal": "Mục tiêu cụ thể cần hoàn thành",
    "reward": "1000 điểm thưởng + 1 Chi tiết phụ tuyến cấp D"
  },
  "mentalState": {
    "label": "Tỉnh táo",
    "description": "Đầu óc thanh tỉnh, nhận thức bối cảnh và phản xạ thần kinh hoạt động bình thường."
  },
  "bodyState": {
    "label": "Khỏe mạnh",
    "description": "Cơ thể dẻo dai, các cơ quan và khớp xương bình thường, chưa có tổn thương."
  },
  "extractedSkills": [
    { "name": "Tên kỹ năng", "description": "Mô tả kỹ năng dựa trên tài năng" }
  ],
  "extractedStatuses": [
    { "label": "Vòng bảo hộ tân binh", "description": "Miễn nhiễm mọi sát thương vật lý trong 5 phút đầu nhập cảnh.", "severity": "positive" }
  ],
  "initialStats": {
    "intelligence": 25,
    "mentalForce": 25,
    "neuralReflex": 25,
    "muscleStrength": 25,
    "cellVitality": 25,
    "immunity": 25,
    "fatigue": 100
  }
}

THÔNG TIN NHÂN VẬT CHÍNH:
Tên: ${character.name}, Tuổi: ${character.age}, Nghề nghiệp: ${character.occupation}
Bối cảnh: ${character.background}
Tài năng: ${character.humanTalents || 'Người bình thường'}
Vật phẩm mang theo: ${character.basicItems || 'Điện thoại, ví tiền'}`;

    const jsonResponseText = await callAIProvider({
      providerId,
      modelId,
      apiKey: cleanKey,
      prompt: simulationPrompt,
      isJsonMode: true,
      temperature: 0.5,
    });

    if (!jsonResponseText) {
      return res.status(500).json({ kind: 'provider_error', publicMessage: 'AI provider không trả về dữ liệu khởi tạo. Vui lòng thử lại.' });
    }

    const cleaned = jsonResponseText.trim().replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```$/i, '');
    const genesisData = JSON.parse(cleaned);
    const scenario = genesisData.scenario;
    const mission = genesisData.mission;
    const extractedSkills = genesisData.extractedSkills || [];
    const extractedStatuses = genesisData.extractedStatuses || [];
    const mentalState = genesisData.mentalState || { label: 'Tỉnh táo', description: 'Đầu óc thanh tỉnh, nhận thức bối cảnh và phản xạ thần kinh hoạt động bình thường.' };
    const bodyState = genesisData.bodyState || { label: 'Khỏe mạnh', description: 'Cơ thể dẻo dai, các cơ quan và khớp xương bình thường, chưa có tổn thương.' };
    const iStats = genesisData.initialStats || {
      intelligence: 25,
      mentalForce: 25,
      neuralReflex: 25,
      muscleStrength: 25,
      cellVitality: 25,
      immunity: 25,
      fatigue: 100,
    };

    // Ensure guideName is a natural stranger description and not a generic title or proper name
    if (scenario) {
      const nameLower = (scenario.guideName || '').toLowerCase();
      if (!scenario.guideName || nameLower.includes('trương kiệt') || nameLower.includes('dẫn đường') || nameLower.includes('cựu binh bí ẩn') || nameLower === 'guide') {
        scenario.guideName = 'Người đàn ông trung niên';
      }
    }

    // Standardize time label using in-world entry time (e.g., Ngày 1 - 17:30)
    const initialTimeLabel = calculateGameTime(scenario.time || 'Ngày 1 - 17:30', 1);

    // PASS 2: NARRATIVE ENHANCEMENT (Prose Generation)
    const narrativePrompt = `Bạn là Đại Văn Hào / Tác giả tiểu thuyết vô hạn lưu đỉnh cao, tuân thủ Infinite Terror Narrative Enhancement v1.4.
Hãy viết chương mở đầu đầy lôi cuốn, căng thẳng và đậm chất điện ảnh về khoảnh khắc nhân vật tỉnh dậy trong Không Gian Chủ Thần cùng nhóm tân binh.

DỮ LIỆU BỐI CẢNH & KHỞI TẠO TỪ MÔ PHỎNG:
- Nhân vật chính: ${character.name}, ${character.age} tuổi, nghề nghiệp: ${character.occupation}.
- Nhóm Tân binh cùng tỉnh dậy (NHÂN VẬT CHÍNH CHỈ NHÌN THẤY DIỆN MẠO BÊN NGOÀI): ${(genesisData.newbies || []).map((n: any) => `${n.appearance || 'Một người lạ ngơ ngác'}`).join('; ') || 'các tân binh ngơ ngác khác'}.
- Vỏ bọc thân phận do Chủ Thần cấp phát trong thế giới này: ${scenario.worldRole || 'Nhân viên an ninh Umbrella'}.
- Thế giới phim: ${scenario.worldName} tại địa điểm: ${scenario.location}.
- Bối cảnh & Độ tương thích tổ hợp đội: ${scenario.context || 'Được Chủ Thần tuyển chọn phù hợp với tay nghề và bối cảnh tổng thể của cả nhóm'}.
- Thời gian in-world: ${initialTimeLabel}.
- Người dẫn nhập (mô tả diện mạo người lạ): ${scenario.guideName || 'Người đàn ông trung niên'} (${scenario.guideDesc || 'mang vết sẹo dài trên má, ánh mắt lạnh như băng'}).
- Vật phẩm nhân vật đang mang theo: ${character.basicItems || 'Điện thoại, ví tiền'}.
- Nhiệm vụ Chủ Thần: ${mission.title} - ${mission.goal} (Thưởng: ${mission.reward}).
- Các tình tiết cốt lõi: ${(genesisData.openingFacts || []).join('; ')}.
- Văn phong mong muốn: ${writingStyle || 'creative_free'}.

QUY TẮC BẮT BUỘC:
1. Viết văn xuôi tiểu thuyết tiếng Việt sắc sảo, dồn dập, miêu tả cảm giác thể xác khi tỉnh dậy và không khí bàng hoàng của nhân vật chính CÙNG NHÓM TÂN BINH xung quanh.
2. NÓI RÕ SỰ CÓ MẶT CỦA NHÓM TÂN BINH QUA DIỆN MẠO BÊN NGOÀI: Thể hiện rõ các tân binh khác (như người phụ nữ mặc váy công sở, cậu thanh niên đeo kính, gã xăm trổ...) cũng đang ngơ ngác tỉnh dậy trên sàn nhà bên cạnh nhân vật chính.
3. QUY TẮC BẢO MẬT DANH TÍNH VÀ THÔNG TIN TẤT CẢ NGƯỜI LẠ (TÂN BINH & NGƯỜI DẪN NHẬP): 
   - TUYỆT ĐỐI KHÔNG TIẾT LỘ HOẶC NÊU TÊN THẬT, NGHỀ NGHIỆP, BỐI CẢNH HAY TÀI NĂNG CỦA BẤT KỲ TÂN BINH NÀO HOẶC NGƯỜI DẪN NHẬP KHI MỚI TỈNH DẬY.
   - BẮT BUỘC DÙNG DANH XƯNG DIỆN MẠO ĐỜI THƯỜNG / TRANG PHỤC BÊN NGOÀI (ví dụ: "cậu thanh niên đeo kính", "người phụ nữ mặc váy công sở", "người đàn ông trung niên tay lăm lăm khẩu súng").
   - Nhân vật chính CHƯA HỂ BIẾT TÊN THẬT, NGHỀ NGHIỆP, BỐI CẢNH hay TÀI NĂNG của bất kỳ ai cho đến khi cất lời hỏi hoặc họ tự giới thiệu trong diễn biến sau.
4. THÂN PHẬN HỢP THỨC HÓA: Thể hiện việc cả nhóm mang theo vỏ bọc thân phận hợp lệ trong thế giới phim (${scenario.worldRole || 'Nhân viên an ninh'}) để NPC bản địa nhìn nhận là người thuộc bối cảnh.
5. THÔNG BÁO CHỦ THẦN: Có một thông báo máy móc, lạnh lùng, cơ giới đặt trong dấu ngoặc vuông [...].
6. TUYỆT ĐỐI KHÔNG ĐƯỢC dùng các từ meta kỹ thuật: "Hell Mode", "Chế độ địa ngục", "Normal Mode", "Game Master", "Người chơi", "Chế độ game", "Hệ thống UI". Không phá vỡ bức tường thứ 4.
7. Kết thúc bằng một khoảnh khắc nghẹt thở, căng thẳng mở ra tình huống nguy hiểm đầu tiên.
8. Chỉ trả về trực tiếp đoạn văn xuôi tiểu thuyết (không bọc JSON, không lời dẫn ngoài).`;

    let initialNarrative = await callAIProvider({
      providerId,
      modelId,
      apiKey: cleanKey,
      prompt: narrativePrompt,
      isJsonMode: false,
      temperature: 0.85,
    });

    if (!initialNarrative) {
      initialNarrative = `Màng nhĩ đau nhức như bị kim chích. ${character.name} từ từ mở mắt, cảm nhận được hơi lạnh buốt giá từ sàn kim loại truyền thẳng qua lớp áo đồng phục an ninh vừa được cấp. Xung quanh là những tân binh khác cũng đang ngơ ngác tỉnh dậy trong trạng thái bàng hoàng.\n\nTrước mặt họ, một người đàn ông trung niên lạ mặt với vết sẹo dài lăm lăm khẩu súng ngắn trên tay, hoàn toàn giấu kín danh tính.\n\n[Nhiệm vụ chính: ${mission.goal || 'Sinh tồn trong thế giới nguy hiểm'}. Thưởng: ${mission.reward || '1000 điểm thưởng + 1 Chi tiết phụ tuyến cấp D'}.]\n\n"Tỉnh rồi à? Tố chất của đám người mới lần này tệ thật đấy..." Người đàn ông trung niên gằn giọng, ánh mắt liếc về phía cánh cửa sắt đang rung chuyển dữ dội phía xa.`;
    }

    const parsedItems = character.basicItems
      ? character.basicItems.split(',').map((item: string) => {
          const trimmed = item.trim();
          if (trimmed.length === 0) return '';
          return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
        }).filter((item: string) => item.length > 0)
      : [];

    const campaign = {
      id: campaignId,
      name: character.name,
      status: 'active',
      isHellMode: !!isHellMode,
      eventSeq: 1,
      scenario: {
        ...scenario,
        newbies: genesisData.newbies || [],
      },
      sidebar: {
        eventSeq: 1,
        sceneContext: {
          timeLabel: initialTimeLabel,
          locationLabel: scenario.location,
          locationDetail: scenario.worldName,
          updatedEventSeq: 1,
        },
        character: {
          name: character.name,
          publicIdentity: scenario.worldRole || character.occupation || 'Người mới nhập cảnh',
          fatigue: { current: iStats.fatigue || 100, max: iStats.fatigue || 100 },
        },
        attributes: {
          intelligence: { mode: 'numeric', base: iStats.intelligence, current: iStats.intelligence, modifiers: [{ source: 'Trạng thái ban đầu', direction: 'neutral', description: 'Tỉnh táo' }] },
          mentalForce: { mode: 'numeric', base: iStats.mentalForce, current: iStats.mentalForce, modifiers: [{ source: 'Căng thẳng nhập cảnh', direction: 'neutral', description: 'Tập trung sinh tồn' }] },
          neuralReflex: { mode: 'numeric', base: iStats.neuralReflex, current: iStats.neuralReflex, modifiers: [{ source: 'Thể trạng người thường', direction: 'neutral', description: 'Bình thường' }] },
          muscleStrength: { mode: 'numeric', base: iStats.muscleStrength, current: iStats.muscleStrength, modifiers: [{ source: 'Thể lực ban đầu', direction: 'neutral', description: 'Bình thường' }] },
          cellVitality: { mode: 'numeric', base: iStats.cellVitality, current: iStats.cellVitality, modifiers: [{ source: 'Chưa có thương tích', direction: 'neutral', description: 'Khỏe mạnh' }] },
          immunity: { mode: 'numeric', base: iStats.immunity, current: iStats.immunity, modifiers: [{ source: 'Kháng sinh tự nhiên', direction: 'neutral', description: 'Bình thường' }] },
        },
        assets: {
          rewardPoints: 0,
          sidePlotDetails: { F: 0, D: 0, C: 0, B: 0, A: 0, S: 0, SS: 0, SSS: 0 },
          lastUpdatedEventSeq: 1,
        },
        statusSummary: {
          mentalState: { label: 'Tỉnh táo', description: 'Đầu óc thanh tỉnh, nhận thức bối cảnh xung quanh rõ ràng.' },
          bodyState: { label: 'Khỏe mạnh', description: 'Cơ thể dẻo dai, chưa có tổn thương mô hoặc thương tích.' },
          consciousness: { label: 'Tỉnh táo', severity: 'neutral' },
          activeIssueCount: 0,
          lastRefreshedEventSeq: 1,
        },
        inventorySummary: {
          carriedCount: parsedItems.length,
          lastUpdatedEventSeq: 1,
        },
        skillsSummary: {
          knownCount: extractedSkills.length,
          lastRefreshedEventSeq: 1,
        },
        codexSummary: {
          entryCount: (genesisData.codexEntries || []).length + parsedItems.length + extractedSkills.length,
        },
      },
      narratives: [
        {
          eventSeq: 1,
          playerAction: 'Khởi đầu chiến dịch: Tỉnh dậy trong thế giới mới.',
          narrative: initialNarrative,
          createdAt: now,
          openSceneRef: 'scene-1',
        },
      ],
      missions: [
        {
          id: 'mission-main-1',
          title: mission.title || 'Nhiệm vụ chính',
          goal: mission.goal || 'Sinh tồn trong thế giới nguy hiểm',
          reward: mission.reward || '1000 điểm thưởng + 1 Chi tiết phụ tuyến cấp D',
          status: 'active',
        },
      ],
      codexEntries: [
        ...parsedItems.map((item: string, idx: number) => ({
          id: `item-initial-${idx}`,
          name: item,
          kind: 'item',
          description: 'Vật dụng mang theo từ thế giới thực',
          tags: ['initial', 'inventory'],
        })),
        ...extractedSkills.map((sk: any, idx: number) => ({
          id: `skill-initial-${idx}`,
          name: sk.name,
          kind: 'skill',
          description: sk.description,
          tags: ['initial', 'skill'],
        })),
        ...(genesisData.codexEntries || []),
      ],
    };

    return res.status(200).json({
      kind: 'success',
      campaign,
    });
  } catch (err: any) {
    return res.status(500).json({
      kind: 'technical_failure',
      publicMessage: `Lỗi khởi tạo chiến dịch: ${err?.message || 'Lỗi máy chủ'}`,
    });
  }
});

app.post('/api/submit-turn', async (req, res) => {
  try {
    const startTurnExecution = Date.now();
    const { campaign, actionText, providerId, modelId, apiKey, assembledContext } = req.body;

    if (!campaign || !actionText || typeof actionText !== 'string') {
      return res.status(400).json({
        kind: 'technical_failure',
        publicMessage: 'Dữ liệu hành động hoặc campaign không hợp lệ.',
      });
    }

    const trimmedAction = actionText.trim();
    const actionLower = trimmedAction.toLowerCase();

    // PREFLIGHT VALIDATOR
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

    const resolvedApiKey = apiKey?.trim();

    if (!resolvedApiKey) {
      return res.status(400).json({
        kind: 'invalid',
        code: 'MISSING_API_KEY',
        reason: 'Thiếu API key của provider.',
        correction: 'Vui lòng cấu hình API key trong Cài đặt chung trước khi gửi lượt hành động.',
      });
    }

    const nextEventSeq = (campaign.eventSeq || 1) + 1;
    const now = new Date().toISOString();
    const cleanKey = resolvedApiKey;
    const historyContext = (campaign.narratives || [])
      .slice(-3)
      .map((n: any) => `[Sự kiện #${n.eventSeq}]\nHành động: ${n.playerAction}\nDiễn biến: ${n.narrative}`)
      .join('\n\n');

    // Extract current inventory, skills, statuses and missions to inject into prompt context
    const inventoryItems = (campaign.codexEntries || []).filter((e: any) => e.kind === 'item');
    const inventoryListStr = inventoryItems.length > 0
      ? inventoryItems.map((item: any) => `- ${item.name}: ${item.description || 'Vật dụng mang theo người'}`).join('\n')
      : '(Túi đồ rỗng)';

    const skills = (campaign.codexEntries || []).filter((e: any) => e.kind === 'skill');
    const skillsListStr = skills.length > 0
      ? skills.map((s: any) => `- ${s.name}: ${s.description || 'Kỹ năng / Năng khiếu'}`).join('\n')
      : '(Chưa có kỹ năng đặc biệt)';

    const activeStatuses = (campaign.codexEntries || []).filter((e: any) => e.kind === 'status');
    const statusesListStr = activeStatuses.length > 0
      ? activeStatuses.map((st: any) => `- ${st.name} [Mức độ: ${st.severity || 'neutral'}]: ${st.description}`).join('\n')
      : '(Thể trạng bình thường, không có hiệu ứng bất thường)';

    const currentMissions = campaign.missions || [];
    const missionsListStr = currentMissions.length > 0
      ? currentMissions.map((m: any) => `[ID: "${m.id}"] - ${m.title} (Trạng thái: ${m.status}): ${m.goal} (Thưởng: ${m.reward})`).join('\n')
      : '(Chưa có nhiệm vụ)';

    const prevSidebar = campaign.sidebar || {};
    const prevFatigue = prevSidebar.character?.fatigue || { current: 100, max: 100 };
    const currentSceneTime = prevSidebar.sceneContext?.timeLabel || 'Ngày 1 - 00:05';
    const nextFormattedTime = calculateGameTime(currentSceneTime, nextEventSeq);

    let narrativeText = '';
    let lordGodAnnouncement: string | null = null;
    let codexDelta: any = { add: [] };
    let missionDelta: any = { update: [], add: [] };
    let sidebarDelta: any = {};

    let geminiCallCount = 0;
    let timeToFirstTokenMs = 0;

    // Check if client supplied compact AssembledContext
    if (assembledContext?.fullAssembledText) {
      try {
        console.log(`[Single-phase Story Generation] Fetching locally-resolved Story Packet...`);
        
        let resolvedStoryPacket = assembledContext.resolvedStoryPacket;
        if (!resolvedStoryPacket) {
          console.warn('[Single-phase Story Generation] Client did not supply resolvedStoryPacket, building fallback locally');
          resolvedStoryPacket = {
            sceneIntent: 'Continue narrative securely',
            playerAction: assembledContext.currentPlayerAction,
            knownFacts: ['Diễn biến bình thường'],
            hardConstraints: [],
            allowedDevelopments: [],
            forbiddenDevelopments: [],
            characterVoices: [],
            sceneBeats: ['Tiếp tục cảnh'],
            sensoryAnchors: ['mùi không khí'],
            emotionalArc: ['bình tĩnh'],
            pacing: 'tense',
            endingHook: 'Hãy đưa ra hành động tiếp theo',
            statePatchDraft: {
              fatigueChange: 0,
              rewardPointsChange: 0,
              mentalState: { label: 'Tỉnh táo', description: 'Đầu óc bình tĩnh, nhận thức bối cảnh xung quanh.' },
              bodyState: { label: 'Khỏe mạnh', description: 'Cơ thể chưa gặp chấn thương.' }
            }
          };
        }

        console.log(`[Single-phase Story Generation] Making EXACTLY ONE Writer Call (Model: ${modelId})...`);

        const writerSystemInstruction = `You are the literary narrator of an interactive dark-fantasy / cinematic survival novel.

Write polished Vietnamese prose with:
- precise, concrete imagery
- natural dialogue with subtext
- controlled pacing
- varied sentence rhythm
- consequences that feel physical and immediate
- minimal exposition
- no empty melodrama
- no repetitive wording or generic filler
- no summaries of prior events unless essential to the current scene

STRICT NARRATIVE RULES:
1. STRICTLY FORBID all game-like and system terminology from the "narrative" story box. Never use terms like: "game", "trò chơi", "chỉ số", "thuộc tính", "status", "skill", "kỹ năng", "thống kê", "hệ thống", "trạng thái nhân vật", "người chơi", "chế độ", "UI", "vật phẩm", "trang bị", "level", "kinh nghiệm (when meaning EXP)".
2. Treat and convert things like health, status, fatigue, and skills purely as realistic, sensory-driven story content (e.g., describe high fatigue or negative bodyState as leaden limbs, cold sweat, muscle tremors, or short gasping breaths; describe active skills or traits as natural physical reflexes, past military training, muscle memory, or immediate tactical decisions, rather than activating or possessing a "kỹ năng").
3. Preserve hard canon and resolved facts without using mechanics.
4. Keep the prose elegant, serious, and deeply immersive.
5. Do not ask the player a direct question. End at a moment where they can naturally act.

OUTPUT CONTRACT:
You MUST output a single valid JSON object containing exactly these fields:
{
  "narrative": "Vivid Vietnamese story prose matching the ResolvedStoryPacket and following all instructions above.",
  "statePatch": {
    "fatigueChange": 0, // số nguyên từ -15 đến +15, lấy chính xác từ ResolvedStoryPacket statePatchDraft
    "rewardPointsChange": 0, // lấy chính xác từ ResolvedStoryPacket statePatchDraft
    "mentalState": { "label": "...", "description": "..." }, // lấy từ ResolvedStoryPacket statePatchDraft
    "bodyState": { "label": "...", "description": "..." }, // lấy từ ResolvedStoryPacket statePatchDraft
    "newStatuses": [], // lấy từ ResolvedStoryPacket statePatchDraft
    "removedStatusNames": [], // lấy từ ResolvedStoryPacket statePatchDraft
    "removedItems": [], // lấy từ ResolvedStoryPacket statePatchDraft
    "missionUpdates": [], // lấy từ ResolvedStoryPacket statePatchDraft
    "newMissions": [], // lấy từ ResolvedStoryPacket statePatchDraft
    "discoveredCodex": [] // lấy từ ResolvedStoryPacket statePatchDraft
  },
  "lordGodAnnouncement": "Mechanical notification string or null"
}`;

        const writerPrompt = `=== [RESOLVED STORY PACKET] ===
${JSON.stringify(resolvedStoryPacket, null, 2)}

=== [STYLE PROFILE & PREFERENCES] ===
Style: ${campaign.isHellMode ? 'canon_strict' : 'creative_free'}`;

        const startGeminiCall = Date.now();
        const writerResponseText = await callAIProvider({
          providerId,
          modelId,
          apiKey: cleanKey,
          systemInstruction: writerSystemInstruction,
          prompt: writerPrompt,
          isJsonMode: true,
          temperature: 0.85,
          maxOutputTokens: assembledContext.tokenReport?.maxOutputTokens || 1500,
        });
        const geminiCallDuration = Date.now() - startGeminiCall;
        
        geminiCallCount = 1;
        timeToFirstTokenMs = Math.round(geminiCallDuration * 0.35); // Estimated stream TTFT

        if (writerResponseText) {
          const cleanedWriter = writerResponseText.trim().replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```$/i, '');
          const turnResult = JSON.parse(cleanedWriter);

          if (turnResult.narrative) {
            narrativeText = localPostGenerationValidate(turnResult.narrative, resolvedStoryPacket);
          }
          lordGodAnnouncement = turnResult.lordGodAnnouncement || null;

          const patch = turnResult.statePatch || resolvedStoryPacket.statePatchDraft || {};
          sidebarDelta = {
            fatigueChange: patch.fatigueChange ?? resolvedStoryPacket.statePatchDraft?.fatigueChange ?? 0,
            rewardPointsChange: patch.rewardPointsChange ?? resolvedStoryPacket.statePatchDraft?.rewardPointsChange ?? 0,
            mentalState: patch.mentalState || resolvedStoryPacket.statePatchDraft?.mentalState,
            bodyState: patch.bodyState || resolvedStoryPacket.statePatchDraft?.bodyState,
            newStatuses: patch.newStatuses || resolvedStoryPacket.statePatchDraft?.newStatuses || [],
            removedStatusNames: patch.removedStatusNames || resolvedStoryPacket.statePatchDraft?.removedStatusNames || [],
            removedItems: patch.removedItems || resolvedStoryPacket.statePatchDraft?.removedItems || [],
          };
          missionDelta = {
            update: patch.missionUpdates || resolvedStoryPacket.statePatchDraft?.missionUpdates || [],
            add: (patch.newMissions || resolvedStoryPacket.statePatchDraft?.newMissions || []).map((m: any) => ({
              title: m.title,
              goal: m.goal,
              reward: m.reward,
              status: 'active',
            })),
          };
          codexDelta = {
            add: (patch.discoveredCodex || resolvedStoryPacket.statePatchDraft?.discoveredCodex || []).map((c: any) => ({
              name: c.name,
              description: c.description,
              kind: c.kind || 'lore',
            })),
          };
        }
      } catch (err: any) {
        console.warn('ContextEngine single-phase narrative flow failed, falling back to standard pass:', err?.message);
      }
    }

    // Fallback: If narrativeText is still empty, execute classic simulation
    if (!narrativeText) {
      // PASS 1: SIMULATION & LEDGER DELTA GENERATION (JSON Mode)
      const simulationSystemPrompt = `Bạn là Game Master Tối Cao của hệ thống Infinite Terror (Vô Hạn Khủng Bố), tuân thủ CANON HỢP NHẤT v6.11 và TURN VALIDATION CONTRACT v1.3.
Hãy phân tích hành động của người chơi và xác định hậu quả mô phỏng vật lý, thay đổi trạng thái, túi đồ và nhiệm vụ.

QUY TẮC TÚI ĐỒ VÀ VẬT PHẨM:
- Người chơi ĐANG THỰC SỰ MANG THEO các vật phẩm trong danh sách Túi đồ (như Dao đa năng Thụy Sĩ, Bật lửa điện, Điện thoại, Ví tiền...).
- Khi người chơi sử dụng hoặc kiểm tra các vật phẩm này, bạn BẮT BUỘC PHẢI THỪA NHẬN và mô phỏng tương tác thành công/thực tế với chúng. TUYỆT ĐỐI KHÔNG ĐƯỢC phủ nhận hay nói rằng người chơi không có vật phẩm.
- Nếu người chơi nhặt được đồ mới: thêm vào codexDelta.add với kind: "item".
- Nếu người chơi làm mất/tiêu hao đồ: ghi tên vào sidebarDelta.removedItems.

QUY TẮC TIÊU HAO THỂ LỰC (FATIGUE CHANGE):
- Nói chuyện, quan sát, đi bộ chậm, suy nghĩ, kiểm tra đồ đạc: fatigueChange = 0.
- Hoạt động nhẹ (lục lọi phòng, đi nhanh, leo thang): fatigueChange = -1 đến -2.
- Hoạt động vừa phải (chạy nhanh thoát hiểm ngắn, đẩy vật cản): fatigueChange = -3 đến -5.
- Gắng sức dữ dội / đánh cận chiến: fatigueChange = -6 đến -10.
- Nghỉ ngơi, hồi sức, uống nước/thuốc: fatigueChange = +2 đến +8.
- TUYỆT ĐỐI KHÔNG TRỪ THỂ LỰC quá mức trên các lượt đối thoại hoặc hành động nhẹ.

QUY TẮC TRẠNG THÁI & TINH THẦN (STATUSES, MENTAL & BODY):
- sidebarDelta.mentalState: Trạng thái tinh thần & ý thức (Tùy chọn cập nhật khi có biến chuyển, vd: "Tỉnh táo", "Choáng váng", "Bình tĩnh", "Căng thẳng", "Hoảng loạn", "Tập trung cao độ").
- sidebarDelta.bodyState: Trạng thái thể chất & cảm giác cơ thể (Tùy chọn cập nhật khi có biến chuyển, vd: "Khỏe mạnh", "Đau nhức", "Mệt mỏi", "Chảy máu", "Trầy xước nhẹ", "Bầm tím", "Kiệt sức").
- sidebarDelta.newStatuses: CHỈ chứa các hiệu ứng buff/debuff/đặc biệt mới (vd: trúng độc, gãy xương, nhiễm virus, vòng bảo hộ hết hạn).
- sidebarDelta.removedStatusNames: tên các hiệu ứng hết hạn hoặc được chữa lành.

QUY TẮC NHIỆM VỤ (MISSION DELTA):
- Cập nhật tiến độ nhiệm vụ cũ: missionDelta.update = [{ "id": "id-nhiem-vu", "status": "active"|"completed"|"failed" }].
- TUYỆT ĐỐI KHÔNG TẠO LẠI NHIỆM VỤ CHÍNH.
- Chỉ thêm nhiệm vụ phụ tuyến (Side Quest) khi thực sự kích hoạt một nhánh rẽ đặc biệt. Nếu có nhiệm vụ mới:
  Phần thưởng (reward) BẮT BUỘC chỉ gồm Điểm thưởng và Chi tiết phụ tuyến cấp F -> D -> C -> B -> A (vd: "500 điểm thưởng + 1 Chi tiết phụ tuyến cấp F"). TUYỆT ĐỐI CẤM từ "thẻ biến số", "bia biến số". Nếu không có nhiệm vụ mới, missionDelta.add BẮT BUỘC LÀ [].

TRẢ VỀ DUY NHẤT MỘT JSON HỢP LỆ (không bọc markdown, không lời dẫn):
{
  "eventSummary": "Tóm tắt sự kiện vật lý và phản ứng của môi trường...",
  "actionConsequences": "Hậu quả trực tiếp đối với nhân vật, NPC và bối cảnh...",
  "lordGodAnnouncement": null,
  "codexDelta": {
    "add": []
  },
  "missionDelta": {
    "update": [],
    "add": []
  },
  "sidebarDelta": {
    "fatigueChange": 0,
    "rewardPointsChange": 0,
    "mentalState": { "label": "Tỉnh táo", "description": "Đầu óc thanh tỉnh, tập trung cao." },
    "bodyState": { "label": "Khỏe mạnh", "description": "Chưa có chấn thương." },
    "newStatuses": [],
    "removedStatusNames": [],
    "removedItems": []
  }
}`;

      const simulationUserPrompt = `DỮ LIỆU HIỆN TẠI:
Nhân vật: ${campaign.sidebar?.character?.name || campaign.name}
Địa điểm: ${campaign.sidebar?.sceneContext?.locationLabel} (${campaign.sidebar?.sceneContext?.locationDetail})
Thời gian hiện tại: ${currentSceneTime}
Thể lực hiện tại: ${prevFatigue.current}/${prevFatigue.max}

TÚI ĐỒ VÀ VẬT PHẨM MANG THEO:
${inventoryListStr}

KỸ NĂNG HIỆN CÓ:
${skillsListStr}

TRẠNG THÁI HIỆN TẠI:
${statusesListStr}

NHIỆM VỤ HIỆN TẠI:
${missionsListStr}

LỊCH SỬ GẦN ĐÂY:
${historyContext}

HÀNH ĐỘNG CỦA NGƯỜI CHƠI:
"${trimmedAction}"`;

      const jsonResponseText = await callAIProvider({
        providerId,
        modelId,
        apiKey: cleanKey,
        prompt: `${simulationSystemPrompt}\n\n${simulationUserPrompt}`,
        isJsonMode: true,
        temperature: 0.4,
      });

      if (!jsonResponseText) {
        return res.status(500).json({ kind: 'provider_error', publicMessage: 'AI provider không trả về dữ liệu mô phỏng. Vui lòng thử lại.' });
      }

      const cleaned = jsonResponseText.trim().replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```$/i, '');
      const turnResult = JSON.parse(cleaned);
      const eventSummary = turnResult.eventSummary || '';
      const actionConsequences = turnResult.actionConsequences || '';
      lordGodAnnouncement = turnResult.lordGodAnnouncement || null;
      codexDelta = turnResult.codexDelta || { add: [] };
      missionDelta = turnResult.missionDelta || { update: [], add: [] };
      sidebarDelta = turnResult.sidebarDelta || {};

      // PASS 2: NARRATIVE ENHANCEMENT (Prose Generation)
      const narrativePrompt = `Bạn là Đại Văn Hào / Tác giả tiểu thuyết vô hạn lưu kinh dị đỉnh cao, tuân thủ Infinite Terror Narrative Enhancement Contract v1.4.
Hãy viết chương truyện tiếp theo miêu tả diễn biến hành động vừa xảy ra một cách sống động, dồn dập, căng thẳng và đậm chất điện ảnh.

BỐI CẢNH & HÀNH ĐỘNG:
- Nhân vật: ${campaign.sidebar?.character?.name || campaign.name} tại ${campaign.sidebar?.sceneContext?.locationLabel}.
- Thời gian: ${nextFormattedTime}.
- Đang mang theo các vật phẩm: ${inventoryListStr}.
- Trạng thái hiện tại: ${statusesListStr}.
- Hành động người chơi vừa thực hiện: "${trimmedAction}".
- Tóm tắt kết quả mô phỏng sự kiện: ${eventSummary}.
- Hậu quả cụ thể: ${actionConsequences}.
${lordGodAnnouncement ? `- Thông báo Chủ Thần cơ giới kèm theo: ${lordGodAnnouncement}` : ''}

QUY TẮC BẮT BUỘC:
1. Viết văn xuôi tiểu thuyết tiếng Việt chất lượng cao, ngôi thứ ba, trau chuốt từng giác quan (âm thanh, mùi vị, cơn đau, nhịp tim).
2. TÔN TRỌNG TÚI ĐỒ: Nếu người chơi sử dụng Dao đa năng, Bật lửa điện, Điện thoại..., hãy miêu tả động tác thực hiện thành công một cách chân thực.
3. TUYỆT ĐỐI KHÔNG DÙNG CÁC TỪ META: "Hell Mode", "Chế độ địa ngục", "Normal Mode", "Game Master", "Người chơi", "Chế độ game", "Hệ thống UI". Không phá vỡ bức tường thứ 4.
4. KẾT THÚC CẢNH MỞ: Luôn dừng lại ở một tình huống nguy hiểm nghẹt thở, buộc nhân vật phải lập tức đưa ra quyết định hành động tiếp theo.
5. Chỉ trả về trực tiếp đoạn văn xuôi tiểu thuyết (không bọc JSON, không lời dẫn ngoài).`;

      narrativeText = await callAIProvider({
        providerId,
        modelId,
        apiKey: cleanKey,
        prompt: narrativePrompt,
        isJsonMode: false,
        temperature: 0.85,
      });

      if (!narrativeText) {
        narrativeText = `${trimmedAction}.\n\nKhông khí xung quanh đặc quánh mùi lưu huỳnh và rỉ sét. Những âm thanh cào cấu rợn người từ bên ngoài vách sắt ngày một dồn dập hơn...`;
      }
    }

    const newCodexEntries = (codexDelta.add || []).map((entry: any, i: number) => ({
      id: `codex-${nextEventSeq}-${i}`,
      name: entry.name,
      shortName: entry.shortName,
      title: entry.title,
      description: entry.description,
      kind: entry.kind || 'lore',
      tags: ['extracted-agentic'],
      sourceEventSeq: nextEventSeq
    }));

    const nextNarrative = {
      eventSeq: nextEventSeq,
      playerAction: trimmedAction,
      narrative: narrativeText,
      createdAt: now,
      openSceneRef: `scene-${nextEventSeq}`,
    };

    // Calculate fatigue safely
    let fatigueDelta = Number(sidebarDelta.fatigueChange);
    if (isNaN(fatigueDelta)) fatigueDelta = 0;
    // Bound fatigue consumption on non-fatal single turns
    if (fatigueDelta < -15) fatigueDelta = -15;
    if (fatigueDelta > 15) fatigueDelta = 15;

    const nextFatigueCurrent = Math.min(prevFatigue.max, Math.max(0, prevFatigue.current + fatigueDelta));
    
    let nextStatus = campaign.status || 'active';
    if (nextFatigueCurrent <= 0) {
      nextStatus = 'dead';
    }

    // Process Status Updates & Removals
    const removedStatusNames = [
      ...(sidebarDelta.removedStatusNames || []),
      ...(sidebarDelta.removedStatusLabels || [])
    ].map((s: string) => String(s).toLowerCase().trim());

    const removedItemNames = (sidebarDelta.removedItems || []).map((s: string) => String(s).toLowerCase().trim());

    // 1. Filter out removed statuses and items from existing codexEntries
    let updatedCodexEntries = (campaign.codexEntries || []).filter((entry: any) => {
      if (entry.kind === 'status') {
        const entryNameLower = (entry.name || '').toLowerCase().trim();
        return !removedStatusNames.some((r: string) => r && (entryNameLower === r || entryNameLower.includes(r)));
      }
      if (entry.kind === 'item') {
        const entryNameLower = (entry.name || '').toLowerCase().trim();
        return !removedItemNames.some((r: string) => r && (entryNameLower === r || entryNameLower.includes(r)));
      }
      return true;
    });

    // 2. Add newly discovered statuses from sidebarDelta
    const newStatuses = (sidebarDelta.newStatuses || []).map((status: any, idx: number) => ({
      id: `status-${nextEventSeq}-${idx}`,
      name: status.name || status.label || 'Trạng thái',
      description: status.description || `Trạng thái: ${status.name || status.label}`,
      kind: 'status',
      severity: status.severity || 'neutral',
      tags: ['active-status', status.severity === 'negative' ? 'debuff' : 'buff'],
      sourceEventSeq: nextEventSeq
    }));

    updatedCodexEntries = [...updatedCodexEntries, ...newStatuses, ...newCodexEntries];

    // Process Missions with Deduplication
    const updatedMissions = [...(campaign.missions || [])].map((m: any) => {
      const update = (missionDelta.update || []).find((u: any) => u.id === m.id);
      if (update) {
        return {
          ...m,
          status: update.status || m.status,
          rewardClaimed: update.rewardClaimed !== undefined ? update.rewardClaimed : m.rewardClaimed
        };
      }
      return m;
    });

    const existingMissionTitles = new Set(updatedMissions.map((m: any) => (m.title || '').trim().toLowerCase()));

    (missionDelta.add || []).forEach((newM: any, idx: number) => {
      if (!newM || !newM.title) return;
      const titleLower = newM.title.trim().toLowerCase();

      // Check if title or goal is virtually identical to an active mission
      const alreadyExists = updatedMissions.some((em: any) => {
        const emTitle = (em.title || '').trim().toLowerCase();
        const emGoal = (em.goal || '').trim().toLowerCase();
        const newGoal = (newM.goal || '').trim().toLowerCase();
        return emTitle === titleLower || (emGoal && newGoal && emGoal === newGoal);
      });

      if (!alreadyExists && !existingMissionTitles.has(titleLower)) {
        existingMissionTitles.add(titleLower);
        updatedMissions.push({
          id: newM.id || `mission-side-${nextEventSeq}-${idx + 1}`,
          title: newM.title,
          description: newM.description || 'Nhiệm vụ phụ tuyến từ Chủ Thần.',
          goal: newM.goal || 'Hoàn thành chỉ thị.',
          reward: newM.reward || 'Điểm thưởng',
          status: newM.status || 'active',
        });
      }
    });

    // Update Sidebar
    const finalActiveStatuses = updatedCodexEntries.filter((e: any) => e.kind === 'status');
    const finalInventoryItems = updatedCodexEntries.filter((e: any) => e.kind === 'item');
    const finalSkills = updatedCodexEntries.filter((e: any) => e.kind === 'skill');

    const nextSidebar = {
      ...prevSidebar,
      eventSeq: nextEventSeq,
      sceneContext: {
        ...prevSidebar.sceneContext,
        timeLabel: nextFormattedTime,
        updatedEventSeq: nextEventSeq,
      },
      character: {
        ...(prevSidebar.character || { name: campaign.name }),
        fatigue: { ...prevFatigue, current: nextFatigueCurrent },
      },
      assets: {
        ...(prevSidebar.assets || { rewardPoints: 0, sidePlotDetails: { F: 0, D: 0, C: 0, B: 0, A: 0, S: 0, SS: 0, SSS: 0 } }),
        rewardPoints: Math.max(0, (prevSidebar.assets?.rewardPoints || 0) + (Number(sidebarDelta.rewardPointsChange) || 0)),
        lastUpdatedEventSeq: nextEventSeq,
      },
      statusSummary: {
        ...prevSidebar.statusSummary,
        mentalState: sidebarDelta.mentalState || prevSidebar.statusSummary?.mentalState || { label: 'Tỉnh táo', description: 'Đầu óc thanh tỉnh, nhận thức bối cảnh xung quanh rõ ràng.' },
        bodyState: sidebarDelta.bodyState || prevSidebar.statusSummary?.bodyState || { label: 'Khỏe mạnh', description: 'Cơ thể dẻo dai, chưa có tổn thương mô hoặc thương tích.' },
        consciousness: { label: (sidebarDelta.mentalState?.label || prevSidebar.statusSummary?.mentalState?.label || 'Tỉnh táo'), severity: 'neutral' },
        activeIssueCount: finalActiveStatuses.filter((s: any) => s.severity === 'negative').length,
        lastRefreshedEventSeq: nextEventSeq,
      },
      inventorySummary: {
        carriedCount: finalInventoryItems.length,
        lastUpdatedEventSeq: nextEventSeq,
      },
      skillsSummary: {
        knownCount: finalSkills.length,
        lastRefreshedEventSeq: nextEventSeq,
      },
      codexSummary: {
        entryCount: updatedCodexEntries.length,
      }
    };

    const nextCampaign = {
      ...campaign,
      status: nextStatus,
      eventSeq: nextEventSeq,
      sidebar: nextSidebar,
      narratives: [...(campaign.narratives || []), nextNarrative],
      missions: updatedMissions,
      codexEntries: updatedCodexEntries,
    };

    const totalMs = Date.now() - startTurnExecution;
    const crypto = await import('crypto');
    const generationId = crypto.randomUUID();

    const diagnosticLog = {
      generationId,
      geminiCallCount,
      ragMs: assembledContext?.ragMs || 0,
      graphMs: assembledContext?.graphMs || 0,
      contextAssemblyMs: assembledContext?.contextAssemblyMs || 0,
      timeToFirstTokenMs,
      totalMs,
      agenticRagUsed: false
    };
    console.log('[DIAGNOSTIC LOG]:', JSON.stringify(diagnosticLog, null, 2));

    return res.status(200).json({
      kind: 'success',
      campaign: nextCampaign,
      tokenReport: assembledContext?.tokenReport,
      debugMetadata: assembledContext?.debugMetadata,
      diagnosticLog,
    });
  } catch (err: any) {
    return res.status(500).json({
      kind: 'technical_failure',
      publicMessage: `Lỗi thực thi lượt chơi: ${err?.message || 'Lỗi máy chủ'}`,
    });
  }
});

export async function startServer() {
  const PORT = 3000;
  
  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production' && !process.env.VERCEL) {
    const { createServer: createViteServer } = await import('vite');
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
