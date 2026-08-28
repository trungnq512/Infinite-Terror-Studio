import { CharacterSetupFormValue } from '../../types.js';
import { SquadPipelineService } from '../services/squad-pipeline.service.js';
import { PromptBuilderService } from '../services/prompt-builder.service.js';
import { TimeFormatterUtil } from '../../app/core/utils/time-formatter.util.js';
import { NarrativeSanitizerUtil } from '../../app/core/utils/narrative-sanitizer.util.js';
import { AIJsonParser } from '../utils/ai-json-parser.util.js';
import { StoryParserUtil } from '../../app/core/utils/story-parser.util.js';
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

    const genesisData = AIJsonParser.parse(simText || '{}') || {};

    // Ensure nested objects always exist to prevent "Cannot read properties of undefined"
    if (!genesisData.scenario) {
      genesisData.scenario = {};
    }
    if (!genesisData.scenario.worldName) {
      genesisData.scenario.worldName = 'Khủng Bố Chi Dạ';
    }
    
    // Combine World Name and Release Year for display
    const worldDisplayTitle = genesisData.scenario.releaseYear 
      ? `${genesisData.scenario.worldName} (${genesisData.scenario.releaseYear})`
      : genesisData.scenario.worldName;

    if (!genesisData.scenario.location) {
      genesisData.scenario.location = 'Khu vực nhập cảnh';
    }
    if (!genesisData.scenario.context) {
      genesisData.scenario.context = 'Thế giới sinh tồn bắt đầu...';
    }
    if (!genesisData.scenario.guideName) {
      genesisData.scenario.guideName = 'Người dẫn nhập';
    }
    if (!genesisData.scenario.guideDesc) {
      genesisData.scenario.guideDesc = 'Mô tả người dẫn nhập';
    }
    if (!genesisData.mission) {
      genesisData.mission = {};
    }
    if (!genesisData.mission.title) {
      genesisData.mission.title = 'Nhiệm vụ chính: Sinh tồn trong thế giới phim';
    }
    if (!genesisData.mission.goal) {
      genesisData.mission.goal = 'Sống sót trong 7 ngày hoặc hoàn thành mục tiêu sinh tồn';
    }
    if (!genesisData.mission.reward) {
      genesisData.mission.reward = '1.000 điểm thưởng; 1 Chi tiết phụ tuyến cấp D';
    }
    if (!genesisData.mission.failurePenalty) {
      genesisData.mission.failurePenalty = 'Trừ 1.000 điểm thưởng. Số điểm âm sẽ bị Chủ Thần tiến hành XÓA SỔ';
    }
    if (!genesisData.mission.deadline) {
      genesisData.mission.deadline = '7 ngày (168 giờ)';
    }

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

    const writerResult = AIJsonParser.parse(writerText || '{}');

    const openingNarrative = NarrativeSanitizerUtil.sanitizeProse(writerResult.narrative || '');
    const openingAnnouncement = writerResult.godSystemAnnouncement || `[Thông báo Chủ Thần: ${genesisData.mission?.title || 'Sinh tồn trong thế giới phim'}] [Thế giới phim: ${worldDisplayTitle}] [Mục tiêu: ${genesisData.mission?.goal || 'Sống sót'}] [Thưởng: ${genesisData.mission?.reward || '1.000 điểm thưởng; 1 Chi tiết phụ tuyến cấp D'}] [Phạt thất bại: ${genesisData.mission?.failurePenalty || 'Trừ 1.000 điểm thưởng. Số điểm âm sẽ bị XÓA SỔ'}]`;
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

    // Parse starting human talents with detailed formatting
    const starterSkills: any[] = [];
    if (character.humanTalents) {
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

    const initialCampaign = {
      id: campaignId,
      name: worldDisplayTitle,
      status: 'active',
      isHellMode: !!isHellMode,
      ragStrategy,
      ragTelemetry: ragResult.telemetry,
      eventSeq: 1,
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
}
