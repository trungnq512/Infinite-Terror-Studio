import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { getProviderCatalogResponse, getProviderModelsResponse, testProviderConnection } from './src/server/provider-settings-api';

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

const app = express();
app.use(express.json());

export { app };

const STARTING_WORLDS = [
  {
    worldId: 're1',
    worldName: 'Resident Evil 1',
    location: 'Toa tàu điện ngầm ngầm tiến vào The Hive',
    time: 'Ngày 1 - 00:05 (Vòng bảo vệ)',
    context: 'Trong toa tàu có cựu binh phục chế, một nhóm người mới đang bàng hoàng, và các lính đánh thuê Umbrella ở toa trước.',
    endScene: 'khi vòng bảo hộ chuẩn bị tắt và người dẫn nhập đang nhìn mọi người với ánh mắt cảnh giác.'
  },
  {
    worldId: 'cube1997',
    worldName: 'Cube (Lập Phương Mê Cung)',
    location: 'Căn phòng lập phương kim loại màu xám với 6 cửa sập',
    time: 'Giờ thứ 1 trong Mê Cung',
    context: 'Toàn đội tỉnh dậy bên trong một ô lập phương kín kẽ, xung quanh là các bẫy chết người và các con số mã hóa.',
    endScene: 'khi tiếng cạch cơ khí vang lên và một ô cửa sập bắt đầu chuyển động.'
  },
  {
    worldId: 'silenthill',
    worldName: 'Silent Hill (Thị Trấn Sương Mù)',
    location: 'Đường quốc lộ phủ sương mù dày đặc trước cổng chào thị trấn',
    time: 'Đêm muộn - 23:45',
    context: 'Chiếc xe chở nhóm người vừa dừng lại giữa làn sương xám ngắt và tro tàn rơi lả tả từ trên trời.',
    endScene: 'khi còi báo động hú vang và thế giới chuyển sang màu gỉ sắt đẫm máu.'
  },
  {
    worldId: 'dawnofthedead',
    worldName: 'Dawn of the Dead (Bình Minh Người Chết)',
    location: 'Tầng hầm trung tâm thương mại West Edmonton Mall',
    time: 'Ngày đầu bùng phát - 03:20 sáng',
    context: 'Xung quanh là các cửa hàng đóng kín, tiếng đập cửa dồn dập từ bên ngoài và một cựu binh đang giữ chốt.',
    endScene: 'khi tiếng kính vỡ vang lên từ khu vực bãi đậu xe tầng trệt.'
  },
  {
    worldId: 'matrix1',
    worldName: 'The Matrix (Thế Giới Ma Trận - Biến dị)',
    location: 'Căn phòng khách sạn bỏ hoang ở khu ổ chuột',
    time: '02:00 sáng',
    context: 'Mưa rả rích ngoài cửa sổ, màn hình máy tính nhấp nháy dòng code xanh và đặc vụ đang bao vây.',
    endScene: 'khi tiếng bước chân nặng nề đạp tung cửa phòng từ hành lang.'
  },
  {
    worldId: 'jurassicpark',
    worldName: 'Jurassic Park (Công Viên Kỷ Jura)',
    location: 'Trạm kiểm soát trung tâm Isla Nublar trong mưa bão',
    time: 'Đêm - Mất điện toàn khu vực',
    context: 'Hệ thống điện tê liệt, hàng rào điện ngắt kết nối và tiếng gầm rú vang lên từ khu rừng nhiệt đới.',
    endScene: 'khi ánh chớp loé lên chiếu rọi bóng một con khủng long ngay ngoài cửa kính.'
  }
];

const GUIDES_POOL = [
  {
    guideId: 'guide-pham-quoc-dung',
    name: 'Phạm Quốc Dũng',
    guideDesc: 'Kỹ sư cơ khí Việt Nam, lão luyện, thực tế, sống sót qua 4 thế giới kinh hoàng và luôn mang theo chiếc bật lửa zippo khắc chữ.'
  },
  {
    guideId: 'guide-nguyen-thanh-tung',
    name: 'Nguyễn Thanh Tùng',
    guideDesc: 'Cựu trinh sát đặc nhiệm Việt Nam, trầm tính, sắc sảo, có cái nhìn lạnh lùng về quy luật sinh tử của Chủ Thần.'
  },
  {
    guideId: 'guide-le-hoang-nam',
    name: 'Lê Hoàng Nam',
    guideDesc: 'Cựu bác sĩ ngoại khoa quân y Việt Nam, bình tĩnh, tay không run trước thương tích hiểm nghèo và tính toán cực kỳ thực dụng.'
  },
  {
    guideId: 'guide-tran-minh-duc',
    name: 'Trần Minh Đức',
    guideDesc: 'Cựu võ sư Vovinam kiêm vận động viên bắn súng thực chiến, có năng lực cận chiến đáng sợ và tinh thần thép.'
  },
  {
    guideId: 'guide-hoang-hai-yen',
    name: 'Hoàng Hải Yến',
    guideDesc: 'Nữ hacker kiêm cựu kỹ sư điện tử Việt Nam, sống sót nhờ tư duy logic, phân tích hệ thống và thông tin sơ hở của chủ thần.'
  },
  {
    guideId: 'guide-vu-quang-huy',
    name: 'Vũ Quang Huy',
    guideDesc: 'Cựu thợ lặn cứu hộ giàn khoan dầu, thể lực phi thường, phản xạ trong môi trường áp lực cao cực tốt.'
  }
];

async function startServer() {
  const PORT = 3000;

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
      const { character, providerId, modelId, apiKey, contentMode, writingStyle } = req.body;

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

      const campaignId = `cmp-${Math.random().toString(36).slice(2, 10)}`;
      const now = new Date().toISOString();

      const randomWorld = STARTING_WORLDS[Math.floor(Math.random() * STARTING_WORLDS.length)];
      const randomGuide = GUIDES_POOL[Math.floor(Math.random() * GUIDES_POOL.length)];

      const scenario = {
        worldId: randomWorld.worldId,
        worldName: randomWorld.worldName,
        location: randomWorld.location,
        time: randomWorld.time,
        guideId: randomGuide.guideId,
        guide: randomGuide.name,
        guideDesc: randomGuide.guideDesc,
        context: randomWorld.context,
        endScene: randomWorld.endScene
      };

      // Generate rich first scene narrative via AI provider
      const cleanKey = resolvedApiKey;
      const systemPrompt = `Bạn là Game Master của Infinite Terror (Vô Hạn Khủng Bố), tuân thủ Canon Hợp Nhất v6.11, Turn Validation Contract v1.3 và Narrative Enhancement v1.4.
Hãy mở đầu cảnh 1 khi nhân vật người chơi vừa bấm YES trên màn hình máy tính ("Muốn hiểu ý nghĩa của sinh mạng ư? Muốn thật sự sống không?") và tỉnh dậy trong thế giới phim mở đầu: ${scenario.worldName} - ${scenario.location}.
${scenario.context}
Yêu cầu:
- Viết văn xuôi tiểu thuyết tiếng Việt hiện đại, sống động, chân thực, hồi hộp, không có menu, không hỏi "Bạn muốn làm gì tiếp theo?".
- Kết thúc ở một cảnh mở chân thật ${scenario.endScene}`;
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
          headers: {
            'Content-Type': 'application/json',
            Authorization: 'Bearer ' + apiKey,
          },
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
          headers: {
            'Content-Type': 'application/json',
            Authorization: 'Bearer ' + apiKey,
          },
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
          inventorySummary: { carriedCount: parsedItems.length, lastUpdatedEventSeq: 1 },
          codexSummary: { entryCount: 2 + parsedItems.length },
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
            id: `world-${scenario.worldId}`,
            name: scenario.worldName,
            description: `Thế giới phim: ${scenario.worldName}.`,
            kind: 'location',
            tags: [scenario.worldId, 'world-entry'],
          },
          {
            id: `npc-${scenario.guideId}`,
            name: scenario.guide,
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
          headers: {
            'Content-Type': 'application/json',
            Authorization: 'Bearer ' + apiKey,
          },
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
          headers: {
            'Content-Type': 'application/json',
            Authorization: 'Bearer ' + apiKey,
          },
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

if (process.env.NODE_ENV !== 'test' && !process.env.VITEST) {
  startServer();
}
