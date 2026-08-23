import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { getProviderCatalogResponse, getProviderModelsResponse, testProviderConnection } from './provider-settings-api.js';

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
      return `https://generativelanguage.googleapis.com/v1beta/models/${modelId}:generateContent?key=${apiKey}`;
  }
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
    openai: !!(process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY.trim()),
    xai: !!(process.env.XAI_API_KEY && process.env.XAI_API_KEY.trim()),
  });
});

app.get('/api/settings/providers/:providerId/models', async (req, res) => {
  const result = await getProviderModelsResponse(req.params.providerId);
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

    const cleanKey = resolvedApiKey;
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
        bgOrigin: String(parsedCharacter.bgOrigin || ''),
        bgPersonality: String(parsedCharacter.bgPersonality || ''),
        bgTurningPoint: String(parsedCharacter.bgTurningPoint || ''),
        humanTalents: String(parsedCharacter.humanTalents || ''),
        basicItems: Array.isArray(parsedCharacter.basicItems) ? parsedCharacter.basicItems.join(', ') : String(parsedCharacter.basicItems || ''),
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
  "valid": true hoặc false,
  "reason": "Giải thích ngắn gọn (tối đa 2 câu bằng tiếng Việt) lý do hợp lệ hoặc không hợp lệ theo quy chuẩn trên."
}`;

    let jsonResponseText = '';

    if (providerId === 'google') {
      const geminiUrl = buildGoogleGenerateContentUrl(modelId, resolvedApiKey);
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
            temperature: 0.1,
          },
        }),
      });

      if (response.ok) {
        const data = (await response.json()) as any;
        jsonResponseText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      }
    } else if (providerId === 'openai') {
      const targetModel =
        modelId && !modelId.includes('5-mini') && !modelId.includes('5.4')
          ? modelId
          : 'gpt-4o-mini';

      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${resolvedApiKey}`,
        },
        body: JSON.stringify({
          model: targetModel,
          messages: [
            {
              role: 'system',
              content: 'Bạn là Game Master của Infinity Terror. Luôn xuất dữ liệu theo đúng cấu trúc JSON yêu cầu.',
            },
            {
              role: 'user',
              content: promptText,
            },
          ],
          response_format: { type: 'json_object' },
          temperature: 0.1,
        }),
      });

      if (response.ok) {
        const data = (await response.json()) as any;
        jsonResponseText = data?.choices?.[0]?.message?.content || '';
      }
    } else if (providerId === 'xai') {
      const targetModel = modelId && !modelId.includes('4.') ? modelId : 'grok-2';

      const response = await fetch('https://api.x.ai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${resolvedApiKey}`,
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
          temperature: 0.1,
        }),
      });

      if (response.ok) {
        const data = (await response.json()) as any;
        jsonResponseText = data?.choices?.[0]?.message?.content || '';
      }
    }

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

    // Check for illegal supernatural claim in human talents or background (IV-UNRECORDED-BACKGROUND)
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

    // GENESIS PROMPT: Create World, Guide and Initial Narrative in one call
    const genesisPrompt = `Bạn là Game Master tối cao của hệ thống Infinite Terror (Vô Hạn Khủng Bố), tuân thủ CANON HỢP NHẤT v6.11.
Hãy khởi tạo một chiến dịch mới cho người chơi.

YÊU CẦU 1: Tạo THẾ GIỚI PHIM (Horror/Action/Thriller nổi tiếng như Resident Evil, Silent Hill, Cube, Saw, Alien, v.v.).
YÊU CẦU 2: Tạo NGƯỜI DẪN NHẬP (GUIDE). Phải là cựu binh Việt Nam sống sót qua ít nhất 3 thế giới. Tên người Việt, có nghề nghiệp và tính cách thực dụng.
YÊU CẦU 3: Viết CẢNH MỞ ĐẦU (NARRATIVE) khi nhân vật tỉnh dậy. Tuân thủ Narrative Enhancement v1.4.
YÊU CẦU 4: Phân tích "Tài năng", "Nghề nghiệp" và "Bối cảnh" để trích xuất các KỸ NĂNG (Skills), TRẠNG THÁI (Statuses) và bộ 7 TỐ CHẤT khởi đầu (Intelligence, Mental Force, Neural Reflex, Muscle Strength, Cell Vitality, Immunity, Fatigue).
- Thể lực (Fatigue) là giới hạn sức chịu đựng. Hãy định mức Fatigue Max trong khoảng 50-150 tùy thể trạng thực tế (vd: Vận động viên 150, nhân viên văn phòng yếu 50, người thường 100).
- 6 Tố chất cơ bản (Intelligence, Mental Force, Neural Reflex, Muscle Strength, Cell Vitality, Immunity) định mức trong khoảng 0-50 (vd: Người thường trung bình là 20-30).
- Thể lực (Fatigue) luôn bắt đầu ở mức 100% của Fatigue Max.
YÊU CẦU 5: Tạo một NHIỆM VỤ CHÍNH (Main Mission) rõ ràng, có mục tiêu (Goal) và phần thưởng (Reward) cụ thể từ Chủ Thần.

TRẢ VỀ DUY NHẤT MỘT JSON HỢP LỆ (không bọc markdown, không lời dẫn):
{
  "scenario": {
    "worldId": "id-phim",
    "worldName": "Tên phim",
    "location": "Địa điểm cụ thể",
    "time": "Ngày 1 - 00:05 (Vòng bảo vệ)",
    "context": "Mô tả bối cảnh ban đầu",
    "endScene": "Cảnh kết thúc của lượt dẫn",
    "guideId": "id-guide",
    "guideName": "Tên Guide",
    "guideDesc": "Mô tả Guide"
  },
  "initialNarrative": "Văn xuôi tiểu thuyết lôi cuốn về khoảnh khắc tỉnh dậy và đối diện với Guide...",
  "mission": {
    "title": "Tên nhiệm vụ",
    "description": "Mô tả bối cảnh nhiệm vụ",
    "goal": "Mục tiêu cụ thể cần hoàn thành",
    "reward": "Phần thưởng (Điểm + Phụ tuyến)"
  },
  "extractedSkills": [
    { "name": "Tên kỹ năng", "description": "Mô tả kỹ năng dựa trên tài năng" }
  ],
  "extractedStatuses": [
    { "label": "Tên trạng thái", "severity": "neutral" }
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

THÔNG TIN NHÂN VẬT:
Tên: ${character.name}, Tuổi: ${character.age}, Nghề nghiệp: ${character.occupation}
Bối cảnh: ${character.background}
Tài năng: ${character.humanTalents || 'Người bình thường'}
Vật phẩm: ${character.basicItems || 'Điện thoại, ví tiền'}
Chế độ: ${contentMode || 'safe'}, Văn phong: ${writingStyle || 'creative_free'}`;

    let jsonResponseText = '';

    if (providerId === 'google') {
      const geminiUrl = buildGoogleGenerateContentUrl(modelId, cleanKey);
      const response = await fetch(geminiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: genesisPrompt }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.9 },
        }),
      });

      if (response.ok) {
        const data = (await response.json()) as any;
        jsonResponseText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      } else {
        const errData = (await response.json().catch(() => ({}))) as any;
        return res.status(400).json({ kind: 'provider_error', publicMessage: `Google Gemini lỗi: ${errData?.error?.message || `HTTP ${response.status}`}` });
      }
    } else if (providerId === 'openai') {
      const targetModel = modelId && !modelId.includes('5-mini') ? modelId : 'gpt-4o-mini';
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cleanKey}` },
        body: JSON.stringify({
          model: targetModel,
          messages: [{ role: 'system', content: 'Bạn là Game Master của Infinite Terror.' }, { role: 'user', content: genesisPrompt }],
          response_format: { type: 'json_object' },
          temperature: 0.9,
        }),
      });

      if (response.ok) {
        const data = (await response.json()) as any;
        jsonResponseText = data?.choices?.[0]?.message?.content || '';
      } else {
        const errData = (await response.json().catch(() => ({}))) as any;
        return res.status(400).json({ kind: 'provider_error', publicMessage: `OpenAI lỗi: ${errData?.error?.message || `HTTP ${response.status}`}` });
      }
    } else if (providerId === 'xai') {
      const targetModel = modelId && !modelId.includes('4.') ? modelId : 'grok-2';
      const response = await fetch('https://api.x.ai/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cleanKey}` },
        body: JSON.stringify({
          model: targetModel,
          messages: [{ role: 'system', content: 'Bạn là Game Master của Infinite Terror.' }, { role: 'user', content: genesisPrompt }],
          temperature: 0.9,
        }),
      });

      if (response.ok) {
        const data = (await response.json()) as any;
        jsonResponseText = data?.choices?.[0]?.message?.content || '';
      } else {
        const errData = (await response.json().catch(() => ({}))) as any;
        return res.status(400).json({ kind: 'provider_error', publicMessage: `xAI Grok lỗi: ${errData?.error?.message || `HTTP ${response.status}`}` });
      }
    }

    if (!jsonResponseText) {
      return res.status(500).json({ kind: 'provider_error', publicMessage: 'AI provider không trả về dữ liệu khởi tạo. Vui lòng thử lại.' });
    }

    const cleaned = jsonResponseText.trim().replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```$/i, '');
    const genesisData = JSON.parse(cleaned);
    const scenario = genesisData.scenario;
    const initialNarrative = genesisData.initialNarrative;
    const mission = genesisData.mission;
    const extractedSkills = genesisData.extractedSkills || [];
    const extractedStatuses = genesisData.extractedStatuses || [];
    const iStats = genesisData.initialStats || {
      intelligence: 25,
      mentalForce: 25,
      neuralReflex: 25,
      muscleStrength: 25,
      cellVitality: 25,
      immunity: 25,
      fatigue: 100
    };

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
      sidebar: {
        eventSeq: 1,
        sceneContext: {
          timeLabel: scenario.time,
          locationLabel: scenario.location,
          locationDetail: scenario.worldName,
          updatedEventSeq: 1,
        },
        character: {
          name: character.name,
          publicIdentity: character.occupation || 'Người mới nhập cảnh',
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
        skillsSummary: { knownCount: extractedSkills.length, lastRefreshedEventSeq: 1 },
        statusSummary: {
          consciousness: extractedStatuses[0] || { label: 'Tỉnh táo', severity: 'neutral' },
          activeIssueCount: extractedStatuses.filter((s: any) => s.severity !== 'neutral').length,
          lastRefreshedEventSeq: 1,
        },
        inventorySummary: { carriedCount: parsedItems.length, lastUpdatedEventSeq: 1 },
        codexSummary: { entryCount: 2 + parsedItems.length + extractedSkills.length },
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
      missions: [
        {
          id: 'main-1',
          title: mission.title || 'Nhiệm vụ sinh tồn',
          description: mission.description || 'Sống sót trong thế giới mới.',
          goal: mission.goal || 'Tìm cách sống sót qua đêm đầu tiên.',
          reward: mission.reward || '1000 điểm thưởng',
          status: 'active'
        }
      ],
      codexEntries: [
        {
          id: `world-${scenario.worldId}`,
          name: scenario.worldName,
          shortName: scenario.worldName.split(':')[0].trim(),
          description: `Thế giới phim: ${scenario.worldName}.`,
          kind: 'location',
          tags: [scenario.worldId, 'world-entry'],
        },
        {
          id: `npc-${scenario.guideId}`,
          name: scenario.guideName,
          shortName: 'Guide',
          title: 'Người Dẫn Đường',
          description: scenario.guideDesc,
          kind: 'character',
          tags: ['veteran', 'reincarnator', 'guide'],
        },
        ...parsedItems.map((itemName: string, i: number) => ({
          id: `item-start-${i}`,
          name: itemName,
          description: 'Vật dụng mang theo từ thế giới thực.',
          kind: 'item',
          tags: ['personal']
        })),
        ...extractedSkills.map((skill: any, i: number) => ({
          id: `skill-start-${i}`,
          name: skill.name,
          description: skill.description,
          kind: 'skill',
          tags: ['innate-talent', 'starting-capability']
        })),
        ...extractedStatuses.map((status: any, i: number) => ({
          id: `status-start-${i}`,
          name: status.label,
          description: `Trạng thái khởi đầu: ${status.label} (${status.severity}).`,
          kind: 'status',
          tags: ['innate-status', 'starting-condition']
        }))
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

    const systemPrompt = `Bạn là Game Master tối cao của hệ thống Infinite Terror (Vô Hạn Khủng Bố), tuân thủ CANON HỢP NHẤT v6.11 và TURN VALIDATION CONTRACT v1.3.
Quy tắc phản hồi:
1. NHÂN QUẢ KHẮC NGHIỆT: Mọi hành động đều có hậu quả. Không có plot armor.
2. TRUNG THỰC VỚI BỐI CẢNH: NPC phản ứng theo tính cách và lợi ích riêng.
3. KẾT QUẢ GM QUYẾT ĐỊNH: Người chơi chỉ nêu nỗ lực.
4. TIẾNG VIỆT TIỂU THUYẾT: Viết văn xuôi lôi cuốn, gãy gọn.
5. CẢNH MỞ: Dừng lại ở khoảnh khắc buộc người chơi phải phản ứng.
6. AGENTIC EXTRACTION: Phân tích diễn biến để cập nhật Sidebar, Codex và Mission.
7. THÔNG BÁO CHỦ THẦN: Phải có ít nhất một đoạn thông báo từ Chủ Thần (God System Notification) nằm trong dấu ngoặc vuông [...]. Thông báo phải ngắn gọn, lạnh lùng, trung tính và chỉ liên quan đến luật chơi, nhiệm vụ hoặc thay đổi trạng thái quan trọng.

${campaign.isHellMode ? 'CHẾ ĐỘ ĐỊA NGỤC (HELL MODE) ĐANG BẬT: Hãy làm cho kẻ địch thông minh hơn, mạnh hơn, nhanh hơn, to lớn hơn và nguy hiểm hơn gấp bội. Mọi sai lầm của người chơi đều phải trả giá cực đắt. Độ khó sinh tồn là tối đa.' : ''}

CƠ CHẾ THỂ LỰC (FATIGUE):
- Thể lực hiện tại (fatigue.current) khởi đầu là 100.
- Mọi hành động gắng sức (chiến đấu, chạy trốn, leo trèo) đều tốn thể lực (trừ 5-20 điểm tùy độ nặng).
- Nghỉ ngơi hoặc sử dụng vật phẩm hồi phục sẽ cộng thể lực (tối đa 100).
- NẾU FATIGUE VỀ 0 -> NHÂN VẬT KIỆT SỨC VÀ CHẾT (GAME OVER).
- 6 Tố chất ảnh hưởng đến hiệu quả tiêu thụ: Tố chất càng cao, thể lực mất càng ít.

TRẢ VỀ DUY NHẤT MỘT JSON HỢP LỆ:
{
  "narrative": "Văn bản diễn biến truyện...",
  "codexDelta": {
    "add": [
      { "name": "Tên", "shortName": "Tên ngắn", "title": "Danh hiệu", "kind": "character|item|location|lore", "description": "Mô tả" }
    ]
  },
  "missionDelta": {
    "update": [
      { "id": "id-nhiem-vu", "status": "active|completed|failed", "rewardClaimed": boolean }
    ],
    "add": [
       { "id": "new-id", "title": "Tên", "description": "Mô tả", "goal": "Mục tiêu", "reward": "Phần thưởng", "status": "active" }
    ]
  },
  "sidebarDelta": {
    "fatigueChange": -10,
    "rewardPointsChange": 0,
    "newStatuses": [],
    "removedStatusLabels": []
  }
}`;
    const userPrompt = `DỮ LIỆU HIỆN TẠI:
Nhân vật: ${campaign.sidebar?.character?.name || campaign.name}
Địa điểm: ${campaign.sidebar?.sceneContext?.locationLabel} (${campaign.sidebar?.sceneContext?.locationDetail})
Thời gian: ${campaign.sidebar?.sceneContext?.timeLabel}

LỊCH SỬ GẦN ĐÂY:
${historyContext}

HÀNH ĐỘNG CỦA NGƯỜI CHƠI:
"${trimmedAction}"

Hãy viết diễn biến tiếp theo và trích xuất Codex delta.`;

    let jsonResponseText = '';
    if (providerId === 'google') {
      const geminiUrl = buildGoogleGenerateContentUrl(modelId, cleanKey);
      const response = await fetch(geminiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.8 }
        }),
      });
      if (!response.ok) {
        const errData = (await response.json().catch(() => ({}))) as any;
        return res.status(400).json({ kind: 'provider_error', publicMessage: `Google Gemini lỗi: ${errData?.error?.message || `HTTP ${response.status}`}` });
      }
      const data = (await response.json()) as any;
      jsonResponseText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    } else if (providerId === 'openai') {
      const targetModel = modelId && !modelId.includes('5-mini') ? modelId : 'gpt-4o-mini';
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + apiKey,
        },
        body: JSON.stringify({
          model: targetModel,
          messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: userPrompt }],
          response_format: { type: 'json_object' },
          temperature: 0.8
        }),
      });
      if (!response.ok) {
        const errData = (await response.json().catch(() => ({}))) as any;
        return res.status(400).json({ kind: 'provider_error', publicMessage: `OpenAI lỗi: ${errData?.error?.message || `HTTP ${response.status}`}` });
      }
      const data = (await response.json()) as any;
      jsonResponseText = data?.choices?.[0]?.message?.content || '';
    } else if (providerId === 'xai') {
      const targetModel = modelId && !modelId.includes('4.') ? modelId : 'grok-2';
      const response = await fetch('https://api.x.ai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + apiKey,
        },
        body: JSON.stringify({
          model: targetModel,
          messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: userPrompt }],
          temperature: 0.8
        }),
      });
      if (!response.ok) {
        const errData = (await response.json().catch(() => ({}))) as any;
        return res.status(400).json({ kind: 'provider_error', publicMessage: `xAI Grok lỗi: ${errData?.error?.message || `HTTP ${response.status}`}` });
      }
      const data = (await response.json()) as any;
      jsonResponseText = data?.choices?.[0]?.message?.content || '';
    }

    if (!jsonResponseText) {
      return res.status(500).json({ kind: 'provider_error', publicMessage: 'AI provider không trả về nội dung diễn biến. Vui lòng thử lại.' });
    }

    const cleaned = jsonResponseText.trim().replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```$/i, '');
    const turnResult = JSON.parse(cleaned);
    const narrativeText = turnResult.narrative;
    const codexDelta = turnResult.codexDelta || { add: [] };
    const missionDelta = turnResult.missionDelta || { update: [], add: [] };
    const sidebarDelta = turnResult.sidebarDelta || {};

    const newCodexEntries = (codexDelta.add || []).map((entry: any, i: number) => ({
      id: `codex-${nextEventSeq}-${i}`,
      name: entry.name,
      shortName: entry.shortName,
      title: entry.title,
      description: entry.description,
      kind: entry.kind,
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

    const prevSidebar = campaign.sidebar || {};
    const prevFatigue = prevSidebar.character?.fatigue || { current: 100, max: 100 };
    const nextFatigueCurrent = Math.min(prevFatigue.max, Math.max(0, prevFatigue.current + (sidebarDelta.fatigueChange || 0)));
    
    let nextStatus = campaign.status || 'active';
    if (nextFatigueCurrent <= 0) {
      nextStatus = 'dead';
    }

    const nextSidebar = {
      ...prevSidebar,
      eventSeq: nextEventSeq,
      sceneContext: {
        ...prevSidebar.sceneContext,
        timeLabel: `Ngày 1 - 00:${nextEventSeq < 10 ? '0' + (nextEventSeq * 3) : nextEventSeq * 3}`,
        updatedEventSeq: nextEventSeq,
      },
      character: {
        ...(prevSidebar.character || { name: campaign.name }),
        fatigue: { ...prevFatigue, current: nextFatigueCurrent },
      },
      assets: {
        ...(prevSidebar.assets || { rewardPoints: 0, sidePlotDetails: { F: 0, D: 0, C: 0, B: 0, A: 0, S: 0, SS: 0, SSS: 0 } }),
        rewardPoints: (prevSidebar.assets?.rewardPoints || 0) + (sidebarDelta.rewardPointsChange || 0),
        lastUpdatedEventSeq: nextEventSeq,
      },
      codexSummary: {
        entryCount: (prevSidebar.codexSummary?.entryCount || 0) + newCodexEntries.length,
      }
    };

    const nextCampaign = {
      ...campaign,
      status: nextStatus,
      eventSeq: nextEventSeq,
      sidebar: nextSidebar,
      narratives: [...(campaign.narratives || []), nextNarrative],
      missions: [
        ...(campaign.missions || []).map((m: any) => {
          const update = (missionDelta.update || []).find((u: any) => u.id === m.id);
          if (update) {
            return { ...m, status: update.status || m.status };
          }
          return m;
        }),
        ...(missionDelta.add || []).map((m: any) => ({
          ...m,
          id: m.id || `mission-${nextEventSeq}-${Math.random().toString(36).slice(2, 6)}`
        }))
      ],
      codexEntries: [...(campaign.codexEntries || []), ...newCodexEntries],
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
