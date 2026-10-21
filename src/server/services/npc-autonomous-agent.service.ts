import { callAIProvider } from './ai-provider-runner.service.js';
import { CommonJsonParser } from '../utils/common-json-parser.util.js';
import { CampaignSnapshot } from '../../types.js';
import {
  NpcBehaviorState,
  GodShopSentimentAnalysis,
} from '../../app/core/models/NPC.js';

export interface NpcAutonomousDecision {
  npcId: string;
  npcName: string;
  behaviorState?: NpcBehaviorState;
  motivation: string;
  chosenAction: string;
  reactionToPlayerGear: string;
  dialogueDelta: string;
  combatStrategyAdjustment: string;
  resourceRequest: string;
  shopSentimentAnalysis?: GodShopSentimentAnalysis;
}

export class NpcAutonomousAgentService {
  /**
   * Generates autonomous decisions, independent behavior state transitions, and God System Shop
   * sentiment analysis & threat-calibrated dialogue reactions directly via AI response.
   */
  public static async executeDecisions(
    campaign: CampaignSnapshot,
    playerAction: string,
    providerId: string,
    modelId: string,
    apiKey: string
  ): Promise<NpcAutonomousDecision[]> {
    const activeNpcs = (campaign.npcs || []).filter(
      (n: any) => n.status !== 'deceased' && n.status !== 'inactive'
    );

    if (activeNpcs.length === 0) {
      return [];
    }

    const carriedItems = (campaign.codexEntries || []).filter((e: any) => e.kind === 'item');
    const knownSkills = (campaign.codexEntries || []).filter((e: any) => e.kind === 'skill');
    const foundations = (campaign.codexEntries || []).filter((e: any) => e.kind === 'foundation');

    const playerGearStr = carriedItems
      .map((i: any) => `- ${i.name}: ${i.description || ''}`)
      .join('\n');

    const playerSkillsStr = [...foundations, ...knownSkills]
      .map((s: any) => `- [${s.kind}] ${s.name}: ${s.description || ''}`)
      .join('\n');

    const npcsListStr = activeNpcs
      .map((n: any) => {
        const traits = n.personality?.traits || n.personality || {};
        const traitsStr = Object.entries(traits)
          .map(([k, v]) => `${k}: ${v}`)
          .join(', ');
        const currentState = n.behaviorState || n.behaviorStateMachine?.currentState || '';
        return `[NPC ID: ${n.npcId}] Tên: ${n.npcName} | Loại: ${n.npcType} | Máy trạng thái hiện tại: ${currentState} | Tâm lý: ${n.psychologicalState || ''} | Thể trạng: ${n.status} | Quan hệ: Thiện cảm ${n.relationship?.affection ?? n.affection}/100, Tin cậy ${n.relationship?.trust ?? n.trust}/100, Kính trọng ${n.relationship?.respect ?? 50}/100, Oán hận ${n.relationship?.resentment ?? 0}/100 | Tính cách: {${traitsStr}}`;
      })
      .join('\n');

    const sceneContext = (campaign.sidebar?.sceneContext || {}) as any;

    const autonomousSystemInstruction = `Bạn là Lớp Trí Tuệ Nhân Tạo Tác Chiến Độc Lập & Phân Tích Cảm Xúc Trang Bị Chủ Thần (Advanced NPC Tactical Autonomous & God Shop Sentiment Analysis Layer) của hệ thống Thế Giới Vô Hạn.
Nhiệm vụ của bạn là phân tích và trả về JSON đầy đủ cho toàn bộ NPC đang hoạt động, bao gồm:
1. Máy Trạng Thái Hành Vi Độc Lập (Independent Behavior State Machine): Chọn đúng 'behaviorState' ('IDLE_OBSERVING' | 'EXPLORING_SCAVENGING' | 'TACTICAL_COMBAT' | 'SUPPORTING_COVERING' | 'EVADING_DEFENSIVE' | 'AUTONOMOUS_AGENDA' | 'PANICKED_BREAKDOWN'), 'motivation', 'chosenAction', 'combatStrategyAdjustment', và 'resourceRequest'.
2. Lớp Phân Tích Cảm Xúc & Đánh Giá Mức Độ Đe Dọa Trang Bị Chủ Thần (God System Shop Sentiment Analysis Layer - 'shopSentimentAnalysis'):
   - Quan sát hoạt động liên quan đến Chủ Thần Shop của người chơi ('observedShopActivity': 'NONE' | 'CATALOG_INQUIRY' | 'RECENT_EXCHANGE' | 'ACTIVE_DEPLOYMENT').
   - Đánh giá mức độ đe dọa cảm nhận được của trang bị/huyết thống/kỹ năng người chơi đang mang ('perceivedThreatTier': 'MUNDANE' | 'TACTICAL' | 'SUPERNATURAL_HIGH' | 'APEX_ANOMALY' và 'perceivedThreatScore' từ 0-100, cùng 'dominantEquippedItem').
   - Xác định thái độ cảm xúc ('sentimentStance': 'NEUTRAL_PRAGMATIC' | 'TACTICAL_REASSURANCE' | 'AWE_AND_RELIANCE' | 'GUARDED_SUSPICION' | 'ALARMED_FEAR' | 'ENVY_CONTENTION') và nhãn cảm xúc ('sentimentLabel').
   - Tạo sự thay đổi tông giọng ('dialogueToneShift') và lời thoại phản ứng đặc trưng ('specificDialogueReaction' & 'dialogueDelta') tương ứng với cấp độ đe dọa của trang bị và bản chất NPC:
     * Đồng đội Luân Hồi (squad_teammate / SamsaraTeamNPC): Hiểu rõ quy tắc Chủ Thần. Trước trang bị cấp cao ('SUPERNATURAL_HIGH' / 'APEX_ANOMALY'), họ phản ứng bằng sự nể phục/phó thác hỏa lực (nếu tin cậy cao), ghen tị/nghi kỵ (nếu oán hận/nghi ngờ cao), hoặc cảnh báo về quy luật Chủ Thần tự động nâng cấp độ khó kịch bản (difficulty scaling) và phản phệ quy luật vật lý.
     * NPC Bản Địa (native_npc / ScenarioNPC): Hoàn toàn không biết Chủ Thần. Trước vũ khí quân dụng ('TACTICAL') thì tin cậy hoặc dè chừng thực tế; trước trang bị/năng lực dị giới ('SUPERNATURAL_HIGH' / 'APEX_ANOMALY') thì bàng hoàng, chấn động nhận thức, hoảng sợ hoặc chất vấn nguồn gốc siêu nhiên vượt ngoài định luật vật lý.

BẮT BUỘC trả về đầy đủ mọi trường trong JSON array cho từng NPC, tuyệt đối không bỏ trống trường nào.`;

    const autonomousPrompt = `BỐI CẢNH HIỆN TẠI:
- Địa điểm: ${sceneContext.locationLabel || ''} (${sceneContext.locationDetail || ''})
- Thời gian: ${sceneContext.timeLabel || ''}
- Hành động của người chơi: "${playerAction}"

TRANG BỊ NGƯỜI CHƠI ĐANG SỞ HỮU TRONG TÚI ĐỒ (GOD SHOP / EQUIPPED ITEMS):
${playerGearStr}

NĂNG LỰC / HUYẾT THỐNG NGƯỜI CHƠI (GOD SHOP POWERS & FOUNDATIONS):
${playerSkillsStr}

DANH SÁCH NPC ĐANG HOẠT ĐỘNG:
${npcsListStr}

YÊU CẦU CHI TIẾT: Trả về một JSON array gồm các đối tượng có cấu trúc chính xác như sau cho toàn bộ các NPC đang hoạt động:
[
  {
    "npcId": "ID của NPC",
    "npcName": "Họ tên thật đầy đủ của NPC",
    "behaviorState": "IDLE_OBSERVING | EXPLORING_SCAVENGING | TACTICAL_COMBAT | SUPPORTING_COVERING | EVADING_DEFENSIVE | AUTONOMOUS_AGENDA | PANICKED_BREAKDOWN",
    "motivation": "Mục tiêu chiến thuật hoặc động cơ sinh tồn tự chủ của họ ở lượt này",
    "chosenAction": "Hành động cụ thể họ chủ động thực hiện trong phân cảnh",
    "reactionToPlayerGear": "Phân tích tâm lý/cảm xúc của NPC khi quan sát hoạt động God Shop và mức độ đe dọa từ trang bị của người chơi",
    "dialogueDelta": "Câu thoại trực tiếp của NPC phản ứng đúng với cấp độ đe dọa (MUNDANE / TACTICAL / SUPERNATURAL_HIGH / APEX_ANOMALY) của vật phẩm người chơi đang trang bị",
    "combatStrategyAdjustment": "Sự thay đổi chiến thuật chiến đấu thích ứng với uy lực trang bị người chơi",
    "resourceRequest": "Lời đề xuất xin chia sẻ vật phẩm cụ thể từ túi đồ người chơi (nếu có)",
    "shopSentimentAnalysis": {
      "observedShopActivity": "NONE | CATALOG_INQUIRY | RECENT_EXCHANGE | ACTIVE_DEPLOYMENT",
      "perceivedThreatTier": "MUNDANE | TACTICAL | SUPERNATURAL_HIGH | APEX_ANOMALY",
      "perceivedThreatScore": 50,
      "dominantEquippedItem": "Tên trang bị/năng lực gây chú ý nhất",
      "sentimentStance": "NEUTRAL_PRAGMATIC | TACTICAL_REASSURANCE | AWE_AND_RELIANCE | GUARDED_SUSPICION | ALARMED_FEAR | ENVY_CONTENTION",
      "sentimentLabel": "Nhãn thái độ cảm xúc bằng tiếng Việt",
      "dialogueToneShift": "Mô tả sự thay đổi tông giọng và thái độ phát ngôn dựa trên mức độ đe dọa của trang bị",
      "specificDialogueReaction": "Câu thoại phản ứng đặc trưng đối với trang bị/hoạt động Chủ Thần của người chơi"
    }
  }
]

BẮT BUỘC chỉ trả về duy nhất mảng JSON hợp lệ, không bọc markdown \`\`\`json, không thêm chữ tự do giải thích ngoài.`;

    const responseText = await callAIProvider({
      providerId,
      modelId,
      apiKey,
      prompt: autonomousPrompt,
      systemInstruction: autonomousSystemInstruction,
      isJsonMode: true,
      temperature: 0.35,
      maxOutputTokens: 6000,
    });

    try {
      const parsed = CommonJsonParser.parse<NpcAutonomousDecision[]>(responseText, []);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
      // If parsed was an object with a decisions or results array property:
      if (parsed && typeof parsed === 'object') {
        const potentialArray = (parsed as any).decisions || (parsed as any).npcs || (parsed as any).items;
        if (Array.isArray(potentialArray)) {
          return potentialArray as NpcAutonomousDecision[];
        }
      }
      return Array.isArray(parsed) ? (parsed as NpcAutonomousDecision[]) : [];
    } catch (parseError) {
      console.warn('[NpcAutonomousAgentService] Failed to parse decisions JSON, returning empty decisions list:', parseError);
      return [];
    }
  }
}
