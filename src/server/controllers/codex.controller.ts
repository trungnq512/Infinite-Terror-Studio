import { Type } from '@google/genai';
import { AIJsonParser } from '../utils/ai-json-parser.util.js';
import { CommonJsonParser } from '../utils/common-json-parser.util.js';
import { FuzzyMatcherUtil, CanonicalEntity } from '../utils/fuzzy-matcher.util.js';
import { callAIProvider } from '../services/ai-provider-runner.service.js';

export interface ExtractionResult {
  codexEntries: any[];
  entities: any[];
  relationships: any[];
  mergedCount: number;
  newCount: number;
  filteredCount: number;
  rawEntities?: any[];
  auditItems?: any[];
  extractionReport?: any;
}

export class CodexController {
  public static readonly MIN_CONFIDENCE_THRESHOLD = 0.85;

  /**
   * Resolves the target modelId based on the provider profile if modelId is not explicitly provided.
   */
  public static resolveModelIdForProvider(providerId?: string, modelId?: string): string {
    if (modelId && typeof modelId === 'string' && modelId.trim().length > 0) {
      return modelId.trim();
    }
    throw new Error('Thiếu modelId từ Provider Profile');
  }

  /**
   * Two-pass Extraction Pass:
   * Analyzes narrative text to extract newly introduced or referenced characters, items, lore fragments,
   * active quests, and relationships with strict JSON schema enforcement, few-shot examples, and confidence scoring.
   */
  public static async extractStructuredEntities(
    narrative: string,
    existingEntities: Array<{ name: string; aliases?: string[]; kind?: string; description?: string; id?: string }>,
    apiKey: string,
    modelId?: string,
    currentEventSeq?: number,
    providerId: string = 'google'
  ): Promise<ExtractionResult> {
    if (!apiKey) throw new Error('Missing API Key for Entity & Codex Extraction');

    const resolvedModelId = this.resolveModelIdForProvider(providerId, modelId);

    const existingNamesList = (existingEntities || [])
      .map(e => e?.name)
      .filter((name): name is string => typeof name === 'string' && name.trim().length > 0)
      .slice(-40);
    const existingSummary = existingNamesList.length > 0
      ? `DANH SÁCH THỰC THỂ ĐÃ BIẾT (KHÔNG TRÙNG LẶP HOẶC TẠO LẠI NẾU KHÔNG CÓ THÔNG TIN MỚI): [${existingNamesList.join(', ')}]`
      : 'CHƯA CÓ THỰC THỂ NÀO TRONG BÁCH KHOA TOÀN THƯ.';

    const systemPrompt = `Bạn là Trợ lý AI Cấp cao chuyên phân tích văn bản & Trích xuất Thực thể Đồ hình (Entity Recognition & Knowledge Graph Extractor) cho Thế Giới Vô Hạn (Infinite World).

NHIỆM VỤ CỦA BẠN:
Đọc kỹ đoạn văn bản tự sự cốt truyện và trích xuất TẤT CẢ các thực thể mới (Nhân vật NPC, Vật phẩm, Tri thức/Lore, Địa điểm, Nhiệm vụ, Kỹ năng) và các mối quan hệ liên kết.

QUY TẮC PHÂN LOẠI "kind" VÀ TÔN TRỌNG CHỦ SỞ HỮU (ENTITY ISOLATION):
- "npc" : Nhân vật quan trọng, người dẫn đường, tân binh, quái vật, đối thủ có danh xưng hoặc diện mạo rõ rệt.
  * LƯU Ý ĐẶC BIỆT CHO NPC BẢN ĐỊA: CHỈ trích xuất các nhân vật NPC bản địa có TÊN TUỔI RÕ RÀNG hoặc có TÁC ĐỘNG TRỰC TIẾP lên diễn biến/cốt truyện chính của kịch bản phim. TUYỆT ĐỐI KHÔNG trích xuất các nhân vật quần chúng, đám đông vô danh không thúc đẩy hành động hay cốt truyện (ví dụ: không trích xuất "đám đông", "quần chúng", "lính vô danh", "người dân qua đường", "người tị nạn", v.v.).
- "item" : BẮT BUỘC CHỈ DÀNH CHO vật phẩm, vũ khí, trang bị vật chất mà NHÂN VẬT CHÍNH (NGƯỜI CHƠI) đang thực sự cầm, sở hữu hoặc mang trong túi đồ. Nếu là vật phẩm đang tra cứu trong Shop/Catalog hoặc vật phẩm CỦA NPC / TÂN BINH / KẺ ĐỊCH: BẮT BUỘC phân loại là "lore" (TUYỆT ĐỐI KHÔNG dùng kind: "item" để tránh làm nhầm lẫn Túi đồ của người chơi).
- "location" : Địa điểm, căn phòng, tầng lầu, bối cảnh thế giới cụ thể.
- "skill" : BẮT BUỘC CHỈ DÀNH CHO Kỹ năng, pháp thuật, huyết thống, phản xạ hoặc gen khóa CỦA CHÍNH NHÂN VẬT CHÍNH (NGƯỜI CHƠI) ĐÃ CHÍNH THỨC SỞ HỮU HOẶC KHAI MỞ. Nếu là huyết thống, kỹ năng hay năng lực ĐANG TRA CỨU HỎI GIÁ CỦA CỬA HÀNG CHỦ THẦN HOẶC CỦA NPC: BẮT BUỘC phân loại là "lore".
- "quest" : Nhiệm vụ, mục tiêu sinh tồn, chỉ thị từ Chủ Thần hoặc nhiệm vụ phụ tuyến.
- "lore" : Bối cảnh lịch sử, tri thức bí mật, tài liệu, vũ khí/trang bị thuộc sở hữu của NPC, kỹ năng của NPC, các mặt hàng catalog tra cứu chưa sở hữu, thế lực ngầm.
- "god_system" : Thông báo, giọng nói cơ giới, quy tắc bắt buộc trực tiếp từ Hệ thống Chủ Thần.
- "status" : Buff hoặc Debuff (hiệu ứng/trạng thái cá nhân) tác động TRỰC TIẾP LÊN BẢN THÂN NGƯỜI CHƠI / NHÂN VẬT CHÍNH (ví dụ: gãy xương, trúng độc, bão adrenaline, kiệt sức, nhiễm virus T, sốc nhiệt). TUYỆT ĐỐI KHÔNG trích xuất hiệu ứng môi trường, trạng thái NPC, hay thuộc tính của mặt hàng tra cứu làm status.

LƯU Ý QUAN TRỌNG VỀ TRA CỨU CỬA HÀNG (SHOP CATALOG & INQUIRY):
- TUYỆT ĐỐI CẤM TRÍCH XUẤT CÁC MẶT HÀNG, HUYẾT THỐNG, KỸ NĂNG, VẬT PHẨM VẪN ĐANG TRONG TRẠNG THÁI TRA CỨU, HỎI GIÁ, XEM CATALOG CỦA CỬA HÀNG CHỦ THẦN HOẶC MỚI CHỈ NHẮC ĐẾN TRONG ĐOẠN TỰ SỰ MÀ NGƯỜI CHƠI CHƯA XÁC NHẬN MUA / CHƯA SỞ HỮU THỰC TẾ THÀNH kind: 'skill' HAY kind: 'item'!
- Nếu xuất hiện thông tin tra cứu catalog hoặc nhắc qua trong thoại/suy nghĩ, BẮT BUỘC phân loại là kind: 'lore' với status: 'mentioned'.

QUY TẮC ĐỘ TIN CẬY (confidence_score):
- Đánh giá từ 0.0 đến 1.0.
- Chỉ cho điểm >= 0.85 khi thực thể thực sự có tên gọi, tính chất cụ thể hoặc vai trò rõ rệt trong cảnh.
- Tránh trích xuất các danh từ chung chung, vô thưởng vô phạt (ví dụ: "sàn nhà", "bóng tối", "tiếng gió", "cánh cửa") với điểm thấp (< 0.80).

HƯỚNG DẪN MẪU (FEW-SHOT EXAMPLES):

[MẪU 1 - Tri thức & Tài liệu ngầm]:
Văn bản: "Dưới ánh đèn neon chập chờn của toa tàu, trên vách kim loại hoen rỉ lộ ra một huy hiệu hình chiếc dù đỏ trắng kèm dòng chữ khắc mờ: Umbrella Corporation - Dự án T-Virus 1998."
Kết quả:
{
  "entities": [
    {
      "name": "Tập đoàn Umbrella",
      "aliases": ["Umbrella Corporation", "Tập đoàn Chiếc Dù"],
      "kind": "lore",
      "description": "Tập đoàn đa quốc gia đứng sau các cơ sở ngầm và dự án vũ khí sinh học bí mật.",
      "status": "discovered",
      "significance": "Thế lực phản diện chính trong thế giới Resident Evil.",
      "isQuestItem": false,
      "confidence_score": 0.98,
      "tags": ["lore", "umbrella", "resident-evil"]
    },
    {
      "name": "Dự án T-Virus 1998",
      "aliases": ["T-Virus"],
      "kind": "lore",
      "description": "Chương trình nghiên cứu virus gây đột biến tế bào và lây nhiễm sinh học.",
      "status": "discovered",
      "significance": "Nguồn gốc của đại dịch thây ma tại The Hive.",
      "isQuestItem": false,
      "confidence_score": 0.96,
      "tags": ["lore", "virus", "bioweapon"]
    }
  ],
  "relationships": [
    {
      "sourceName": "Dự án T-Virus 1998",
      "targetName": "Tập đoàn Umbrella",
      "relationship": "được phát triển bởi",
      "strength": 9,
      "confidence_score": 0.96
    }
  ]
}

[MẪU 2 - Đạo cụ nhiệm vụ & Cổ vật bí ẩn]:
Văn bản: "Trong ngăn hòm cứu thương phủ bụi của trạm điều khiển, bạn tìm thấy một chiếc đồng hồ bỏ túi bằng đồng cũ kỹ đang tích tắc quay ngược thời gian kỳ lạ."
Kết quả:
{
  "entities": [
    {
      "name": "Đồng hồ bỏ túi bằng đồng cũ kỹ",
      "aliases": ["Đồng hồ đồng", "Antique Brass Pocket Watch"],
      "kind": "item",
      "description": "Cổ vật cơ khí với kim giây quay ngược, phát ra dao động thời không bí ẩn.",
      "status": "acquired",
      "significance": "Đạo cụ giải đố hoặc phong ấn dị biến thời gian tại Sector 4.",
      "isQuestItem": true,
      "confidence_score": 0.95,
      "tags": ["item", "artifact", "quest-item"]
    }
  ],
  "relationships": []
}

[MẪU 3 - Giới thiệu NPC & Vũ khí]:
Văn bản: "Người đàn ông trung niên mang vết sẹo dài khẽ thở hắt ra, tự xưng là Lâm Kiệt - cựu binh từng vượt qua ba thế giới sinh tồn, tay rút khẩu súng Desert Eagle mạ bạc nhắm thẳng cửa thoát hiểm."
Kết quả:
{
  "entities": [
    {
      "name": "Lâm Kiệt",
      "aliases": ["Người đàn ông trung niên", "Lão Lâm", "Cựu binh sẹo"],
      "kind": "npc",
      "description": "Cựu binh dày dạn kinh nghiệm, người dẫn nhập tân binh trong thế giới Chủ Thần.",
      "status": "active",
      "significance": "Nhân vật dẫn dắt ban đầu có hỏa lực mạnh mẽ và kinh nghiệm sinh tồn.",
      "isQuestItem": false,
      "confidence_score": 0.98,
      "tags": ["npc", "guide", "veteran"]
    },
    {
      "name": "Súng Desert Eagle mạ bạc",
      "aliases": ["Desert Eagle", "Khẩu súng bạc"],
      "kind": "lore",
      "description": "Súng lục cỡ đạn lớn mạ bạc, hỏa lực tầm gần uy lực khủng khiếp của Lâm Kiệt.",
      "status": "active",
      "significance": "Vũ khí chính của Lâm Kiệt (không thuộc túi đồ người chơi).",
      "isQuestItem": false,
      "confidence_score": 0.94,
      "tags": ["lore", "weapon", "firearm"]
    }
  ],
  "relationships": [
    {
      "sourceName": "Lâm Kiệt",
      "targetName": "Súng Desert Eagle mạ bạc",
      "relationship": "sở hữu",
      "strength": 8,
      "confidence_score": 0.95
    }
  ]
}

[MẪU 4 - Tra cứu Cửa hàng Chủ Thần / Catalog]:
Văn bản: "Chủ Thần hiển thị mặt hàng: Huyết thống Vampire cấp D. Giá: 1.000 điểm thưởng; 1 Chi tiết phụ tuyến cấp D. Tăng 10 điểm Thể lực, ban cho khả năng hồi phục mô tế bào..."
Kết quả:
{
  "entities": [
    {
      "name": "Huyết thống Vampire cấp D",
      "aliases": ["Vampire Rank D"],
      "kind": "lore",
      "description": "Mặt hàng tra cứu từ Cửa hàng Chủ Thần: Tăng 10 điểm Thể lực, ban cho khả năng hồi phục mô tế bào.",
      "status": "mentioned",
      "significance": "Mặt hàng catalog tra cứu, chưa được người chơi xác nhận mua.",
      "isQuestItem": false,
      "confidence_score": 0.96,
      "tags": ["lore", "shop-catalog", "bloodline"]
    }
  ],
  "relationships": []
}

${existingSummary}`;

    const extractionSchema = {
      type: Type.OBJECT,
      properties: {
        entities: {
          type: Type.ARRAY,
          description: 'Danh sách các thực thể mới hoặc được đề cập',
          items: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING, description: 'Tên định danh chính thức của thực thể' },
              aliases: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Các tên gọi khác, biệt danh, hoặc cách xưng hô gián tiếp trong văn bản',
              },
              kind: {
                type: Type.STRING,
                description: 'Loại: npc | item | location | skill | quest | lore | god_system | status',
              },
              description: { type: Type.STRING, description: 'Mô tả chi tiết tri thức và thuộc tính' },
              status: { type: Type.STRING, description: 'Trạng thái: discovered | acquired | active | completed | mentioned' },
              significance: { type: Type.STRING, description: 'Ý nghĩa hoặc vai trò cốt truyện của thực thể' },
              isQuestItem: { type: Type.BOOLEAN, description: 'True nếu là đạo cụ quan trọng liên quan đến nhiệm vụ hoặc giải đố' },
              confidence_score: { type: Type.NUMBER, description: 'Điểm độ tin cậy trích xuất từ 0.0 đến 1.0' },
              tags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Các nhãn phân loại',
              },
            },
            required: ['name', 'kind', 'description', 'confidence_score'],
          },
        },
        relationships: {
          type: Type.ARRAY,
          description: 'Các mối quan hệ liên kết giữa các thực thể vừa phát hiện',
          items: {
            type: Type.OBJECT,
            properties: {
              sourceName: { type: Type.STRING, description: 'Tên thực thể gốc' },
              targetName: { type: Type.STRING, description: 'Tên thực thể đích' },
              relationship: { type: Type.STRING, description: 'Mối quan hệ (ví dụ: sở hữu, phục vụ, đối địch, nằm trong, chế tạo)' },
              strength: { type: Type.INTEGER, description: 'Độ mạnh liên kết từ 1 đến 10' },
              confidence_score: { type: Type.NUMBER, description: 'Điểm tin cậy từ 0.0 đến 1.0' },
            },
            required: ['sourceName', 'targetName', 'relationship'],
          },
        },
      },
      required: ['entities'],
    };

    try {
      const text = await callAIProvider({
        providerId,
        modelId,
        apiKey,
        systemInstruction: systemPrompt,
        prompt: `Đoạn văn tự sự cần phân tích & trích xuất thực thể:\n\n${narrative}`,
        isJsonMode: true,
        temperature: 0.2,
      });

      const parsed = CommonJsonParser.parse(text, { contextName: 'Codex Extraction' });

      const rawEntities = Array.isArray(parsed?.entities) ? parsed.entities : [];
      const rawRelationships = Array.isArray(parsed?.relationships) ? parsed.relationships : [];

      // Convert existing to Canonical format while preserving custom skill/status properties
      const canonicalLedger: CanonicalEntity[] = (existingEntities || [])
        .filter(e => e && typeof e.name === 'string' && e.name.trim().length > 0)
        .map(e => ({
          ...e,
          id: e.id || `entity-${e.name.toLowerCase().replace(/\s+/g, '-')}`,
          name: e.name,
          aliases: e.aliases || [],
          kind: e.kind || 'lore',
          description: e.description || '',
          confidence: 1.0,
          tags: (e as any).tags || [e.kind || 'lore'],
          weight: (e as any).weight || 3,
          sourceEventSeq: (e as any).sourceEventSeq || currentEventSeq,
        }));

      // Apply Canonical Deduplication & Confidence Filtering (threshold >= 0.85)
      const mergeResult = FuzzyMatcherUtil.mergeIntoLedger(
        canonicalLedger,
        rawEntities,
        this.MIN_CONFIDENCE_THRESHOLD,
        currentEventSeq
      );

      // Convert ledger items to standard CodexEntry format while preserving custom properties
      const codexEntries = mergeResult.updatedLedger.map((c: any, idx) => ({
        ...c,
        id: c.id,
        name: c.name,
        aliases: c.aliases,
        shortName: c.aliases?.[0] || c.name,
        title: c.title || c.name,
        description: c.description,
        kind: c.kind,
        status: c.status,
        significance: c.significance,
        isQuestItem: c.isQuestItem,
        confidence: c.confidence,
        tags: c.tags || [c.kind],
        weight: c.weight,
        sourceEventSeq: c.sourceEventSeq || currentEventSeq,
      }));

      const totalConfidence = rawEntities.reduce((sum, item) => sum + (item.confidence_score ?? item.confidence ?? 0.9), 0);
      const avgConfidence = rawEntities.length > 0 ? totalConfidence / rawEntities.length : 0;

      const extractionReport = {
        extractionId: `ext-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        eventSeq: currentEventSeq || 1,
        timestamp: new Date().toISOString(),
        narrativeSnippet: narrative.length > 300 ? narrative.slice(0, 300) + '...' : narrative,
        minConfidenceThreshold: this.MIN_CONFIDENCE_THRESHOLD,
        rawCount: rawEntities.length,
        acceptedCount: mergeResult.newlyAddedCount,
        mergedCount: mergeResult.mergedCount,
        ignoredCount: mergeResult.filteredOutCount,
        averageConfidence: Math.round(avgConfidence * 100) / 100,
        items: mergeResult.auditItems || [],
        rawRelationships,
      };

      return {
        codexEntries,
        entities: mergeResult.updatedLedger,
        relationships: rawRelationships,
        mergedCount: mergeResult.mergedCount,
        newCount: mergeResult.newlyAddedCount,
        filteredCount: mergeResult.filteredOutCount,
        rawEntities,
        auditItems: mergeResult.auditItems || [],
        extractionReport,
      };
    } catch (err: any) {
      console.warn('Structured entity extraction failed:', err?.message);
      return {
        codexEntries: existingEntities.map(e => ({
          id: e.id || `codex-${e.name}`,
          name: e.name,
          title: e.name,
          description: e.description || '',
          kind: e.kind || 'lore',
          tags: [e.kind || 'lore'],
        })),
        entities: [],
        relationships: [],
        mergedCount: 0,
        newCount: 0,
        filteredCount: 0,
        rawEntities: [],
        auditItems: [],
        extractionReport: {
          extractionId: `ext-err-${Date.now().toString(36)}`,
          eventSeq: currentEventSeq || 1,
          timestamp: new Date().toISOString(),
          narrativeSnippet: narrative.length > 150 ? narrative.slice(0, 150) + '...' : narrative,
          minConfidenceThreshold: this.MIN_CONFIDENCE_THRESHOLD,
          rawCount: 0,
          acceptedCount: 0,
          mergedCount: 0,
          ignoredCount: 0,
          averageConfidence: 0,
          items: [],
          rawRelationships: [],
        },
      };
    }
  }

  /**
   * Backward-compatible extractCodex method:
   * Calls the structured entity extractor and returns the array of new/updated codex entries.
   */
  public static async extractCodex(
    narrative: string,
    existingNames: string[],
    apiKey: string,
    modelId?: string,
    currentEventSeq?: number,
    providerId: string = 'google'
  ): Promise<any[]> {
    const validNames = (existingNames || []).filter(name => name && typeof name === 'string' && name.trim().length > 0);
    const existingEntities = validNames.map(name => ({
      id: `codex-${name.toLowerCase().replace(/\s+/g, '-')}`,
      name,
      kind: 'lore',
      description: '',
    }));

    const result = await this.extractStructuredEntities(
      narrative,
      existingEntities,
      apiKey,
      modelId,
      currentEventSeq,
      providerId
    );

    // Return only newly added or updated entries
    const existingSet = new Set(validNames.map(n => FuzzyMatcherUtil.normalize(n)));
    return result.codexEntries.filter(e => !existingSet.has(FuzzyMatcherUtil.normalize(e.name)));
  }
}

