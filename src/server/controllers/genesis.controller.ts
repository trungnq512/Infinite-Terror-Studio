import { CommonJsonParser } from '../utils/common-json-parser.util.js';
import { callAIProvider } from '../services/ai-provider-runner.service.js';
import { NPCUtil } from '../../app/core/models/NPC.js';
import { SkillEngineService } from '../../app/core/skill-engine/skill-engine.service.js';
import { StoryParserUtil } from '../../app/core/utils/story-parser.util.js';
import { CapabilityInferenceStrategy } from '../../app/core/skill-engine/strategies/inference-handler.strategy.js';

export class GenesisController {
  static async initializeCampaign(character: any, apiKey: string, modelId: string, isHellMode: boolean, writingStyle: string, providerId: string, clientRagResult?: any) {
    // Basic implementation for initialization from scratch
    const campaignId = `camp_${Date.now()}`;
    return this.initializeGodSpace(character, 1000, {}, [], apiKey, modelId, providerId);
  }

  static async initializeGodSpace(character: any, rewardPoints: number, sidePlots: any, teammates: any[], apiKey: string, modelId: string, providerId: string) {
    const campaignId = `camp_${Date.now()}`;
    const now = new Date().toISOString();

    const formattedSideplots = Object.entries(sidePlots || { F: 0, D: 0, C: 0, B: 0, A: 0, S: 0, SS: 0, SSS: 0 })
      .filter(([_, count]) => Number(count) > 0)
      .map(([rank, count]) => `${count} Chi tiết phụ tuyến Cấp ${rank}`)
      .join(', ') || 'Không có';

    let openingNarrative = '';
    let openingAnnouncement = '';

    try {
      const promptText = `Hãy viết một đoạn dẫn nhập (narrative) và một lời thông báo từ Chủ Thần (lordGodAnnouncement) cho nhân vật sau khi vừa hoàn tất Phim 1 (Resident Evil 1 - The Hive) và trở về Không Gian Chủ Thần (God Space).

Thông tin nhân vật:
- Tên: ${character.name}
- Nghề nghiệp: ${character.occupation}
- Tài sản: ${rewardPoints} Điểm thưởng, ${formattedSideplots}
- Đồng đội: ${teammates.length} người.

Yêu cầu QUAN TRỌNG:
1. Quy tắc Thế giới: Ở Không Gian Chủ Thần, KHÔNG CÓ NHIỆM VỤ NÀO ĐƯỢC GIAO. Chỉ có thời gian 10 ngày nghỉ ngơi và chuẩn bị trước khi bắt đầu truyền tống vào bộ phim kinh dị tiếp theo. Đoạn văn BẮT BUỘC phải nhắc đến việc sinh tồn viên có 10 ngày để đổi thưởng và chuẩn bị.
2. Thuật ngữ: TUYỆT ĐỐI CHỈ DÙNG từ "Điểm thưởng" và "Chi tiết phụ tuyến". NGHIÊM CẤM dùng các từ như "PT", "Thẻ mở rộng", "Thẻ nâng cấp", "Thẻ biến số", "Bia biến số".
3. Narrative: Mô tả cảm giác khi được chữa lành bởi ánh sáng từ Quả Cầu Chủ Thần (God Sphere), không khí lạnh lẽo nhưng an toàn của quảng trường đá trắng. Nhấn mạnh sự rực rỡ và uy nghiêm của Quả Cầu Chủ Thần lơ lửng trên không. Nhắc nhở về thời hạn 10 ngày đếm ngược.
4. LordGodAnnouncement: Một thông báo lạnh lùng, uy nghiêm của Chủ Thần về việc hoàn tất kết toán Phim 1, nhắc nhở về việc đổi thưởng và thông báo thời hạn 10 ngày. Ví dụ: "[Thông báo Chủ Thần: Hoàn tất kết toán Phim 1. Thời gian chuẩn bị: 10 ngày. Hãy đổi thưởng tại Quả Cầu Chủ Thần.]"
Trả về JSON: { "narrative": "...", "lordGodAnnouncement": "..." }`;

      const response = await callAIProvider({
        providerId,
        modelId,
        apiKey,
        systemInstruction: 'Bạn là người dẫn truyện (Game Master) của thế giới Vô Hạn Khủng Bố. Hãy viết theo phong cách lạnh lùng, kịch tính, mang đậm chất sinh tồn.',
        prompt: promptText,
        isJsonMode: true,
      });

      const parsed = CommonJsonParser.parse(response, { contextName: 'Genesis Opening AI' });
      openingNarrative = parsed.narrative;
      openingAnnouncement = parsed.lordGodAnnouncement;
    } catch (err) {
      console.warn('[GenesisController] AI God Space opening generation failed, using fallback:', err);
    }

    if (!openingNarrative) {
      openingNarrative = `[00:00:00] ▶ CHỦ THẦN / GOD SYSTEM: Hoàn tất kết toán Phim 1. Toàn bộ sinh tồn viên đã được đưa về Không Gian Chủ Thần. Ánh sáng vàng kim hạ xuống chữa lành mọi vết thương cho ${character.name}. Bắt đầu đếm ngược 10 ngày cho bộ phim kinh dị tiếp theo.`;
      openingAnnouncement = `[Thông báo Chủ Thần: Hoàn tất kết toán Phim 1. Tài sản hiện có: ${rewardPoints} Điểm thưởng. Thời gian chuẩn bị: 10 ngày. Hãy đổi thưởng tại Quả Cầu Chủ Thần.]`;
    }

    const starterItems: any[] = [];
    if (character.basicItems) {
      character.basicItems.split(',').map((it: string) => it.trim()).filter(Boolean).forEach((item: string, idx: number) => {
        const formatted = StoryParserUtil.formatItem(item);
        starterItems.push({
          id: `item-start-${idx}`,
          name: formatted.name,
          title: formatted.title,
          description: formatted.description,
          kind: 'item',
          tags: ['starter-item'],
        });
      });
    }

    const inferredCapabilities = await SkillEngineService.inferStartingSkills({
      name: character.name || 'Người chơi',
      age: Number(character.age) || 25,
      occupation: character.occupation || 'Tự do',
      background: character.background || '',
      bgOrigin: character.bgOrigin,
      bgPersonality: character.bgPersonality,
      bgTurningPoint: character.bgTurningPoint,
      humanTalents: character.humanTalents,
      basicItems: character.basicItems,
      attributes: character.attributes || { intelligence: 20, mentalForce: 20, neuralReflex: 20, muscleStrength: 20, cellVitality: 20, immunity: 20 },
    }, async (context) => {
      try {
        const promptText = `Phân tích hồ sơ và suy luận Candidate Capability Phase 1:
Nhân vật: ${context.name}, ${context.age} tuổi, nghề nghiệp: ${context.occupation}.
Tài năng: ${context.humanTalents || 'Không có'}.
Mục tiêu: Tạo danh sách các năng lực sinh tồn thực tế, chuyên nghiệp, không ma thuật. Kết hợp các tài năng liên quan thành 1 kỹ năng sâu sắc.`;

        const systemPrompt = `Bạn là hệ thống AI phân tích năng lực của Chủ Thần. 
Hãy phân tích Nghề nghiệp và Tài năng của nhân vật để suy luận ra các kỹ năng sinh tồn thực tế (Phase 1 Human).
QUY TẮC:
- Kết hợp các tài năng trùng lặp hoặc liên quan thành 1 kỹ năng chuyên sâu.
- Đặt tên chuyên nghiệp (ví dụ: "Nghiệp vụ Y tế" thay vì "Biết sơ cứu").
- Tuyệt đối không dùng fallback "Quan sát".
- Định dạng JSON Array các CandidateCapability.`;

        const response = await callAIProvider({
          providerId,
          modelId,
          apiKey,
          systemInstruction: systemPrompt,
          prompt: promptText,
          isJsonMode: true,
        });

        const parsed = CommonJsonParser.parse(response, { contextName: 'Capability AI' });
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch (err) {
        console.warn('[GenesisController] Capability AI failed:', err);
      }
      return CapabilityInferenceStrategy.inferCandidateCapabilities(context);
    });

    const starterSkills = SkillEngineService.toUiSkillModelList(inferredCapabilities).map((s, idx) => ({
      id: `skill-start-${idx}`,
      name: s.name,
      title: s.name,
      description: s.description,
      category: s.category,
      kind: 'skill',
      tags: ['starter-skill', s.category],
    }));

    const normalizedTeammates = (teammates || []).map((t: any, idx: number) => {
      const rawNpc = {
        npcId: t.npcId || `squad_${idx + 1}`,
        npcName: t.npcName || `Đồng đội ${idx + 1}`,
        npcType: 'squad_teammate',
        trust: t.trust || 60,
        affection: t.affection || 60,
        respect: t.respect || 60,
        relationship: { affection: t.affection || 60, trust: t.trust || 60, respect: t.respect || 60, attraction: 20, familiarity: 40, resentment: 0 },
        description: t.description || 'Đồng đội sinh tồn.',
        skills: Array.isArray(t.skills) ? t.skills : [],
        equipment: Array.isArray(t.equipment) ? t.equipment : [],
        archetype: t.archetype || 'Tân binh sinh tồn',
        status: t.status || 'active',
      };
      return NPCUtil.normalizeNPC(rawNpc, 'squad_teammate');
    });

    const initialCodexEntries = [
      { id: 'codex_god_sphere', name: 'Quả Cầu Chủ Thần', title: 'Quả Cầu Chủ Thần', description: 'Thành phần cốt lõi của Không Gian Chủ Thần.', kind: 'concept', tags: ['Chủ Thần'] },
      { id: 'codex_god_space', name: 'Không Gian Chủ Thần', title: 'Không Gian Chủ Thần', description: 'Nơi sinh tồn viên nghỉ ngơi.', kind: 'location', tags: ['An Toàn'] },
      ...starterItems,
      ...starterSkills
    ];

    return {
      id: campaignId,
      name: `[God Space] ${character.name || 'Người chơi'}`,
      status: 'active',
      eventSeq: 1,
      sidebar: {
        eventSeq: 1,
        sceneContext: { timeLabel: 'Nghỉ ngơi', locationLabel: 'Không gian Chủ Thần', locationDetail: 'Quảng trường đá trắng', updatedEventSeq: 1 },
        character: { name: character.name || 'Người chơi', publicIdentity: character.occupation || 'Sinh tồn viên', fatigue: { current: 100, max: 100 }, fatigueState: { level: 'rested', score: 0 }, badStatuses: [] },
        attributes: {
          intelligence: { base: 20, current: 20 },
          mentalForce: { base: 20, current: 20 },
          neuralReflex: { base: 20, current: 20 },
          muscleStrength: { base: 20, current: 20 },
          cellVitality: { base: 20, current: 20 },
          immunity: { base: 20, current: 20 },
          conditioning: { base: 1.0, current: 1.0 }
        },
        assets: { rewardPoints: Number(rewardPoints) || 0, sidePlotDetails: sidePlots || {}, lastUpdatedEventSeq: 1 },
        skillsSummary: { knownCount: starterSkills.length, lastRefreshedEventSeq: 1 },
        statusSummary: { mentalState: { label: 'Tỉnh táo' }, bodyState: { label: 'Khỏe mạnh' }, activeIssueCount: 0 },
        inventorySummary: { carriedCount: starterItems.length, lastUpdatedEventSeq: 1 },
        codexSummary: { entryCount: initialCodexEntries.length, lastOptimizedAt: now },
        npcSummary: { squadCount: normalizedTeammates.length, nativeCount: 0, lastUpdatedEventSeq: 1 },
      },
      narratives: [{ eventSeq: 1, narrative: openingNarrative, lordGodAnnouncement: openingAnnouncement, createdAt: now }],
      missions: [],
      codexEntries: initialCodexEntries,
      npcs: normalizedTeammates,
    };
  }
}
