import { GoogleGenAI } from '@google/genai';
import { CharacterSetupFormValue } from '../../types';
import { SquadPipelineService } from '../services/squad-pipeline.service';
import { PromptBuilderService } from '../services/prompt-builder.service';
import { TimeFormatterUtil } from '../../app/core/utils/time-formatter.util';
import { NarrativeSanitizerUtil } from '../../app/core/utils/narrative-sanitizer.util';
import { AIJsonParser } from '../utils/ai-json-parser.util';
import { StoryParserUtil } from '../../app/core/utils/story-parser.util';

export class GenesisController {
  public static async initializeCampaign(
    character: CharacterSetupFormValue,
    apiKey: string,
    modelId: string,
    isHellMode: boolean = false,
    writingStyle: string = 'creative_free'
  ): Promise<any> {
    const ai = new GoogleGenAI({ apiKey });

    // Step 1: Run Simulation Prompt (Pass 1)
    const simPrompt = PromptBuilderService.buildGenesisSimulationPrompt(character, isHellMode, writingStyle);
    const simResponse = await ai.models.generateContent({
      model: modelId,
      contents: simPrompt,
      config: {
        responseMimeType: 'application/json',
      },
    });

    const simText = simResponse.text || '{}';
    const genesisData = AIJsonParser.parse(simText) || {};

    // Ensure nested objects always exist to prevent "Cannot read properties of undefined"
    if (!genesisData.scenario) {
      genesisData.scenario = {};
    }
    if (!genesisData.scenario.worldName) {
      genesisData.scenario.worldName = 'Khủng Bố Chi Dạ';
    }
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
      genesisData.mission.title = 'Nhiệm vụ sinh tồn';
    }
    if (!genesisData.mission.goal) {
      genesisData.mission.goal = 'Sống sót';
    }
    if (!genesisData.mission.reward) {
      genesisData.mission.reward = '1000 điểm thưởng + 1 Chi tiết phụ tuyến cấp D';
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
      writingStyle
    );

    const writerResponse = await ai.models.generateContent({
      model: modelId,
      contents: writerPrompt,
      config: {
        systemInstruction: PromptBuilderService.getWriterSystemInstruction(),
        responseMimeType: 'application/json',
      },
    });

    const writerText = writerResponse.text || '{}';
    const writerResult = AIJsonParser.parse(writerText);

    const openingNarrative = NarrativeSanitizerUtil.sanitizeProse(writerResult.narrative || '');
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

    // Parse starting human talents with detailed formatting (title, description, category) using the dedicated parsing function
    const starterSkills: any[] = [];
    if (character.humanTalents) {
      const parsedSkills = StoryParserUtil.parseTalentsToSkills(character.humanTalents);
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

    const initialCodexEntries = [
      {
        id: 'c-1',
        name: genesisData.scenario?.worldName || 'Thế giới Phim',
        title: genesisData.scenario?.worldName || 'Thế giới Phim',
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
      name: genesisData.scenario.worldName || 'Khủng Bố Chi Dạ',
      status: 'active',
      isHellMode: !!isHellMode,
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
            current: genesisData.fatigue?.current || 100,
            max: genesisData.fatigue?.max || 100,
          },
        },
        attributes: {
          intelligence: { mode: 'numeric', base: genesisData.attributes?.intelligence || 20, current: genesisData.attributes?.intelligence || 20, modifiers: [] },
          mentalForce: { mode: 'numeric', base: genesisData.attributes?.mentalForce || 20, current: genesisData.attributes?.mentalForce || 20, modifiers: [] },
          neuralReflex: { mode: 'numeric', base: genesisData.attributes?.neuralReflex || 20, current: genesisData.attributes?.neuralReflex || 20, modifiers: [] },
          muscleStrength: { mode: 'numeric', base: genesisData.attributes?.muscleStrength || 20, current: genesisData.attributes?.muscleStrength || 20, modifiers: [] },
          cellVitality: { mode: 'numeric', base: genesisData.attributes?.cellVitality || 20, current: genesisData.attributes?.cellVitality || 20, modifiers: [] },
          immunity: { mode: 'numeric', base: genesisData.attributes?.immunity || 20, current: genesisData.attributes?.immunity || 20, modifiers: [] },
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
          createdAt: now,
          openSceneRef: genesisData.scenario.location || 'Khu vực nhập cảnh',
        },
      ],
      missions: [
        {
          id: 'm-1',
          title: genesisData.mission?.title || 'Nhiệm vụ sinh tồn',
          description: genesisData.mission?.goal || 'Sống sót',
          goal: genesisData.mission?.goal || 'Sống sót',
          reward: genesisData.mission?.reward || '1000 điểm thưởng + 1 Chi tiết phụ tuyến cấp D',
          status: 'active',
        },
      ],
      codexEntries: initialCodexEntries,
    };

    return initialCampaign;
  }
}
