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

export interface ScenePresenceResult {
  isPlayerAlone: boolean;
  surroundingNpcs: any[];
  reason: string;
}

export class NpcAutonomousAgentService {
  /**
   * Re-reads recent narratives/memories, scene context, and player action to determine
   * whether the player is currently accompanied/surrounded by NPCs or isolated/alone in a room.
   */
  public static detectSurroundingNpcs(
    campaign: CampaignSnapshot,
    playerAction: string
  ): ScenePresenceResult {
    const rawNpcs = campaign.npcs || [];
    const aliveNpcs = rawNpcs.filter(
      (n: any) => n.status !== 'deceased' && n.status !== 'inactive' && n.status !== 'separated' && n.presentInScene !== false
    );

    if (aliveNpcs.length === 0) {
      return {
        isPlayerAlone: true,
        surroundingNpcs: [],
        reason: 'Không có NPC nào còn sống hoặc đang hoạt động trong phân cảnh hiện tại.'
      };
    }

    const sceneContext = (campaign.sidebar?.sceneContext || {}) as any;
    const locationLabel = String(sceneContext.locationLabel || '').toLowerCase();
    const locationDetail = String(sceneContext.locationDetail || '').toLowerCase();
    const place = String(sceneContext.place || '').toLowerCase();
    const combinedLocation = `${locationLabel} ${locationDetail} ${place}`;

    const actionText = String(playerAction || '').trim();
    const actionLower = actionText.toLowerCase();

    // Re-read recent memories / narrative history (last 1-3 turns)
    const recentNarratives = (campaign.narratives || []).slice(-3);
    const lastNarrative = recentNarratives[recentNarratives.length - 1];
    const lastNarrativeText = String(lastNarrative?.narrative || '').toLowerCase();
    const lastPlayerAction = String(lastNarrative?.playerAction || '').toLowerCase();
    const recentCombinedText = `${recentNarratives.map(n => n.narrative).join(' ')} ${actionText}`.toLowerCase();

    // 1. Solitary / Private Room Detection
    const solitaryRoomKeywords = [
      'phòng riêng', 'phòng cá nhân', 'buồng riêng', 'phòng ngủ',
      'phòng của tôi', 'phòng của mình', 'buồng ngủ', 'buồng kín',
      'buồng cách ly', 'phòng thiền', 'phòng tu luyện riêng', 'không gian riêng tư',
      'nhà vệ sinh', 'phòng tắm', 'buồng điều khiển cách ly', 'phòng tập riêng'
    ];
    const isLocationPrivateRoom = solitaryRoomKeywords.some(kw => combinedLocation.includes(kw));

    // 2. Memory / Narrative showing player entered room alone or retreated
    const enterPrivateRoomKeywords = [
      'về phòng riêng', 'vào phòng riêng', 'bước vào phòng riêng', 'trở về phòng của mình',
      'đóng cửa phòng', 'khóa trái cửa', 'khóa cửa lại', 'đóng chặt cửa',
      'quay về phòng riêng', 'về lại phòng cá nhân', 'vào căn phòng của mình',
      'căn phòng của mình', 'căn phòng riêng'
    ];
    const isMemoryEnteringPrivateRoom = enterPrivateRoomKeywords.some(
      kw => lastNarrativeText.includes(kw) || lastPlayerAction.includes(kw) || actionLower.includes(kw)
    );

    // 3. Explicit isolation phrases
    const solitaryPhrases = [
      'chỉ còn lại một mình', 'không có ai khác', 'không một bóng người',
      'ở một mình trong phòng', 'ngồi một mình trong phòng', 'ngồi thiền một mình',
      'không gian tĩnh lặng một mình', 'hoàn toàn riêng tư', 'cách biệt với bên ngoài',
      'một mình đối diện', 'một mình tĩnh tâm', 'tách khỏi tiểu đội'
    ];
    const isExplicitlyAlone = solitaryPhrases.some(
      kw => combinedLocation.includes(kw) || lastNarrativeText.includes(kw) || actionLower.includes(kw)
    );

    const isGodSpace = combinedLocation.includes('chủ thần') || combinedLocation.includes('không gian chủ thần');
    const hasPrivateRoomContext = isLocationPrivateRoom || isMemoryEnteringPrivateRoom || isExplicitlyAlone;

    // Check if player is explicitly inviting / summoning an NPC into the room
    const explicitSummonOrCall = [
      'gọi điện', 'liên lạc bộ đàm', 'bấm chuông', 'mời vào', 'mời', 'gõ cửa',
      'kêu vào', 'bước ra ngoài quảng trường', 'ra quảng trường'
    ];
    const isSummoningNpc = explicitSummonOrCall.some(kw => actionLower.includes(kw));

    if (hasPrivateRoomContext && !isSummoningNpc) {
      // Re-read memories: check if any NPC was explicitly described as being inside this room with the player in the last narrative
      const npcsInRoom = aliveNpcs.filter((npc: any) => {
        const name = String(npc.npcName || '').toLowerCase();
        if (!name || name.length < 2) return false;
        const insideRoomKeywords = [
          `${name} cùng vào`, `${name} bước vào phòng`, `${name} đang ở trong phòng`,
          `${name} ngồi cạnh`, `${name} đứng bên cạnh`, `${name} trong phòng`
        ];
        return insideRoomKeywords.some(kw => lastNarrativeText.includes(kw));
      });

      if (npcsInRoom.length === 0) {
        return {
          isPlayerAlone: true,
          surroundingNpcs: [],
          reason: 'Người chơi đang ở trong phòng riêng/không gian cá nhân một mình, không có NPC xung quanh.'
        };
      } else {
        return {
          isPlayerAlone: false,
          surroundingNpcs: npcsInRoom,
          reason: `Người chơi đang ở trong phòng cùng ${npcsInRoom.map((n: any) => n.npcName).join(', ')}.`
        };
      }
    }

    // 4. In Movie Worlds or Shared Areas:
    const solitaryActionWithoutNpc = [
      'một mình', 'tách đội', 'lẩn trốn một mình', 'ẩn nấp một mình'
    ];
    if (solitaryActionWithoutNpc.some(kw => actionLower.includes(kw)) && !aliveNpcs.some((n: any) => n.npcName && actionLower.includes(String(n.npcName).toLowerCase()))) {
      return {
        isPlayerAlone: true,
        surroundingNpcs: [],
        reason: 'Người chơi đang hành động đơn độc/tách biệt, không có NPC bên cạnh.'
      };
    }

    // Identify which living NPCs are actually co-located or actively in the immediate scene
    const coLocatedNpcs = aliveNpcs.filter((npc: any) => {
      const name = String(npc.npcName || '').toLowerCase();
      if (recentCombinedText.includes(name)) return true;
      if (npc.npcType === 'squad_teammate' && !isGodSpace) return true;
      if (isGodSpace && combinedLocation.includes('quảng trường')) return true;
      return false;
    });

    return {
      isPlayerAlone: coLocatedNpcs.length === 0,
      surroundingNpcs: coLocatedNpcs.length > 0 ? coLocatedNpcs : aliveNpcs.slice(0, 2),
      reason: coLocatedNpcs.length > 0
        ? `Nhận diện ${coLocatedNpcs.length} NPC có mặt tại hiện trường.`
        : 'Không phát hiện NPC nào hiện diện trong tầm quan sát trực tiếp.'
    };
  }

  /**
   * Generates autonomous decisions, independent behavior state transitions, and God System Shop
   * sentiment analysis & threat-calibrated dialogue reactions directly via AI response.
   */
  public static async executeDecisions(
    campaign: CampaignSnapshot,
    playerAction: string,
    providerId: string,
    modelId: string,
    apiKey: string,
    targetNpcsOverride?: any[]
  ): Promise<NpcAutonomousDecision[]> {
    const activeNpcs = targetNpcsOverride !== undefined
      ? targetNpcsOverride
      : (campaign.npcs || []).filter(
          (n: any) => n.status !== 'deceased' && n.status !== 'inactive' && n.status !== 'separated' && n.presentInScene !== false
        );

    if (activeNpcs.length === 0) {
      return [];
    }

    // Prioritize up to 2 most relevant active NPCs (e.g. guide and immediate scene participants)
    // to keep token count compact, avoid quota exhaustion, and prevent JSON truncation
    const targetNpcs = activeNpcs.slice(0, 2);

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

    const autonomousSystemInstruction = `Bạn là Lớp Trí Tuệ Nhân Tạo Tác Chiến Độc Lập, Đổi Mới Kỹ Năng & Phân Tích Cảm Xúc NPC Chủ Thần (NPC Tactical Autonomous Layer).
QUY TẮC BẮT BUỘC VỀ ĐỘC LẬP & PHÁT TRIỂN NĂNG LỰC CỦA NPC:
1. ĐỘC LẬP & TỰ CHỦ HOÀN TOÀN: NPC không phụ thuộc người chơi. Họ hành động theo tư duy sinh tồn, xuất thân, bối cảnh và thiên phú cá nhân.
2. ĐÁNH GIÁ LỰA CHỌN CƯỜNG HÓA & KỸ THUẬT: Mặc định NPC có thể chọn Huyết thống dị giới / Năng lực siêu nhiên; NGOẠI TRỪ khi NPC có thiên phú, bối cảnh hoặc chuyên môn đặc thù mà ở đó các Kỹ năng combat nhân loại, Võ thuật, Bắn súng tác chiến, Cơ khí công nghệ, hoặc Tinh thần kiên định mang lại HIỆU QUẢ THỰC CHIẾN CAO HƠN huyết thống dị giới cho build cá nhân -> Khi đó NPC BẮT BUỘC ưu tiên chọn Kỹ thuật nhân loại.
3. NGUYÊN TẮC SINH TỒN TUYỆT VỌNG: Khi chịu hoảng loạn, chấn thương tột độ hoặc độ Tin cậy/Thiện cảm sụt giảm nghiêm trọng (<25%), NPC hành động vì mục tiêu sống sót bằng mọi giá (bỏ rơi đồng đội, cự tuyệt mệnh lệnh mạo hiểm, cố thủ, thậm chí phản trắc nếu bị dồn vào đường cùng).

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

BẮT BUỘC trả về 1 JSON array (mỗi phần tử là 1 NPC):
[
  {
    "npcId": "ID NPC",
    "npcName": "Họ tên NPC",
    "behaviorState": "IDLE_OBSERVING",
    "motivation": "Mục tiêu chiến thuật sinh tồn",
    "chosenAction": "Hành động tự chủ cụ thể",
    "reactionToPlayerGear": "Phản ứng với trang bị của người chơi",
    "dialogueDelta": "Câu thoại trực tiếp của NPC",
    "combatStrategyAdjustment": "Điều chỉnh chiến thuật (ưu tiên kỹ thuật nhân loại)",
    "resourceRequest": "Đề xuất xin hỗ trợ nếu có",
    "shopSentimentAnalysis": {
      "observedShopActivity": "NONE",
      "perceivedThreatTier": "MUNDANE",
      "perceivedThreatScore": 50,
      "dominantEquippedItem": "Tên trang bị",
      "sentimentStance": "NEUTRAL_PRAGMATIC",
      "sentimentLabel": "Nhãn thái độ",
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
        maxOutputTokens: 4096,
      });
    } catch (callErr: any) {
      console.warn('[NpcAutonomousAgentService] API call failed, generating default fallback decisions:', callErr?.message || callErr);
      return targetNpcs.map(n => NpcAutonomousAgentService.getFallbackDecision(n));
    }

    try {
      const parsed = CommonJsonParser.parse<any>(responseText, { contextName: 'NpcAutonomousDecisions' });
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed as NpcAutonomousDecision[];
      }
      if (parsed && typeof parsed === 'object') {
        const potentialArray = (parsed as any).decisions || (parsed as any).npcs || (parsed as any).items || (parsed as any).results;
        if (Array.isArray(potentialArray)) {
          return potentialArray as NpcAutonomousDecision[];
        }
        if (parsed.npcId || parsed.chosenAction || parsed.dialogueDelta) {
          return [parsed as NpcAutonomousDecision];
        }
      }
      return targetNpcs.map(n => NpcAutonomousAgentService.getFallbackDecision(n));
    } catch (parseError) {
      console.warn('[NpcAutonomousAgentService] Failed to parse decisions JSON, returning default fallback decisions:', parseError);
      return targetNpcs.map(n => NpcAutonomousAgentService.getFallbackDecision(n));
    }
  }

  /**
   * Generates default robust fallback decision object for an NPC when AI model call is unavailable or fails.
   */
  public static getFallbackDecision(npc: any): NpcAutonomousDecision {
    const name = npc?.npcName || 'Đồng đội';
    const trust = npc?.relationship?.trust ?? npc?.trust ?? 50;
    const isLowTrust = trust < 30;

    return {
      npcId: npc?.npcId || 'unknown_npc',
      npcName: name,
      behaviorState: isLowTrust ? 'EVADING_DEFENSIVE' : 'IDLE_OBSERVING',
      motivation: isLowTrust ? 'Cảnh giác tự vệ và tìm lối thoát an toàn cho bản thân.' : 'Quan sát môi trường xung quanh và tự điều chỉnh tư thế tác chiến.',
      chosenAction: isLowTrust ? `${name} lùi lại một bước, tay nắm chặt vũ khí đề phòng biến cố.` : `${name} bình tĩnh cảnh giới, tự túc kiểm tra lại trang bị cá nhân.`,
      reactionToPlayerGear: 'Quan sát bình tĩnh.',
      dialogueDelta: '',
      combatStrategyAdjustment: 'ƯU TIÊN KỸ THUẬT CỦA CON NGƯỜI: Duy trì thế thủ, tận dụng vật cản dã chiến và duy trì nhịp thở.',
      resourceRequest: '',
      shopSentimentAnalysis: {
        observedShopActivity: 'NONE',
        perceivedThreatTier: 'MUNDANE',
        perceivedThreatScore: 50,
        dominantEquippedItem: 'Trang bị dã chiến tiêu chuẩn',
        sentimentStance: 'NEUTRAL_PRAGMATIC',
        sentimentLabel: 'Bình Thản & Thực Tế',
        dialogueToneShift: 'Điềm tĩnh',
        specificDialogueReaction: 'Duy trì nhịp di chuyển tiêu chuẩn.'
      }
    };
  }
}
