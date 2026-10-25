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

    // Prioritize up to 3 most relevant active NPCs (e.g. guide and immediate scene participants)
    // to keep token count compact, avoid quota exhaustion, and prevent JSON truncation
    const targetNpcs = activeNpcs.slice(0, 3);

    const carriedItems = (campaign.codexEntries || []).filter((e: any) => e.kind === 'item').slice(0, 5);
    const knownSkills = (campaign.codexEntries || []).filter((e: any) => e.kind === 'skill').slice(0, 4);
    const foundations = (campaign.codexEntries || []).filter((e: any) => e.kind === 'foundation').slice(0, 2);

    const playerGearStr = carriedItems.length > 0
      ? carriedItems.map((i: any) => `- ${i.name}: ${i.description || ''}`).join('\n')
      : 'Không có trang bị đáng chú ý';

    const playerSkillsStr = [...foundations, ...knownSkills].length > 0
      ? [...foundations, ...knownSkills].map((s: any) => `- [${s.kind}] ${s.name}: ${s.description || ''}`).join('\n')
      : 'Chưa có năng lực đặc thù';

    const npcsListStr = targetNpcs
      .map((n: any) => {
        const traits = n.personality?.traits || n.personality || {};
        const traitsStr = Object.entries(traits)
          .slice(0, 4)
          .map(([k, v]) => `${k}: ${v}`)
          .join(', ');
        const currentState = n.behaviorState || n.behaviorStateMachine?.currentState || 'IDLE_OBSERVING';
        return `[NPC ID: ${n.npcId}] Tên: ${n.npcName} | Loại: ${n.npcType} | Máy trạng thái: ${currentState} | Thể trạng: ${n.status} | Thiện cảm: ${n.relationship?.affection ?? n.affection ?? 50}/100, Tin cậy: ${n.relationship?.trust ?? n.trust ?? 50}/100 | Tính cách: {${traitsStr}}`;
      })
      .join('\n');

    const sceneContext = (campaign.sidebar?.sceneContext || {}) as any;

    const autonomousSystemInstruction = `Bạn là Lớp Trí Tuệ Nhân Tạo Tác Chiến Độc Lập & Phân Tích Cảm Xúc Trang Bị Chủ Thần (NPC Tactical Autonomous Layer).
Nhiệm vụ: Phân tích và trả về JSON array cho các NPC sau, bao gồm:
1. Máy Trạng Thái Hành Vi: 'behaviorState' ('IDLE_OBSERVING' | 'EXPLORING_SCAVENGING' | 'TACTICAL_COMBAT' | 'SUPPORTING_COVERING' | 'EVADING_DEFENSIVE' | 'AUTONOMOUS_AGENDA' | 'PANICKED_BREAKDOWN'), 'motivation', 'chosenAction', 'combatStrategyAdjustment', 'resourceRequest'.
2. Phân Tích Cảm Xúc Trang Bị ('shopSentimentAnalysis'): 'observedShopActivity', 'perceivedThreatTier', 'perceivedThreatScore' (0-100), 'dominantEquippedItem', 'sentimentStance', 'sentimentLabel', 'dialogueToneShift', 'specificDialogueReaction'.

BẮT BUỘC chỉ trả về 1 JSON array hợp lệ. Ngắn gọn, súc tích, không thêm markdown ngoài.`;

    const autonomousPrompt = `BỐI CẢNH HIỆN TẠI:
- Địa điểm: ${sceneContext.locationLabel || ''} (${sceneContext.locationDetail || ''})
- Thời gian: ${sceneContext.timeLabel || ''}
- Hành động của người chơi: "${playerAction}"

TRANG BỊ & NĂNG LỰC NGƯỜI CHƠI:
${playerGearStr}
${playerSkillsStr}

DANH SÁCH NPC CẦN PHÂN TÍCH:
${npcsListStr}

Trả về một JSON array gồm các đối tượng có cấu trúc:
[
  {
    "npcId": "ID NPC",
    "npcName": "Họ tên NPC",
    "behaviorState": "IDLE_OBSERVING | EXPLORING_SCAVENGING | TACTICAL_COMBAT | SUPPORTING_COVERING | EVADING_DEFENSIVE | AUTONOMOUS_AGENDA | PANICKED_BREAKDOWN",
    "motivation": "Mục tiêu chiến thuật ngắn gọn",
    "chosenAction": "Hành động cụ thể",
    "reactionToPlayerGear": "Phản ứng với trang bị của người chơi",
    "dialogueDelta": "Câu thoại trực tiếp của NPC",
    "combatStrategyAdjustment": "Điều chỉnh chiến thuật",
    "resourceRequest": "Đề xuất xin hỗ trợ nếu có",
    "shopSentimentAnalysis": {
      "observedShopActivity": "NONE | CATALOG_INQUIRY | RECENT_EXCHANGE | ACTIVE_DEPLOYMENT",
      "perceivedThreatTier": "MUNDANE | TACTICAL | SUPERNATURAL_HIGH | APEX_ANOMALY",
      "perceivedThreatScore": 50,
      "dominantEquippedItem": "Tên trang bị nổi bật",
      "sentimentStance": "NEUTRAL_PRAGMATIC | TACTICAL_REASSURANCE | AWE_AND_RELIANCE | GUARDED_SUSPICION | ALARMED_FEAR | ENVY_CONTENTION",
      "sentimentLabel": "Nhãn thái độ tiếng Việt",
      "dialogueToneShift": "Tông giọng",
      "specificDialogueReaction": "Câu thoại phản ứng đặc trưng"
    }
  }
]`;

    let responseText = '';
    try {
      responseText = await callAIProvider({
        providerId,
        modelId,
        apiKey,
        prompt: autonomousPrompt,
        systemInstruction: autonomousSystemInstruction,
        isJsonMode: true,
        temperature: 0.35,
        maxOutputTokens: 2048,
      });
    } catch (callErr: any) {
      console.warn('[NpcAutonomousAgentService] API call failed:', callErr?.message || callErr);
      return [];
    }

    try {
      const parsed = CommonJsonParser.parse<NpcAutonomousDecision[]>(responseText, { contextName: 'NpcAutonomousDecisions' });
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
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
