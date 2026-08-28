import { CharacterSetupFormValue } from '../../types.js';
import { SquadPipelineService } from '../services/squad-pipeline.service.js';
import { PromptBuilderService } from '../services/prompt-builder.service.js';
import { TimeFormatterUtil } from '../../app/core/utils/time-formatter.util.js';
import { NarrativeSanitizerUtil } from '../../app/core/utils/narrative-sanitizer.util.js';
import { AIJsonParser } from '../utils/ai-json-parser.util.js';
import { CommonJsonParser } from '../utils/common-json-parser.util.js';
import { StoryParserUtil } from '../../app/core/utils/story-parser.util.js';
import { SkillUtil } from '../../app/core/models/Skill.js';
import { NPCUtil } from '../../app/core/models/NPC.js';
import { callAIProvider } from '../services/ai-provider-runner.service.js';
import { parseMissionFromAnnouncement } from '../../app/core/utils/mission-parser.util.js';
import { GenesisRagService } from '../services/genesis-rag.service.js';

export class GenesisController {
  public static async initializeCampaign(
    character: CharacterSetupFormValue,
    apiKey: string,
    modelId: string,
    isHellMode: boolean = false,
    writingStyle: string = 'creative_free',
    providerId: string = 'google'
  ): Promise<any> {
    // Step 0: RAG Context Retrieval using Agentic GraphRAG (hybrid)
    const ragStrategy = 'hybrid';
    const ragResult = await GenesisRagService.retrieveGenesisContext(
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
    const genesisData = this.normalizeGenesisData(parsedRaw);

    // Combine World Name and Release Year for display
    const worldDisplayTitle = genesisData.scenario.releaseYear 
      ? `${genesisData.scenario.worldName} (${genesisData.scenario.releaseYear})`
      : genesisData.scenario.worldName;

    // Step 2: Sanitize Squad & Guider
    SquadPipelineService.sanitizeGuideName(genesisData.scenario);
    genesisData.newbies = SquadPipelineService.sanitizeNewbies(genesisData.newbies);

    // Step 3: Run Single-Phase Narrative Writer (Pass 2)
    const initialTimeLabel = TimeFormatterUtil.formatStandardGameTime(0);
    const writerPrompt = PromptBuilderService.buildSinglePhaseWriterPrompt(
      character,
      genesisData.scenario,
      genesisData.mission,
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

    // Parse starting skills directly from AI response (SkillModel) or fallback to normalized humanTalents
    const starterSkills: any[] = [];
    const aiSkills = Array.isArray(genesisData.skills) ? genesisData.skills : [];

    if (aiSkills.length > 0) {
      aiSkills.forEach((rawSkill: any, idx: number) => {
        const normalized = SkillUtil.normalizeSkill(rawSkill);
        starterSkills.push({
          id: `skill-start-${idx}`,
          name: normalized.name,
          title: normalized.name,
          description: normalized.description,
          category: normalized.category,
          rarity: normalized.rarity,
          kind: 'skill',
          tags: ['starter-skill', normalized.category],
        });
      });
    } else if (character.humanTalents) {
      const parsedSkills = StoryParserUtil.parseTalentsToSkills(character.humanTalents, genesisData.attributes);
      parsedSkills.forEach((formatted, idx) => {
        starterSkills.push({
          id: `skill-start-${idx}`,
          name: formatted.name,
          title: formatted.title,
          description: formatted.description,
          category: formatted.category,
          kind: 'skill',
          tags: ['starter-skill', formatted.category],
        });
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

    // 1. Squad Teammates from genesisData.newbies
    if (Array.isArray(genesisData.newbies) && genesisData.newbies.length > 0) {
      genesisData.newbies.forEach((newbie: any, index: number) => {
        initialNpcs.push(NPCUtil.normalizeNPC({
          npcId: newbie.id || newbie.entityId || `sq_${index + 1}`,
          npcName: newbie.name || newbie.appearance || `Tân binh #${index + 1}`,
          npcType: 'squad_teammate',
          trust: 50,
          affection: 50,
          description: newbie.background || newbie.appearance || 'Đồng đội trong đội hình sinh tồn.',
          skills: newbie.talent ? [newbie.talent] : ['Kỹ năng sinh tồn cơ bản'],
          archetype: newbie.occupation || 'Tân binh sinh tồn',
          psychologicalState: 'Tỉnh táo',
          status: 'active',
          equipment: newbie.equipment || [],
        }, 'squad_teammate'));
      });
    }

    // Ensure at least 2 squad teammates
    while (initialNpcs.filter(n => n.npcType === 'squad_teammate').length < 2) {
      const idx = initialNpcs.filter(n => n.npcType === 'squad_teammate').length + 1;
      initialNpcs.push(NPCUtil.normalizeNPC({
        npcId: `sq_${idx}`,
        npcName: idx === 1 ? 'Cựu binh sinh tồn' : 'Tân binh hoảng loạn',
        npcType: 'squad_teammate',
        trust: 50,
        affection: 50,
        description: idx === 1 ? 'Người đàn ông từng trải qua nhiều trận chiến, ánh mắt sắc bén.' : 'Một thanh niên trẻ tuổi lần đầu tham gia vào không gian thử thách.',
        skills: idx === 1 ? ['Cận chiến cao cấp', 'Độc lập tác chiến', 'Khả năng sinh tồn'] : ['Phản xạ tự nhiên', 'Trốn chạy nhanh'],
        archetype: idx === 1 ? 'Chuyên gia tác chiến' : 'Tân binh hoảng loạn',
        psychologicalState: idx === 1 ? 'Căng thẳng tích cực' : 'Hoảng loạn nhẹ',
        status: 'active',
        equipment: idx === 1 ? ['Dao găm tác chiến', 'Khẩu súng ngắn'] : ['Đèn pin nhỏ'],
      }, 'squad_teammate'));
    }

    // 2. Native NPCs from scenario or default movie local characters
    const guideName = genesisData.scenario?.guideName || 'Sĩ quan chỉ huy địa phương';
    const guideDesc = genesisData.scenario?.guideDesc || 'Lãnh đạo đơn vị tác chiến bản địa tại khu vực.';
    
    initialNpcs.push(NPCUtil.normalizeNPC({
      npcId: 'nat_1',
      npcName: guideName,
      npcType: 'native_npc',
      trust: 50,
      affection: 50,
      description: guideDesc,
      skills: ['Thành thạo vũ khí địa phương', 'Hiểu rõ địa hình kịch bản'],
      archetype: 'Chỉ huy bản địa',
      psychologicalState: 'Cảnh giác',
      status: 'active',
      equipment: ['Trang bị chiến thuật bản địa'],
    }, 'native_npc'));

    initialNpcs.push(NPCUtil.normalizeNPC({
      npcId: 'nat_2',
      npcName: 'Chuyên gia kỹ thuật địa phương',
      npcType: 'native_npc',
      trust: 50,
      affection: 50,
      description: 'Nhân viên kỹ thuật am hiểu hệ thống cơ quan và thiết bị tại bối cảnh.',
      skills: ['Bảo trì thiết bị', 'Bọc lót kỹ thuật'],
      archetype: 'Kỹ thuật viên bản địa',
      psychologicalState: 'Thận trọng',
      status: 'active',
      equipment: ['Hộp dụng cụ sửa chữa'],
    }, 'native_npc'));

    const initialCampaign = {
      id: campaignId,
      name: worldDisplayTitle,
      status: 'active',
      isHellMode: !!isHellMode,
      ragStrategy,
      ragTelemetry: ragResult.telemetry,
      eventSeq: 1,
      npcs: initialNpcs,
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
        const parsedInitMission = parseMissionFromAnnouncement(openingAnnouncement);
        const firstM = Array.isArray(genesisData.missions) && genesisData.missions.length > 0 ? genesisData.missions[0] : null;

        const title = parsedInitMission?.title || firstM?.title || genesisData.mission?.title || 'Nhiệm vụ chính: Sinh tồn trong thế giới phim';
        const goal = parsedInitMission?.goal || firstM?.goal || genesisData.mission?.goal || 'Sống sót trong 7 ngày';
        const description = firstM?.description || parsedInitMission?.description || genesisData.scenario?.context || 'Mô tả bối cảnh nhiệm vụ sinh tồn.';
        const reward = parsedInitMission?.reward || firstM?.reward || genesisData.mission?.reward || '1.000 điểm thưởng; 1 Chi tiết phụ tuyến cấp D';
        const failurePenalty = parsedInitMission?.failurePenalty || firstM?.failurePenalty || genesisData.mission?.failurePenalty || 'Trừ 1.000 điểm thưởng. Số điểm âm sẽ bị Chủ Thần tiến hành XÓA SỔ';
        const deadline = parsedInitMission?.deadline || firstM?.deadline || genesisData.mission?.deadline || '7 ngày (168 giờ)';

        return [
          {
            id: 'm-1',
            title,
            description,
            goal,
            reward,
            failurePenalty,
            deadline,
            isMainMission: parsedInitMission !== null ? parsedInitMission.isMainMission : true,
            status: 'active' as const,
          }
        ];
      })(),
      codexEntries: initialCodexEntries,
    };

    return initialCampaign;
  }

  private static normalizeGenesisData(inputData: any): any {
    if (!inputData || typeof inputData !== 'object') {
      inputData = {};
    }

    // 1. Unwrap root wrapper if present (e.g. { data: { ... } }, { genesis: { ... } }, { result: { ... } })
    let root = inputData;
    const wrapperKeys = ['data', 'result', 'response', 'genesis', 'initialState', 'campaign', 'genesisData', 'payload', 'state'];
    for (const key of wrapperKeys) {
      if (root[key] && typeof root[key] === 'object' && !Array.isArray(root[key])) {
        if (!root.scenario && !root.attributes && !root.worldName && !root.missions) {
          root = root[key];
          break;
        }
      }
    }

    // 2. Find or create scenario object
    let scenario = root.scenario || root.scenario_info || root.scenarioInfo || root.world_info || root.worldInfo || root.setting || root.environment;
    if (!scenario || typeof scenario !== 'object') {
      scenario = {};
    }
    root.scenario = scenario;

    // 3. Find candidate world name across key variations
    const worldNameKeys = [
      'worldName', 'world_name', 'movieTitle', 'movie_title', 'movieName', 'movie_name',
      'filmTitle', 'film_title', 'filmName', 'film_name', 'worldTitle', 'world_title',
      'scenarioName', 'scenario_name', 'campaignName', 'campaign_name', 'movie', 'film',
      'world', 'title', 'name'
    ];

    let candidateWorldName: string | undefined;

    // Search in scenario object first
    for (const k of worldNameKeys) {
      if (typeof scenario[k] === 'string' && scenario[k].trim().length > 0) {
        candidateWorldName = scenario[k].trim();
        break;
      }
    }

    // Search in root object next
    if (!candidateWorldName) {
      for (const k of worldNameKeys) {
        if (typeof root[k] === 'string' && root[k].trim().length > 0) {
          candidateWorldName = root[k].trim();
          break;
        }
      }
    }

    // Search deep in sub-objects if still not found
    if (!candidateWorldName) {
      for (const val of Object.values(root)) {
        if (val && typeof val === 'object' && !Array.isArray(val)) {
          for (const k of worldNameKeys) {
            if (typeof (val as any)[k] === 'string' && (val as any)[k].trim().length > 0) {
              candidateWorldName = (val as any)[k].trim();
              break;
            }
          }
          if (candidateWorldName) break;
        }
      }
    }

    if (!candidateWorldName) {
      throw new Error("AI response was missing 'worldName' (Thế giới phim) in scenario data.");
    }

    root.scenario.worldName = candidateWorldName;

    // 4. Normalize scenario location, context, guide
    root.scenario.location = scenario.location || scenario.entryLocation || scenario.entry_location || 'Khu vực nhập cảnh';
    root.scenario.context = scenario.context || scenario.visibleContext || scenario.visible_context || scenario.timelinePosition || 'Thế giới sinh tồn bắt đầu...';
    root.scenario.guideName = scenario.guideName || scenario.guideDisplayDescriptor || scenario.guide_name || 'Người dẫn nhập';
    root.scenario.guideDesc = scenario.guideDesc || scenario.guideVisibleDescription || scenario.guide_desc || 'Mô tả người dẫn nhập';
    root.scenario.releaseYear = scenario.releaseYear || scenario.release_year || null;

    // 5. Normalize mission
    if (!root.mission) {
      if (Array.isArray(root.missions) && root.missions.length > 0) {
        root.mission = root.missions[0];
      } else if (Array.isArray(root.tasks) && root.tasks.length > 0) {
        root.mission = root.tasks[0];
      } else if (root.main_mission || root.mainMission) {
        root.mission = root.main_mission || root.mainMission;
      } else if (root.mission_info || root.missionInfo) {
        root.mission = root.mission_info || root.missionInfo;
      } else {
        throw new Error("AI response was missing 'mission' data.");
      }
    }

    if (root.mission) {
      root.mission.title = root.mission.title || root.mission.name || root.mission.missionTitle || 'Nhiệm vụ chính: Sinh tồn trong thế giới phim';
      root.mission.goal = root.mission.goal || root.mission.objective || root.mission.target || 'Sống sót và hoàn thành mục tiêu sinh tồn';
      root.mission.reward = root.mission.reward || root.mission.rewards || '1.000 điểm thưởng; 1 Chi tiết phụ tuyến cấp D';
      root.mission.failurePenalty = root.mission.failurePenalty || root.mission.failure_penalty || root.mission.penalty || 'Trừ 1.000 điểm thưởng. Số điểm âm sẽ bị XÓA SỔ';
      root.mission.deadline = root.mission.deadline || root.mission.timeLimit || root.mission.time_limit || '7 ngày';
    }

    console.log(root);

    return root;
  }
}
