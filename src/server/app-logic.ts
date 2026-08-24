import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { getProviderCatalogResponse, getProviderModelsResponse, testProviderConnection } from './provider-settings-api.js';
import { loadInitializedDocsData } from './docs-loader.js';
import { GenesisController } from "./controllers/genesis.controller.js";
import { AIJsonParser } from "./utils/ai-json-parser.util.js";
import { CodexController } from "./controllers/codex.controller.js";
import { FuzzyMatcherUtil, CanonicalEntity } from './utils/fuzzy-matcher.util.js';
import { SidePlotConsolidatorUtil } from '../app/core/utils/side-plot-consolidator.util';
import { TimeFormatterUtil } from '../app/core/utils/time-formatter.util';
import { NarrativeSanitizerUtil } from '../app/core/utils/narrative-sanitizer.util';

const __filename = typeof import.meta?.url === 'string' ? fileURLToPath(import.meta.url) : '';
const __dirname = __filename ? path.dirname(__filename) : process.cwd();

function buildGoogleGenerateContentUrl(modelId: string | undefined, apiKey: string): string {
  const targetModel = modelId?.trim();
  if (!targetModel) throw new Error("Missing modelId in provider configuration");
  return `https://generativelanguage.googleapis.com/v1beta/models/${targetModel}:generateContent?key=${apiKey}`;
}


function formatStandardGameTime(totalMinutes: number): string {
  return TimeFormatterUtil.formatStandardGameTime(totalMinutes);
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

function consolidateSidePlotDetails(current: Record<string, number>, change?: Record<string, number>): Record<string, number> {
  return SidePlotConsolidatorUtil.consolidate(current, change);
}

function localPostGenerationValidate(narrative: string, packet: any): string {
  return NarrativeSanitizerUtil.sanitizeProse(narrative);
}

function getFallbackKey(providerId: string | undefined): string | undefined {
  const normProvider = providerId ? String(providerId).trim().toLowerCase() : 'google';
  if (normProvider === 'google' || normProvider === 'gemini') {
    return process.env.GEMINI_API_KEY?.trim();
  }
  if (normProvider === 'openrouter') {
    return process.env.OPENROUTER_API_KEY?.trim() || process.env.OPENAI_API_KEY?.trim();
  }
  if (normProvider === 'agnes-ai' || normProvider === 'agnes') {
    return process.env.AGNES_API_KEY?.trim();
  }
  return process.env.GEMINI_API_KEY?.trim();
}

function resolveApiKeyRobustly(apiKey: any, providerId: string | undefined): string | undefined {
  if (!apiKey) return getFallbackKey(providerId);
  const trimmed = String(apiKey).trim();
  if (!trimmed || trimmed === 'null' || trimmed === 'undefined' || trimmed === 'placeholder') {
    return getFallbackKey(providerId);
  }
  return trimmed;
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
        const targetModel = activeModelId || "";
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
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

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
    const resolvedApiKey = resolveApiKeyRobustly(apiKey, providerId);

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

    const parsedCharacter = AIJsonParser.parse(cleaned);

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
    const resolvedApiKey = resolveApiKeyRobustly(apiKey, providerId);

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
      const parsed = AIJsonParser.parse(cleaned);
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

    const resolvedApiKey = resolveApiKeyRobustly(apiKey, providerId);

    if (!resolvedApiKey) {
      return res.status(400).json({
        kind: 'invalid',
        code: 'MISSING_API_KEY',
        reason: 'Thiếu API key của provider.',
        correction: 'Vui lòng cấu hình API key trong Cài đặt chung trước khi khởi tạo chiến dịch.',
      });
    }

    const cleanKey = resolvedApiKey;

    // Defer to modular GenesisController
    const campaign = await GenesisController.initializeCampaign(character, cleanKey, modelId, isHellMode, writingStyle);

    return res.status(200).json({
      kind: "success",
      campaign,
    });

  } catch (err: any) {
    return res.status(500).json({
      kind: 'technical_failure',
      publicMessage: `Lỗi khởi tạo chiến dịch: ${err?.message || 'Lỗi máy chủ'}`,
    });
  }
});

app.post("/api/extract-codex", async (req, res) => {
  try {
    const { narrative, existingNames, existingEntities, apiKey, modelId, currentEventSeq } = req.body;
    const resolvedApiKey = resolveApiKeyRobustly(apiKey, 'google');
    if (!narrative || !resolvedApiKey) {
      return res.status(400).json({ kind: "error", message: "Missing narrative or apiKey" });
    }

    if (existingEntities && Array.isArray(existingEntities)) {
      const result = await CodexController.extractStructuredEntities(
        narrative,
        existingEntities,
        resolvedApiKey,
        modelId,
        currentEventSeq
      );
      return res.json({
        kind: "success",
        codexEntries: result.codexEntries,
        entities: result.entities,
        relationships: result.relationships,
        mergedCount: result.mergedCount,
        newCount: result.newCount,
        filteredCount: result.filteredCount,
      });
    }

    const entries = await CodexController.extractCodex(narrative, existingNames || [], resolvedApiKey, modelId, currentEventSeq);
    res.json({ kind: "success", codexEntries: entries });
  } catch (err: any) {
    console.error("Codex extraction failed:", err);
    res.status(500).json({ kind: "error", message: err.message });
  }
});

app.post("/api/extract-entities", async (req, res) => {
  try {
    const { narrative, existingEntities, apiKey, modelId, currentEventSeq } = req.body;
    const resolvedApiKey = resolveApiKeyRobustly(apiKey, 'google');
    if (!narrative || !resolvedApiKey) {
      return res.status(400).json({ kind: "error", message: "Missing narrative or apiKey" });
    }
    const result = await CodexController.extractStructuredEntities(
      narrative,
      existingEntities || [],
      resolvedApiKey,
      modelId || 'gemini-3.7-flash',
      currentEventSeq
    );
    res.json({
      kind: "success",
      codexEntries: result.codexEntries,
      entities: result.entities,
      relationships: result.relationships,
      mergedCount: result.mergedCount,
      newCount: result.newCount,
      filteredCount: result.filteredCount,
      rawEntities: result.rawEntities || [],
      auditItems: result.auditItems || [],
      extractionReport: result.extractionReport,
    });
  } catch (err: any) {
    console.error("Entity extraction failed:", err);
    res.status(500).json({ kind: "error", message: err.message });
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

    const resolvedApiKey = resolveApiKeyRobustly(apiKey, providerId);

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

        const writerSystemInstruction = `You are the literary narrator of an interactive dark-fantasy / cinematic survival novel, adhering strictly to Infinite Terror Narrative Enhancement Contract v1.4.

Write polished Vietnamese prose with:
- precise, concrete sensory imagery (sound, smell, temperature, physical strain, pulse)
- natural dialogue with subtext
- controlled pacing and varied sentence rhythm
- physical and immediate consequences
- minimal exposition, no empty melodrama or repetitive filler
- no summaries of prior events unless essential to the current scene

STRICT NARRATIVE & CANON RULES:
1. STRICTLY FORBID all game-like and system terminology from the "narrative" story box. Never use terms like: "game", "trò chơi", "chỉ số", "thuộc tính", "status", "skill", "kỹ năng", "thống kê", "hệ thống", "trạng thái nhân vật", "người chơi", "chế độ", "UI", "vật phẩm", "trang bị", "level", "kinh nghiệm (when meaning EXP)".
2. Treat and convert things like health, status, fatigue, and skills purely as realistic, sensory-driven story content (e.g., describe high fatigue or negative bodyState as leaden limbs, cold sweat, muscle tremors, or short gasping breaths; describe active skills or traits as natural physical reflexes, past military training, muscle memory, or immediate tactical decisions, rather than activating or possessing a "kỹ năng").
3. PRIVACY & ANONYMITY OF STRANGERS: The player character does NOT know the real name, occupation, background, or hidden talents of any newcomers or the guide upon waking up or meeting them. Always refer to them by natural demographic/physical appearance (e.g. "người đàn ông trung niên", "thanh niên đeo kính", "người phụ nữ mặc váy công sở"). Never reveal their name or backstory in narrative text until asked or revealed through dialogue.
4. FILM NATIVE KNOWLEDGE BOUNDARY: Native inhabitants/NPCs of the movie world ("film_native") have zero awareness of the Lord God (Chủ Thần), missions, system notifications, or the meta reality. Do not let native NPCs speak or act as if they know about the Lord God or the movie plot.
5. OPEN SCENE HANDOFF: Preserve hard canon and resolved facts without using mechanics. Keep the prose elegant, serious, and deeply immersive. STRICTLY FORBID ending the narrative response with any question mark ('?'), UI question, rhetorical question, or guided prompt (e.g. "Bạn muốn làm gì tiếp theo?", "Liệu bạn có...", "Bạn chọn xử trí thế nào?"). The narrative MUST ALWAYS end with a statement/description, NEVER a question.

OUTPUT CONTRACT:
You MUST output a single valid JSON object containing exactly these fields:
{
  "narrative": "Vivid Vietnamese story prose matching the ResolvedStoryPacket and following all instructions above.",
  "statePatch": {
    "fatigueChange": 0, // số nguyên từ -15 đến +15, lấy chính xác từ ResolvedStoryPacket statePatchDraft
    "rewardPointsChange": 0, // lấy chính xác từ ResolvedStoryPacket statePatchDraft
    "sidePlotChange": {}, // ví dụ { "D": 1 } nếu hoàn thành nhiệm vụ phụ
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
          const turnResult = AIJsonParser.parse(cleanedWriter);

          if (turnResult.narrative) {
            narrativeText = localPostGenerationValidate(turnResult.narrative, resolvedStoryPacket);
          }
          lordGodAnnouncement = turnResult.lordGodAnnouncement || null;

          const patch = turnResult.statePatch || resolvedStoryPacket.statePatchDraft || {};
          sidebarDelta = {
            fatigueChange: patch.fatigueChange ?? resolvedStoryPacket.statePatchDraft?.fatigueChange ?? 0,
            rewardPointsChange: patch.rewardPointsChange ?? resolvedStoryPacket.statePatchDraft?.rewardPointsChange ?? 0,
            sidePlotChange: patch.sidePlotChange || resolvedStoryPacket.statePatchDraft?.sidePlotChange,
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
- Nếu người chơi nhặt được, tìm thấy hoặc chế tạo ra đồ mới: thêm vào codexDelta.add hoặc discoveredCodex với kind: "item".
  + QUY TẮC MÔ TẢ VẬT PHẨM: "description" phải bao gồm 3 phần rõ ràng: Mô tả chi tiết vật phẩm (vật liệu, hình dáng, công năng), nguồn gốc của vật phẩm (đến từ đâu, làm thế nào để có nó), và hướng dẫn sử dụng (cách dùng, tác dụng khi kích hoạt/sử dụng).
- Nếu người chơi làm mất/tiêu hao đồ: ghi tên vào sidebarDelta.removedItems.

QUY TẮC KỸ NĂNG:
- Nếu người chơi học được kỹ năng mới, khai mở khóa gen (huyết kế giới hạn, genetic lock) hoặc được Chủ Thần cường hóa kỹ năng: thêm vào codexDelta.add hoặc discoveredCodex với kind: "skill" và mô tả đầy đủ.
  + QUY TẮC MÔ TẢ KỸ NĂNG: "name" phải là một tiêu đề sáng tạo, cao cấp, đậm chất RPG/Infinity (ví dụ: đặt tên "Xạ Thủ Thượng Thừa / Master Marksman" hoặc "Khứu Giác Đồng Cảm / Synesthetic Olfaction" thay vì để nguyên văn bản thô "sử dụng súng tốt" hay "ngửi mùi quy đổi màu sắc") được tổng hợp từ việc phân tích nội dung tài năng. "description" tuyệt đối KHÔNG ĐƯỢC giữ nguyên văn bản mô tả tài năng gốc hay từ ngữ thô sơ. Bạn phải biên soạn lại hoàn toàn thành một mô tả chi tiết, chất lượng cao, dồi dào thuật ngữ chiến thuật RPG bối cảnh Infinite Terror (mô tả cách hoạt động dã chiến, cơ chế, chỉ số giả định hoặc hiệu ứng chiến đấu cụ thể).
  + LƯU Ý PHÂN BIỆT: Kỹ năng là năng lực thuộc về bản thân nhân vật (như bắn súng, võ thuật, nhạy bén giác quan, khóa gen). Tuyệt đối KHÔNG ĐƯỢC nhầm lẫn với Buff/Debuff. Buff/Debuff là các trạng thái ngoại cảnh hoặc chấn thương tạm thời (trúng độc, chảy máu, màn sáng bảo vệ) và phải đưa vào newStatuses, bodyState hoặc mentalState chứ không phải kỹ năng.
- PHÂN TÍCH SỞ TRƯỜNG/TÀI NĂNG ĐỜI THƯỜNG: Hãy liên tục theo dõi hành động của người chơi. Nếu người chơi thể hiện hoặc vận dụng một sở trường/tài năng đời thường (humanTalents) của họ chưa có sẵn trong danh sách Kỹ năng, hãy tạo mới kỹ năng đó với kind: "skill", phân tích sâu tài năng thô để tổng hợp một tiêu đề sáng tạo/RPG chất lượng cao cho trường "name", và viết một mô tả giàu tính RPG, cơ chế chiến đấu hoành tráng thay thế hoàn toàn mô tả thô gốc cho trường "description", và đưa vào discoveredCodex/codexDelta.add.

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
- sidebarDelta.newStatuses: CHỈ chứa các trạng thái trên cơ thể nhân vật (trúng độc, gãy xương, nhiễm virus). KHÔNG chứa buff môi trường chung như Màn sáng bảo hộ.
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
      const turnResult = AIJsonParser.parse(cleaned);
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
4. KẾT THÚC CẢNH MỞ: Luôn dừng lại ở một tình huống nguy hiểm nghẹt thở, buộc nhân vật phải lập tức đưa ra quyết định hành động tiếp theo. TUYỆT ĐỐI CẤM đặt câu hỏi ở cuối đoạn văn tự sự (không dùng dấu '?', không dùng câu hỏi UI hay câu hỏi tu từ ở cuối bài). Đoạn tự sự phải kết thúc bằng câu miêu tả/trần thuật.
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

      if (lordGodAnnouncement) {
        narrativeText = `${narrativeText}\n\n[CHỦ THẦN: ${lordGodAnnouncement}]`;
      }
    }

    const rawNewCodexEntries = (codexDelta.add || []).map((entry: any, i: number) => ({
      id: `codex-${nextEventSeq}-${i}`,
      name: entry.name,
      shortName: entry.shortName,
      title: entry.title,
      description: entry.description,
      kind: entry.kind || 'lore',
      tags: ['extracted-simulation'],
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

    updatedCodexEntries = [...updatedCodexEntries, ...newStatuses, ...rawNewCodexEntries];

    let latestExtractionReport: any = null;

    // PASS 2: TWO-PASS STRUCTURED ENTITY & RELATIONSHIP EXTRACTION
    // Performs comprehensive entity extraction & deduplication on the newly minted narrative prose
    if (providerId === 'google' && cleanKey && narrativeText) {
      try {
        const pass2Result = await CodexController.extractStructuredEntities(
          narrativeText,
          updatedCodexEntries,
          cleanKey,
          modelId,
          nextEventSeq
        );
        geminiCallCount++;
        latestExtractionReport = pass2Result?.extractionReport || null;
        if (pass2Result && Array.isArray(pass2Result.codexEntries) && pass2Result.codexEntries.length > 0) {
          updatedCodexEntries = pass2Result.codexEntries;
        }
      } catch (pass2Err: any) {
        console.warn('[Pass 2 Extraction Warning]:', pass2Err?.message || pass2Err);
      }
    }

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
        sidePlotDetails: consolidateSidePlotDetails(
          prevSidebar.assets?.sidePlotDetails || { F: 0, D: 0, C: 0, B: 0, A: 0, S: 0, SS: 0, SSS: 0 },
          sidebarDelta.sidePlotChange
        ),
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
      entityExtractionReport: latestExtractionReport,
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
