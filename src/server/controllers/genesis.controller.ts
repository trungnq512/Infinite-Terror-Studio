import { CharacterSetupFormValue } from '../../types.js';
import { SquadPipelineService } from '../services/squad-pipeline.service.js';
import { PromptBuilderService } from '../services/prompt-builder.service.js';
import { NARRATIVE_WRITER_SYSTEM_PROMPT } from '../prompts/prompt-templates.js';
import { TimeFormatterUtil } from '../../app/core/utils/time-formatter.util.js';
import { NarrativeSanitizerUtil } from '../../app/core/utils/narrative-sanitizer.util.js';
import { CommonJsonParser } from '../utils/common-json-parser.util.js';
import { StoryParserUtil } from '../../app/core/utils/story-parser.util.js';
import { SkillUtil, SkillEngineService } from '../../app/core/models/Skill.js';
import { NPCUtil } from '../../app/core/models/NPC.js';
import { callAIProvider } from '../services/ai-provider-runner.service.js';
import { MissionUtil } from '../../app/core/models/mission.js';
import { GenesisRagService } from '../services/genesis-rag.service.js';
import { DifficultyEngineService } from '../services/difficulty-engine.service.js';
import { GenesisModelParser, GenesisSimulationResponseModel } from '../models/genesis.models.js';
import { CharacterProfileUtil, NewbieEntityModel } from '../models/character-profile.models.js';

export class GenesisController {
  public static async initializeCampaign(
    character: CharacterSetupFormValue,
    apiKey: string,
    modelId: string,
    isHellMode: boolean = false,
    writingStyle: string = 'creative_free',
    providerId: string = 'google',
    clientRagResult?: any
  ): Promise<any> {
    // Step 0: RAG Context Retrieval using Agentic GraphRAG (hybrid)
    const ragStrategy = 'hybrid';
    const ragResult = clientRagResult || await GenesisRagService.retrieveGenesisContext(
      character,
      apiKey,
      ragStrategy,
      isHellMode,
      writingStyle
    );

    console.log(
      `[GenesisController] RAG Retrieval complete. Strategy: ${ragStrategy}, Selected chunks: ${ragResult.selectedChunks.length}, Tokens: ${ragResult.telemetry.tokenEstimate}, Graph hops: ${ragResult.telemetry.graphHops}`
    );

    // Step 1: Run Simulation Prompt (Pass 1) with RAG Knowledge
    const simPrompt = PromptBuilderService.buildGenesisSimulationPrompt(
      character,
      isHellMode,
      writingStyle,
      undefined,
      ragResult.simulationPromptBlock
    );
    const simText = await callAIProvider({
      providerId,
      modelId,
      apiKey,
      prompt: simPrompt,
      isJsonMode: true,
      temperature: 0.7,
    });

    const parsedRaw = CommonJsonParser.parse(simText, { contextName: 'Genesis Simulation' });
    const genesisData: GenesisSimulationResponseModel = this.normalizeGenesisData(parsedRaw);

    // Combine World Name and Release Year for display
    const worldDisplayTitle = genesisData.scenario.releaseYear 
      ? `${genesisData.scenario.worldName} (${genesisData.scenario.releaseYear})`
      : genesisData.scenario.worldName;

    // Step 2: Sanitize Squad & Guider
    SquadPipelineService.sanitizeGuideName(genesisData.scenario as any);
    genesisData.newbies = (SquadPipelineService.sanitizeNewbies(genesisData.newbies) as unknown) as NewbieEntityModel[];

    // Step 3: Run Single-Phase Narrative Writer (Pass 2)
    const initialTimeLabel = TimeFormatterUtil.formatStandardGameTime(0);
    const writerPrompt = PromptBuilderService.buildSinglePhaseWriterPrompt(
      character,
      genesisData.scenario,
      genesisData.missions[0],
      initialTimeLabel,
      genesisData,
      writingStyle,
      'non_18_plus',
      PromptBuilderService.EMPTY_APPROVED_STATE_PATCH,
      ragResult.openingWriterFacts
    );

    const writerText = await callAIProvider({
      providerId,
      modelId,
      apiKey,
      systemInstruction: PromptBuilderService.getWriterSystemInstruction(),
      prompt: writerPrompt,
      isJsonMode: true,
      temperature: 0.85,
    });

    const writerResult = CommonJsonParser.parse(writerText, { contextName: 'Genesis Writer' });

    const openingNarrative = NarrativeSanitizerUtil.sanitizeProse(writerResult.narrative || '');
    if (!openingNarrative) {
      throw new Error("AI response was missing valid 'narrative' prose.");
    }
    const openingAnnouncement = writerResult.godSystemAnnouncement || null;
    const campaignId = `cmp-${Math.random().toString(36).slice(2, 10)}`;
    const now = new Date().toISOString();

    // Parse starting basic items with detailed formatting (title, description, source, usage)
    const starterItems: any[] = [];
    if (character.basicItems) {
      character.basicItems.split(',').map((it: string) => it.trim()).filter(Boolean).forEach((item, idx) => {
        const formatted = StoryParserUtil.formatItem(item);
        starterItems.push({
          id: `item-start-${idx}`,
          name: formatted.name,
          title: formatted.title,
          description: formatted.description,
          source: formatted.source,
          usageInstructions: formatted.usageInstructions,
          kind: 'item',
          tags: ['starter-item'],
        });
      });
    }

    // Infer starting skills using SkillEngineService (Phase 1 Human Capability Boundary)
    const inferredCapabilities = SkillEngineService.inferStartingSkills({
      name: character.name,
      age: Number(character.age) || 25,
      occupation: character.occupation,
      background: character.background,
      bgOrigin: character.bgOrigin,
      bgPersonality: character.bgPersonality,
      bgTurningPoint: character.bgTurningPoint,
      humanTalents: character.humanTalents,
      basicItems: character.basicItems,
      clothing: character.clothing,
      attributes: genesisData.attributes,
    });

    const starterSkills: any[] = [];
    const uiInferredSkills = SkillEngineService.toUiSkillModelList(inferredCapabilities);

    uiInferredSkills.forEach((uiSkill, idx) => {
      starterSkills.push({
        id: `skill-start-${idx}`,
        name: uiSkill.name,
        title: uiSkill.name,
        description: uiSkill.description,
        category: uiSkill.category,
        rarity: uiSkill.rarity,
        kind: 'skill',
        tags: ['starter-skill', uiSkill.category, ...(uiSkill.tags || [])],
      });
    });

    // Also validate any direct AI-generated skills from raw model response against Human Capability Boundary
    const aiSkills = Array.isArray(genesisData.skills) ? genesisData.skills : [];
    if (aiSkills.length > 0) {
      aiSkills.forEach((rawSkill: any, idx: number) => {
        const normalized = SkillUtil.normalizeSkill(rawSkill);
        const exists = starterSkills.some((s) => s.name.toLowerCase() === normalized.name.toLowerCase());
        if (!exists) {
          starterSkills.push({
            id: `skill-start-ai-${idx}`,
            name: normalized.name,
            title: normalized.name,
            description: normalized.description,
            category: normalized.category,
            rarity: normalized.rarity,
            kind: 'skill',
            tags: ['starter-skill', normalized.category],
          });
        }
      });
    }

    // Calculate Max Fatigue based on pipeline utility
    const calculatedMaxFatigue = StoryParserUtil.calculateMaxFatigue(
      {
        cellVitality: genesisData.attributes?.cellVitality || 20,
        muscleStrength: genesisData.attributes?.muscleStrength || 20,
        mentalForce: genesisData.attributes?.mentalForce || 20
      },
      starterSkills
    );
    const initialCurrentFatigue = calculatedMaxFatigue; // Fatigue must be 100% at the beginning (current = max)

    const initialCodexEntries = [
      {
        id: 'c-1',
        name: worldDisplayTitle,
        title: worldDisplayTitle,
        description: genesisData.scenario?.context || 'Bối cảnh phim',
        kind: 'world',
        tags: ['world'],
      },
      {
        id: 'c-2',
        name: genesisData.scenario?.guideName || 'Người dẫn nhập',
        title: genesisData.scenario?.guideName || 'Người dẫn nhập',
        description: genesisData.scenario?.guideDesc || 'Mô tả người dẫn nhập',
        kind: 'npc',
        tags: ['guide'],
      },
      ...starterItems,
      ...starterSkills
    ];

    // Build initial unified NPCs (Squad Teammates & Native NPCs)
    const initialNpcs: any[] = [];

    // 0. The Guide / Veteran Teammate (Người dẫn nhập / Cựu binh) as an official squad teammate
    const squadGuideName = genesisData.scenario?.guideName || 'Người đàn ông sẹo';
    const squadGuideDesc = genesisData.scenario?.guideDesc || 'Cựu thành viên đã sống sót qua các thế giới phim trước, mang tâm lý cảnh giác cao độ và khát vọng sinh tồn mãnh liệt.';
    initialNpcs.push(NPCUtil.normalizeNPC({
      npcId: 'squad_1',
      npcName: squadGuideName,
      npcType: 'squad_teammate',
      trust: 60,
      affection: 50,
      description: squadGuideDesc,
      skills: ['Giải mã kịch bản', 'Chiến thuật sinh tồn', 'Sơ cứu chiến trường', 'Khóa gen tầng 1'],
      archetype: 'Người dẫn đường',
      psychologicalState: 'Cảnh giác cao độ',
      status: 'active',
      equipment: ['Súng lục bán tự động', 'Hộp cứu thương Chủ Thần'],
    }, 'squad_teammate'));

    // 1. Squad Teammates from genesisData.newbies (Preserves real name, occupation, skills!)
    if (Array.isArray(genesisData.newbies) && genesisData.newbies.length > 0) {
      genesisData.newbies.forEach((newbie: NewbieEntityModel) => {
        initialNpcs.push(CharacterProfileUtil.toNPCModel(newbie));
      });
    }

    // Ensure at least 2 squad teammates (besides the guide)
    while (initialNpcs.filter(n => n.npcType === 'squad_teammate').length < 3) {
      const count = initialNpcs.filter(n => n.npcType === 'squad_teammate').length;
      const squadId = `squad_${count + 1}`;
      initialNpcs.push(NPCUtil.normalizeNPC({
        npcId: squadId,
        npcName: count === 1 ? 'Cựu binh sinh tồn' : 'Tân binh hoảng loạn',
        npcType: 'squad_teammate',
        trust: 50,
        affection: 50,
        description: count === 1 ? 'Người đàn ông từng trải qua nhiều trận chiến, ánh mắt sắc bén.' : 'Một thanh niên trẻ tuổi lần đầu tham gia vào không gian thử thách.',
        skills: count === 1 ? ['Cận chiến cao cấp', 'Độc lập tác chiến', 'Khả năng sinh tồn'] : ['Phản xạ tự nhiên', 'Trốn chạy nhanh'],
        archetype: count === 1 ? 'Chuyên gia tác chiến' : 'Tân binh hoảng loạn',
        psychologicalState: count === 1 ? 'Căng thẳng tích cực' : 'Hoảng loạn nhẹ',
        status: 'active',
        equipment: count === 1 ? ['Dao găm tác chiến', 'Khẩu súng ngắn'] : ['Đèn pin nhỏ'],
      }, 'squad_teammate'));
    }

    // 2. Native NPCs from scenario or default movie local characters
    const threatEvaluation = DifficultyEngineService.evaluateScenario(
      genesisData.scenario,
      genesisData.newbies?.length || 0,
      !!isHellMode
    );

    const nativeNpcs: any[] = (genesisData.scenario as any)?.nativeNpcs || [];
    nativeNpcs.forEach((native: any) => {
      initialNpcs.push(NPCUtil.normalizeNPC(native, 'native_npc'));
    });

    const initialCampaign = {
      id: campaignId,
      name: worldDisplayTitle,
      status: 'active',
      isHellMode: !!isHellMode,
      threatEvaluation,
      ragStrategy,
      ragTelemetry: ragResult.telemetry,
      eventSeq: 1,
      npcs: initialNpcs,
      newbies: genesisData.newbies || [],
      sidebar: {
        eventSeq: 1,
        sceneContext: {
          timeLabel: initialTimeLabel,
          locationLabel: genesisData.scenario.location || 'Khu vực nhập cảnh',
          locationDetail: genesisData.scenario.context || '',
          updatedEventSeq: 1,
        },
        character: {
          name: character.name,
          publicIdentity: `${character.age} tuổi, ${character.occupation}`,
          fatigue: {
            current: initialCurrentFatigue,
            max: calculatedMaxFatigue,
          },
        },
        attributes: {
          intelligence: { mode: 'numeric', base: genesisData.attributes?.intelligence || 21, current: genesisData.attributes?.intelligence || 21, modifiers: [] },
          mentalForce: { mode: 'numeric', base: genesisData.attributes?.mentalForce || 19, current: genesisData.attributes?.mentalForce || 19, modifiers: [] },
          neuralReflex: { mode: 'numeric', base: genesisData.attributes?.neuralReflex || 22, current: genesisData.attributes?.neuralReflex || 22, modifiers: [] },
          muscleStrength: { mode: 'numeric', base: genesisData.attributes?.muscleStrength || 18, current: genesisData.attributes?.muscleStrength || 18, modifiers: [] },
          cellVitality: { mode: 'numeric', base: genesisData.attributes?.cellVitality || 20, current: genesisData.attributes?.cellVitality || 20, modifiers: [] },
          immunity: { mode: 'numeric', base: genesisData.attributes?.immunity || 17, current: genesisData.attributes?.immunity || 17, modifiers: [] },
          conditioning: { mode: 'numeric', base: genesisData.attributes?.conditioning || 1.0, current: genesisData.attributes?.conditioning || 1.0, modifiers: [] },
        },
        assets: {
          rewardPoints: 0,
          sidePlotDetails: { F: 0, D: 0, C: 0, B: 0, A: 0, S: 0, SS: 0, SSS: 0 },
          lastUpdatedEventSeq: 1,
        },
        skillsSummary: { knownCount: starterSkills.length, lastRefreshedEventSeq: 1 },
        statusSummary: {
          mentalState: genesisData.mentalState || { label: 'Tỉnh táo', description: 'Trạng thái bình thường' },
          bodyState: genesisData.bodyState || { label: 'Khỏe mạnh', description: 'Trạng thái bình thường' },
          activeIssueCount: (genesisData.extractedStatuses || []).length,
          lastRefreshedEventSeq: 1,
        },
        inventorySummary: { carriedCount: starterItems.length, lastUpdatedEventSeq: 1 },
        codexSummary: { entryCount: initialCodexEntries.length, lastOptimizedAt: now },
        npcSummary: {
          squadCount: initialNpcs.filter(n => n.npcType === 'squad_teammate').length,
          nativeCount: initialNpcs.filter(n => n.npcType === 'native_npc').length,
          lastUpdatedEventSeq: 1,
        },
      },
      narratives: [
        {
          eventSeq: 1,
          playerAction: 'Tỉnh dậy',
          narrative: openingNarrative,
          lordGodAnnouncement: openingAnnouncement,
          createdAt: now,
          openSceneRef: genesisData.scenario.location || 'Khu vực nhập cảnh',
        },
      ],
      missions: (() => {
        const parsedInitMission = MissionUtil.parseFromAnnouncementString(openingAnnouncement);
        const firstM = Array.isArray(genesisData.missions) && genesisData.missions.length > 0 ? genesisData.missions[0] : null;

        const title = parsedInitMission?.title || firstM?.title || 'Nhiệm vụ chính: Sinh tồn trong thế giới phim';
        const goal = parsedInitMission?.goal || firstM?.goal || 'Sống sót trong 7 ngày';
        const description = firstM?.description || parsedInitMission?.description || genesisData.scenario?.context || 'Mô tả bối cảnh nhiệm vụ sinh tồn.';
        const failurePenalty = parsedInitMission?.penalty || firstM?.failurePenalty || 'Trừ 1.000 điểm thưởng. Số điểm âm sẽ bị XÓA SỔ';
        const deadline = parsedInitMission?.deadline || firstM?.deadline || '7 ngày (168 giờ)';

        const mainMission = MissionUtil.createMainMission({
          id: 'm-1',
          title,
          description,
          goal,
          deadline,
          penalty: failurePenalty
        });

        return [mainMission];
      })(),
      codexEntries: initialCodexEntries,
    };

    return initialCampaign;
  }

  public static normalizeGenesisData(inputData: any): GenesisSimulationResponseModel {
    return GenesisModelParser.parse(inputData);
  }

  public static async initializeGodSpace(
    character: Partial<CharacterSetupFormValue>,
    rewardPoints: number,
    sidePlots: Record<string, number>,
    teammates: any[],
    apiKey: string,
    modelId: string,
    providerId: string = 'google'
  ): Promise<any> {
    const campaignId = `god_space_${Date.now()}`;
    const now = new Date().toISOString();

    const formattedSideplots = Object.entries(sidePlots)
      .filter(([_, count]) => count > 0)
      .map(([rank, count]) => `${count} Chi tiết phụ tuyến cấp ${rank}`)
      .join(', ') || 'Không có';

    const formattedTeammates = teammates && teammates.length > 0
      ? teammates.map((t, i) => {
          const name = t.npcName || `Đồng đội #${i + 1}`;
          const archetype = t.archetype || 'Tân binh sinh tồn';
          const desc = t.description || 'Đồng đội trong đội hình';
          const skillsStr = Array.isArray(t.skills) ? t.skills.join(', ') : (t.skills || 'Chưa rõ');
          const equipStr = Array.isArray(t.equipment) ? t.equipment.join(', ') : (t.equipment || 'Chưa có');
          return `- Đồng đội #${i + 1}: ${name} (${archetype}) | Mô tả: ${desc} | Kỹ năng: ${skillsStr} | Trang bị: ${equipStr} | Độ tin tưởng: ${t.trust || 50}/100, Thiện cảm: ${t.affection || 50}/100`;
        }).join('\n')
      : 'Không có đồng đội nào (Độc hành)';

    const promptText = `VAI TRÒ: Bạn là Game Master / Tiểu thuyết gia Vô Hạn Lưu.
Nhiệm vụ của bạn là khởi tạo chương mở đầu trong KHÔNG GIAN CHỦ THẦN (God Space Square) sau khi tiểu đội vừa vượt qua thành công Phim 1 (Resident Evil 1 - The Hive).

THÔNG TIN NHÂN VẬT CHÍNH:
- Tên: ${character.name || 'Người chơi'}
- Tuổi: ${character.age || 25}
- Nghề nghiệp: ${character.occupation || 'Học sinh / Sinh viên'}
- Xuất thân: ${character.bgOrigin || 'Thế giới thực'}
- Tính cách: ${character.bgPersonality || 'Cảnh giác, điềm tĩnh'}
- Bước ngoặt: ${character.bgTurningPoint || 'Bị cuốn vào Không gian Chủ Thần'}
- Tài năng đời thường: ${character.humanTalents || 'Không có'}
- Vật dụng mang theo: ${character.basicItems || 'Trang phục đời thường'}

TÀI SẢN KẾT TOÁN TÍCH LŨY:
- Điểm thưởng hiện tại: ${rewardPoints} PT
- Chi tiết Cốt truyện phụ: ${formattedSideplots}

DANH SÁCH ĐỒNG ĐỘI CÙNG SỐNG SÓT (${teammates.length} người):
${formattedTeammates}

BỐI CẢNH & NHIỆM VỤ:
- Nhân vật chính và các đồng đội vừa kết thúc trận chiến khốc liệt ở Tổ Ong (The Hive) trong Resident Evil 1 và được truyền tống trở về Quảng trường đá trắng Không Gian Chủ Thần.
- Quả Cầu Chủ Thần (Lord God Sphere) phát ra luồng sáng màu vàng kim phục hồi hoàn toàn mọi vết thương tích tụ từ thế giới phim trước.
- Chủ Thần đưa ra thông báo kết toán (God System Announcement) xác nhận toàn bộ phần thưởng và tài sản sẵn có.
- Đoạn văn tường thuật (narrative) miêu tả sinh động sự trở về an toàn, cảm xúc nhẹ nhõm hoặc ngỡ ngàng của đội, ánh sáng phục hồi thần kỳ, và lời đề nghị tiến về phía Quả Cầu Chủ Thần để sử dụng Cửa Hàng Chủ Thần (God System Shop) trao đổi huyết thống, kỹ năng, trang bị, vũ khí và dược phẩm nâng cấp thuộc tính.

YÊU CẦU TRẢ VỀ DUY NHẤT MỘT JSON HỢP LỆ (Không bọc Markdown):
{
  "narrative": "Viết đoạn văn xuôi tiểu thuyết sinh động, giàu hình ảnh (khoảng 600-1200 từ), miêu tả cảnh tỉnh dậy trên quảng trường đá trắng, luồng sáng phục hồi của Chủ Thần, phản ứng của nhân vật chính và các đồng đội, chuẩn bị tiến tới Quả Cầu Chủ Thần mua sắm đổi trang bị...",
  "godSystemAnnouncement": "[Thông báo Chủ Thần: Hoàn tất kết toán Phim 1 (Resident Evil 1 - The Hive). Sinh tồn viên sống sót: ${character.name || 'Người chơi'} cùng ${teammates.length} đồng đội. Tài sản hiện có: ${rewardPoints} Điểm Thưởng; ${formattedSideplots}. Hãy tiến lại gần Quả Cầu Chủ Thần để giao tiếp ý niệm và mở Cửa Hàng Chủ Thần.]"
}`;

    let openingNarrative = '';
    let openingAnnouncement = '';

    if (apiKey) {
      try {
        const rawResponseText = await callAIProvider({
          providerId,
          modelId,
          apiKey,
          systemInstruction: NARRATIVE_WRITER_SYSTEM_PROMPT,
          prompt: promptText,
          isJsonMode: true,
          temperature: 0.8,
        });

        const parsed = CommonJsonParser.parse(rawResponseText, { contextName: 'God Space Opening' });
        openingNarrative = NarrativeSanitizerUtil.sanitizeProse(parsed.narrative || '');
        openingAnnouncement = parsed.godSystemAnnouncement || '';
      } catch (err) {
        console.warn('[GenesisController] AI God Space opening generation failed, using fallback prose:', err);
      }
    }

    if (!openingNarrative) {
      openingNarrative = `[00:00:00] ▶ CHỦ THẦN / GOD SYSTEM: Hoàn tất kết toán Phim 1 (Resident Evil 1 - The Hive). Toàn bộ sinh tồn viên sống sót đã được đưa về Không Gian Chủ Thần.\n\n` +
        `Một luồng sáng màu vàng kim ấm áp hạ xuống từ Quả Cầu Chủ Thần suspended giữa không trung, nhẹ nhàng chữa lành mọi thương tổn tích tụ từ thế giới phim trước.\n\n` +
        `Bạn - ${character.name || 'Người chơi'} (${character.occupation || 'Học sinh / Sinh viên'}) đứng ở trung tâm quảng trường đá trắng vô tận. Xung quanh bạn là ${teammates.length > 0 ? `${teammates.length} đồng đội cùng sống sót.` : 'không gian yên tĩnh của người độc hành.'}\n\n` +
        `▶ THÔNG BÁO TÀI SẢN KHỞI TẠO:\n` +
        `- Điểm thưởng hiện có: ${rewardPoints} PT\n` +
        `- Chi tiết cốt truyện phụ: ${formattedSideplots}\n\n` +
        `Bạn có thể tiến lại gần Quả Cầu Chủ Thần, giao tiếp bằng ý niệm để mở giao diện Cửa Hàng Chủ Thần (God System Shop), lựa chọn đổi các huyết thống, kỹ năng, trang bị, vũ khí, thuốc cải tạo thuộc tính cho bản thân hoặc trang bị cho đồng đội.`;
    }

    if (!openingAnnouncement) {
      openingAnnouncement = `[Thông báo Chủ Thần: Hoàn tất kết toán Phim 1. Tài sản hiện có: ${rewardPoints} Điểm Thưởng; ${formattedSideplots}. Hãy tiến lại gần Quả Cầu Chủ Thần để mở Cửa Hàng Chủ Thần.]`;
    }

    // Build starter items and skills
    const starterItems: any[] = [];
    if (character.basicItems) {
      character.basicItems.split(',').map((it) => it.trim()).filter(Boolean).forEach((item, idx) => {
        const formatted = StoryParserUtil.formatItem(item);
        starterItems.push({
          id: `item-godspace-${idx}`,
          name: formatted.name,
          title: formatted.title,
          description: formatted.description,
          source: formatted.source,
          usageInstructions: formatted.usageInstructions,
          kind: 'item',
          tags: ['godspace-item'],
        });
      });
    }

    const inferredCapabilities = SkillEngineService.inferStartingSkills({
      name: character.name || 'Người chơi',
      age: Number(character.age) || 25,
      occupation: character.occupation || 'Tự do',
      background: character.background || '',
      bgOrigin: character.bgOrigin,
      bgPersonality: character.bgPersonality,
      bgTurningPoint: character.bgTurningPoint,
      humanTalents: character.humanTalents,
      basicItems: character.basicItems,
      attributes: { intelligence: 20, mentalForce: 20, neuralReflex: 20, muscleStrength: 20, cellVitality: 20, immunity: 20 },
    });

    const starterSkills: any[] = [];
    const uiInferredSkills = SkillEngineService.toUiSkillModelList(inferredCapabilities);
    uiInferredSkills.forEach((uiSkill, idx) => {
      starterSkills.push({
        id: `skill-godspace-${idx}`,
        name: uiSkill.name,
        title: uiSkill.name,
        description: uiSkill.description,
        category: uiSkill.category,
        rarity: uiSkill.rarity,
        kind: 'skill',
        tags: ['godspace-skill', uiSkill.category, ...(uiSkill.tags || [])],
      });
    });

    const normalizedTeammates: any[] = (teammates || []).map((t, idx) => {
      const rawNpc = {
        npcId: t.npcId || `squad_${idx + 1}`,
        npcName: t.npcName || `Đồng đội ${idx + 1}`,
        npcType: 'squad_teammate',
        trust: t.trust || 60,
        affection: t.affection || 60,
        respect: t.respect || 60,
        relationship: {
          affection: t.affection || 60,
          trust: t.trust || 60,
          respect: t.respect || 60,
          attraction: 20,
          familiarity: 40,
          resentment: 0,
        },
        description: t.description || 'Đồng đội sinh tồn.',
        skills: Array.isArray(t.skills) ? t.skills : (t.skills ? String(t.skills).split(',').map((s) => s.trim()).filter(Boolean) : []),
        equipment: Array.isArray(t.equipment) ? t.equipment : (t.equipment ? String(t.equipment).split(',').map((e) => e.trim()).filter(Boolean) : []),
        archetype: t.archetype || 'Tân binh sinh tồn',
        status: t.status || 'active',
        psychologicalState: 'Tỉnh táo',
      };
      return NPCUtil.normalizeNPC(rawNpc, 'squad_teammate');
    });

    const initialCodexEntries = [
      {
        id: 'codex_god_sphere',
        name: 'Quả Cầu Chủ Thần (Lord God Sphere)',
        title: 'Quả Cầu Chủ Thần',
        description: 'Thành phần cốt lõi của Không Gian Chủ Thần, cung cấp chức năng chữa lành, cường hóa huyết thống, đổi vật phẩm và truyền tống thế giới.',
        kind: 'concept',
        tags: ['Chủ Thần', 'Cửa Hàng', 'Truyền Tống'],
      },
      {
        id: 'codex_god_space',
        name: 'Không Gian Chủ Thần (God Space)',
        title: 'Không Gian Chủ Thần',
        description: 'Quảng trường đá trắng vô tận ngoài không thời gian, nơi các sinh tồn viên nghỉ ngơi giữa các nhiệm vụ phim sinh tồn.',
        kind: 'location',
        tags: ['Không Gian', 'An Toàn', 'Căn Cứ'],
      },
      ...starterItems,
      ...starterSkills
    ];

    const campaign = {
      id: campaignId,
      name: `[God Space Dev] ${character.name || 'Người chơi'} (${normalizedTeammates.length} đồng đội)`,
      status: 'active',
      isHellMode: false,
      eventSeq: 1,
      sidebar: {
        eventSeq: 1,
        sceneContext: {
          timeLabel: 'Thời gian dừng giữa các thế giới (Chờ truyền tống)',
          locationLabel: 'Không gian Chủ Thần (God Space Square)',
          locationDetail: 'Quảng trường đá trắng vô tận bên dưới Quả Cầu Chủ Thần rực rỡ',
          updatedEventSeq: 1,
        },
        character: {
          name: character.name || 'Người chơi',
          publicIdentity: `${character.age || 25} tuổi, ${character.occupation || 'Tự do'}`,
          fatigue: { current: 100, max: 100 },
          fatigueState: { level: 'rested', score: 0 },
          badStatuses: [],
        },
        attributes: {
          intelligence: { mode: 'numeric', base: 20, current: 20, modifiers: [] },
          mentalForce: { mode: 'numeric', base: 20, current: 20, modifiers: [] },
          neuralReflex: { mode: 'numeric', base: 20, current: 20, modifiers: [] },
          muscleStrength: { mode: 'numeric', base: 20, current: 20, modifiers: [] },
          cellVitality: { mode: 'numeric', base: 20, current: 20, modifiers: [] },
          immunity: { mode: 'numeric', base: 20, current: 20, modifiers: [] },
          conditioning: { mode: 'numeric', base: 1.0, current: 1.0, modifiers: [] },
        },
        assets: {
          rewardPoints: Math.max(0, Number(rewardPoints) || 0),
          sidePlotDetails: sidePlots || { F: 0, D: 0, C: 0, B: 0, A: 0, S: 0, SS: 0, SSS: 0 },
          lastUpdatedEventSeq: 1,
        },
        skillsSummary: { knownCount: starterSkills.length, lastRefreshedEventSeq: 1 },
        statusSummary: {
          mentalState: { label: 'Tỉnh táo', description: 'Trạng thái bình thường' },
          bodyState: { label: 'Khỏe mạnh', description: 'Đã được Chủ Thần chữa lành hoàn toàn' },
          activeIssueCount: 0,
        },
        inventorySummary: { carriedCount: starterItems.length, lastUpdatedEventSeq: 1 },
        codexSummary: { entryCount: initialCodexEntries.length, lastOptimizedAt: now },
        npcSummary: { squadCount: normalizedTeammates.length, nativeCount: 0, lastUpdatedEventSeq: 1 },
      },
      narratives: [
        {
          eventSeq: 1,
          playerAction: 'Trở về Không Gian Chủ Thần sau Phim 1 (Resident Evil 1 - The Hive)',
          narrative: openingNarrative,
          lordGodAnnouncement: openingAnnouncement,
          createdAt: now,
          openSceneRef: 'god_space_square_init',
        },
      ],
      missions: [
        {
          id: 'm_god_shop_test',
          title: '🎯 Kiểm Thử Mua Sắm Tại Cửa Hàng Chủ Thần',
          description: 'Sử dụng tài sản thử nghiệm (Điểm thưởng & Chi tiết cốt truyện phụ) để mua sắm huyết thống, kỹ năng, vũ khí hoặc nâng cấp thuộc tính.',
          goal: 'Thực hiện các giao dịch mua sắm / đổi trang bị tại Cửa Hàng Chủ Thần',
          reward: '5,000 Điểm Thưởng + 1 B-Rank Sideplot',
          isMainMission: true,
          status: 'active',
        },
      ],
      codexEntries: initialCodexEntries,
      npcs: normalizedTeammates,
    };

    return campaign;
  }
}
