import { CommonJsonParser } from '../utils/common-json-parser.util.js';
import { callAIProvider } from '../services/ai-provider-runner.service.js';
import { NPCUtil } from '../../app/core/models/NPC.js';
import { SkillEngineService } from '../../app/core/skill-engine/skill-engine.service.js';
import { StoryParserUtil } from '../../app/core/utils/story-parser.util.js';
import { StaminaEngineService } from '../../app/core/fatigue-engine/fatigue-engine.service.js';
import { CapabilityInferenceStrategy } from '../../app/core/skill-engine/strategies/inference-handler.strategy.js';
import { PromptBuilderService } from '../services/prompt-builder.service.js';
import {
  WORLD_GENESIS_SIMULATION_SYSTEM_PROMPT,
  WORLD_GENESIS_WRITER_SYSTEM_PROMPT,
  GOD_SPACE_SIMULATION_SYSTEM_PROMPT,
  GOD_SPACE_WRITER_SYSTEM_PROMPT,
  NARRATIVE_WRITER_SYSTEM_PROMPT,
} from '../prompts/prompt-templates.js';
import { NarrativeSanitizerUtil } from '../../app/core/utils/narrative-sanitizer.util.js';
import { GodSystemNotificationService } from '../../app/core/services/god-system-notification.service.js';
import { loadInitializedDocsData } from '../docs-loader.js';

export class GenesisController {
  /**
   * Initializes a brand new campaign immediately following the player's [YES] decision.
   * Transports the player directly to the first movie world inside the 1-minute protective barrier.
   */
  static async initializeCampaign(
    character: any,
    apiKey: string,
    modelId: string,
    isHellMode: boolean,
    writingStyle: string,
    providerId: string,
    clientRagResult?: any
  ) {
    const campaignId = `camp_${Date.now()}`;
    const now = new Date().toISOString();

    let ragSimulationPromptBlock = clientRagResult?.promptBlock || '';
    if (!ragSimulationPromptBlock) {
      try {
        const docsData = loadInitializedDocsData();
        if (docsData && docsData.chunks && docsData.chunks.length > 0) {
          const relevantChunks = docsData.chunks
            .filter((c) => c.isHardRule || c.tags.includes('genesis_canon') || c.tags.includes('canon_rule') || c.tags.includes('legacy_rag'))
            .slice(0, 15);

          ragSimulationPromptBlock =
            `=== DỮ LIỆU CANON & NGUYÊN TẮC KHÔNG GIAN CHỦ THẦN TỪ /DOCS (RUNTIME & LEGACY) ===\n` +
            relevantChunks.map((c) => `[${c.title}]: ${c.text}`).join('\n\n');
        }
      } catch (e) {
        console.warn('[GenesisController] Could not load docs data for Genesis grounding:', e);
      }
    }

    const simulationPrompt = PromptBuilderService.buildWorldGenesisSimulationPrompt(
      character,
      isHellMode,
      writingStyle,
      Date.now() % 1000000,
      ragSimulationPromptBlock
    );

    let parsedSimData: any = null;

    try {
      const simResponse = await callAIProvider({
        providerId,
        modelId,
        apiKey,
        systemInstruction: WORLD_GENESIS_SIMULATION_SYSTEM_PROMPT,
        prompt: simulationPrompt,
        isJsonMode: true,
        temperature: 0.7,
      });

      parsedSimData = CommonJsonParser.parse(simResponse, { contextName: 'Genesis Simulation AI' });
    } catch (err) {
      console.error('[GenesisController] AI Genesis simulation generation failed:', err);
      throw new Error('Không thể khởi tạo thế giới từ AI Game Master. Vui lòng kiểm tra API Key hoặc thử lại.');
    }

    if (!parsedSimData || !parsedSimData.scenario || !parsedSimData.scenario.worldName) {
      throw new Error('Dữ liệu thế giới do AI Game Master khởi tạo không hợp lệ. Vui lòng thử lại.');
    }

    const scenario = parsedSimData.scenario;
    const worldName = scenario.worldName;
    const releaseYear = Number(scenario.releaseYear) || 2000;
    const entryLocation = scenario.entryLocation || 'Bên trong khu vực màng bảo hộ 1 phút';
    const timelinePosition = scenario.timelinePosition || 'Ngày 1 - 08:00';
    const teamRole = scenario.teamRole || 'Tiểu đội sinh tồn nhập cảnh';

    const starterItems: any[] = [];
    if (character.basicItems) {
      const itemsList = Array.isArray(character.basicItems)
        ? character.basicItems
        : character.basicItems.split(',').map((it: string) => it.trim()).filter(Boolean);

      itemsList.forEach((item: string, idx: number) => {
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

    let starterSkills: any[] = [];
    try {
      const inferredCapabilities = await SkillEngineService.inferStartingSkills({
        name: character.name || 'Người chơi',
        age: Number(character.age) || 25,
        occupation: character.occupation || 'Tự do',
        background: character.background || '',
        bgOrigin: character.bgOrigin,
        bgPersonality: character.bgPersonality,
        bgTurningPoint: character.bgTurningPoint,
        humanTalents: character.humanTalents,
        basicItems: Array.isArray(character.basicItems) ? character.basicItems.join(', ') : character.basicItems,
        attributes: parsedSimData?.attributes || {
          intelligence: 20,
          mentalForce: 20,
          neuralReflex: 20,
          muscleStrength: 20,
          cellVitality: 20,
          immunity: 20,
          conditioning: 1.0,
        },
      }, async (context) => {
        return CapabilityInferenceStrategy.inferCandidateCapabilitiesWithAI(context, async (promptText, systemPrompt) => {
          const response = await callAIProvider({
            providerId,
            modelId,
            apiKey,
            systemInstruction: systemPrompt,
            prompt: promptText,
            isJsonMode: true,
          });
          return response;
        });
      });

      starterSkills = SkillEngineService.toUiSkillModelList(inferredCapabilities).map((s, idx) => ({
        id: `skill-start-${idx}`,
        name: s.name,
        title: s.name,
        description: s.description,
        category: s.category,
        kind: 'skill',
        tags: ['starter-skill', s.category],
      }));
    } catch (skillErr) {
      console.warn('[GenesisController] Skill inference AI warning:', skillErr);
      if (Array.isArray(parsedSimData?.skills) && parsedSimData.skills.length > 0) {
        starterSkills = parsedSimData.skills.map((s: any, idx: number) => ({
          id: `skill-start-${idx}`,
          name: s.name,
          title: s.name,
          description: s.description || 'Kỹ năng khởi đầu',
          category: s.category || 'active',
          kind: 'skill',
          tags: ['starter-skill'],
        }));
      } else {
        starterSkills = [
          {
            id: 'skill-start-0',
            name: `Chuyên môn: ${character.occupation || 'Kỹ năng đời thường'}`,
            title: `Chuyên môn: ${character.occupation || 'Kỹ năng đời thường'}`,
            description: `Kiến thức và kinh nghiệm tích lũy từ công việc ${character.occupation || 'đời thường'}.`,
            category: 'passive',
            kind: 'skill',
            tags: ['starter-skill', 'occupation'],
          }
        ];
      }
    }

    const rawNewbies = Array.isArray(parsedSimData?.newbies) ? parsedSimData.newbies : [];

    const guidePublicDesc = scenario.guideDisplayDescriptor || 'người cựu binh có vẻ ngoài trầm lặng và sắc bén';
    const guideVisibleContext = scenario.guideVisibleDescription || 'đang đứng quan sát xung quanh với ánh mắt cảnh giác';
    const guidePriv = scenario.guidePrivateProfile || {};
    const guideResolvedName = String(guidePriv.name || scenario.guideName || 'Cựu binh').trim();

    const guideNpc = NPCUtil.normalizeNPC({
      npcId: 'squad_1',
      npcName: guideResolvedName !== 'Cựu binh' ? guideResolvedName : guidePublicDesc,
      npcType: 'squad_teammate',
      trust: 50,
      affection: 50,
      respect: 60,
      relationship: { affection: 50, trust: 50, respect: 60, attraction: 10, familiarity: 30, resentment: 0 },
      description: `${guideResolvedName} (${guidePublicDesc}): ${guideVisibleContext}. Đây là cựu binh đã sống sót qua các thế giới trước.`,
      skills: Array.isArray(scenario.guideSkills) && scenario.guideSkills.length > 0 ? scenario.guideSkills : ['Kỹ năng sinh tồn cựu binh'],
      equipment: Array.isArray(scenario.guideEquipment) && scenario.guideEquipment.length > 0 ? scenario.guideEquipment : ['Trang bị dã chiến cá nhân'],
      archetype: 'Thành viên tiểu đội giàu kinh nghiệm',
      status: 'active',
      publicProfile: {
        appearance: guidePublicDesc,
        status: 'active'
      },
      privateProfile: {
        name: guideResolvedName,
        occupation: guidePriv.occupation || 'Người sống sót',
        background: guidePriv.background || 'Đã sống sót qua thế giới trước',
        talent: guidePriv.talent || 'Kinh nghiệm sinh tồn'
      }
    }, 'squad_teammate');

    const rookieNpcs = rawNewbies.map((newbie: any, idx: number) => {
      const pub = newbie.publicProfile || {};
      const priv = newbie.privateProfile || {};
      const rookieName = String(priv.name || newbie.name || newbie.npcName || `Tân binh #${idx + 1}`).trim();
      const rookieApp = String(pub.appearance || newbie.description || `Thanh niên #${idx + 1}`).trim();

      return NPCUtil.normalizeNPC({
        npcId: newbie.entityId || `squad_${idx + 2}`,
        npcName: rookieName,
        npcType: 'squad_teammate',
        trust: 45,
        affection: 45,
        respect: 45,
        relationship: { affection: 45, trust: 45, respect: 45, attraction: 10, familiarity: 20, resentment: 0 },
        description: `${rookieName} (${rookieApp}): Tân binh đến từ thế giới thực.`,
        skills: priv.talent ? [priv.talent] : ['Kỹ năng đời thường'],
        equipment: ['Vật dụng cá nhân'],
        archetype: 'Tân binh đời thường',
        status: pub.status || 'active',
        publicProfile: {
          appearance: rookieApp,
          status: pub.status || 'active'
        },
        privateProfile: {
          name: rookieName,
          occupation: priv.occupation || 'Người thường',
          background: priv.background || 'Đến từ thế giới thực',
          talent: priv.talent || 'Kỹ năng đời thường'
        }
      }, 'squad_teammate');
    });

    const squadRoster = [guideNpc, ...rookieNpcs];
    const totalSquadCount = 1 + squadRoster.length; // 1 Player + Guide + Rookies

    const rawMissions = Array.isArray(parsedSimData?.missions) && parsedSimData.missions.length > 0
      ? parsedSimData.missions
      : [
          {
            id: 'mission_main_1',
            title: `Nhiệm vụ chính: Sinh tồn tại ${worldName}`,
            description: `Sống sót tại ${worldName} cùng tiểu đội và hoàn tất mục tiêu sinh tồn theo quy định của Chủ Thần.`,
            goal: `Sinh tồn tại ${worldName}`,
            reward: '1.000 điểm thưởng',
            failurePenalty: 'Tử vong / Khấu trừ 1.000 điểm thưởng',
            deadline: 'Hoàn thành thời hạn kịch bản',
            isMainMission: true,
          }
        ];

    const normalizedMissions = rawMissions.map((m: any, idx: number) => ({
      id: m.id || `mission_main_${idx + 1}`,
      title: m.title || `Nhiệm vụ chính: Sinh tồn tại ${worldName}`,
      description: m.description || 'Hoàn thành yêu cầu sinh tồn của Chủ Thần.',
      goal: m.goal || `Sinh tồn tại ${worldName}`,
      reward: m.reward || '1.000 điểm thưởng',
      failurePenalty: m.failurePenalty || 'Tử vong / Khấu trừ 1.000 điểm thưởng',
      type: m.isMainMission !== false ? 'main' : 'side',
      status: 'in_progress',
      isMainMission: m.isMainMission !== false,
      progress: 0,
      discoveredAtEventSeq: 1,
    }));

    const initialCodexEntries = [
      {
        id: 'codex_movie_world',
        name: worldName,
        title: worldName,
        description: `Thế giới phim sinh tồn đầu tiên được mở ra sau khi bấm YES. Địa điểm nhập cảnh: ${entryLocation}.`,
        kind: 'location',
        tags: ['Thế Giới Phim', 'Phim 1'],
      },
      {
        id: 'codex_protection_barrier',
        name: 'Màng bảo hộ khởi đầu 1 phút',
        title: 'Màng bảo hộ khởi đầu 1 phút',
        description: 'Vòng bảo hộ bán trong suốt tồn tại trong đúng 1 phút đầu tiên khi vừa nhập cảnh vào thế giới phim, bảo vệ tuyệt đối cả đội khỏi mọi nguy hiểm và cách ly họ với thế giới bên ngoài.',
        kind: 'concept',
        tags: ['Chủ Thần', 'Cơ chế'],
      },
      ...starterItems,
      ...starterSkills,
    ];

    let openingAnnouncement = GodSystemNotificationService.formatOpeningNotice(
      worldName,
      teamRole,
      totalSquadCount,
      normalizedMissions[0]?.goal || 'Sinh tồn'
    );

    let openingNarrative = '';
    try {
      const rookieDirectives = rookieNpcs
        .map((r: any) => `- Tân binh ${r.npcId} (diện mạo: "${r.publicProfile?.appearance || r.description}") có tên thật trong hồ sơ: "${r.privateProfile?.name || r.npcName}".`)
        .join('\n');

      const writerPrompt = PromptBuilderService.buildWorldGenesisOpeningWriterPrompt(
        character,
        {
          worldName,
          releaseYear,
          entryLocation,
          timelinePosition,
          guideName: guideResolvedName,
          guideDisplayDescriptor: guidePublicDesc,
          guideVisibleDescription: guideVisibleContext,
          teamRole,
        },
        normalizedMissions,
        timelinePosition || 'Ngày 1 - 08:00',
        {
          newbies: rawNewbies,
          officialRosterProjection: squadRoster.map(s => ({
            entityId: s.npcId,
            npcName: s.npcName,
            appearanceDescriptor: s.publicProfile?.appearance || s.description,
            membership: 'official',
            playerVisibleLabel: s.publicProfile?.appearance || s.npcName,
          })),
          openingFacts: [
            'Người chơi vừa ấn YES trên màn hình tại Việt Nam năm 2026 và chìm vào bóng tối ngay lập tức.',
            `Cả đội tỉnh dậy tại ${entryLocation}.`,
            'Màng bảo hộ bán trong suốt 1 phút của Chủ Thần đang bao bọc toàn bộ khu vực của tiểu đội.',
            `${guidePublicDesc} đang quan sát tình hình xung quanh và chuẩn bị nhắc nhở đám đông.`,
            `[QUY TẮC TÊN GỌI & NHẤT QUÁN DANH TÍNH CỰU BINH / TÂN BINH]:`,
            `- Cựu binh dẫn đường (ID: squad_1, diện mạo: "${guidePublicDesc}") có tên thật là "${guideResolvedName}". Khi anh ta mở lời tự xưng tên/giới thiệu trong 1 phút màng bảo hộ, BẮT BUỘC xưng đúng tên "${guideResolvedName}". TUYỆT ĐỐI KHÔNG được bịa bất kỳ tên nào khác.`,
            rookieDirectives ? `- Danh sách tên thật các tân binh trong hồ sơ:\n${rookieDirectives}\nNếu bất kỳ tân binh nào tự xưng tên, BẮT BUỘC dùng đúng tên thật trong hồ sơ của họ, TUYỆT ĐỐI KHÔNG được tự ý sáng tác tên khác.` : '',
          ].filter(Boolean),
        },
        writingStyle,
        character.adultConfirmed ? 'mature_subject_to_policy' : 'safe',
        PromptBuilderService.EMPTY_APPROVED_STATE_PATCH,
        clientRagResult?.openingFacts
      );

      const narrativeResponse = await callAIProvider({
        providerId,
        modelId,
        apiKey,
        systemInstruction: WORLD_GENESIS_WRITER_SYSTEM_PROMPT,
        prompt: writerPrompt,
        temperature: 0.85,
        isJsonMode: true,
      });

      let extractedProse = '';
      try {
        const parsedWriter = CommonJsonParser.parse<any>(narrativeResponse, { contextName: 'Genesis Opening Writer' });
        if (typeof parsedWriter === 'string') {
          extractedProse = parsedWriter;
        } else if (parsedWriter && typeof parsedWriter === 'object') {
          extractedProse = parsedWriter.narrative || parsedWriter.story || parsedWriter.prose || parsedWriter.content || parsedWriter.openingNarrative || parsedWriter.opening || parsedWriter.text || parsedWriter.narrativeText || '';

          if (!extractedProse) {
            for (const key of Object.keys(parsedWriter)) {
              const val = parsedWriter[key];
              if (typeof val === 'string' && val.length > 50 && key !== 'godSystemAnnouncement' && key !== 'lordGodAnnouncement') {
                extractedProse = val;
                break;
              } else if (val && typeof val === 'object' && !Array.isArray(val)) {
                const nestedVal = val.narrative || val.story || val.prose || val.content || val.text;
                if (typeof nestedVal === 'string' && nestedVal.length > 50) {
                  extractedProse = nestedVal;
                  break;
                }
              }
            }
          }

          const aiAnnouncement = GodSystemNotificationService.normalize(parsedWriter);
          if (aiAnnouncement) {
            openingAnnouncement = aiAnnouncement;
          }
        }
      } catch (parseErr) {
        console.warn('[GenesisController] AI Opening narrative JSON parse fallback:', parseErr);
      }

      if (!extractedProse) {
        // Fallback: extract string from narrativeResponse matching narrative/prose/story
        const match = narrativeResponse.match(/"(?:narrative|story|prose|content|openingNarrative|text)"\s*:\s*"((?:[^"\\]|\\.)*)"/s);
        if (match && match[1]) {
          try {
            extractedProse = JSON.parse(`"${match[1]}"`);
          } catch {
            extractedProse = match[1].replace(/\\n/g, '\n').replace(/\\"/g, '"');
          }
        }
      }

      if (!extractedProse) {
        extractedProse = narrativeResponse;
      }

      openingNarrative = NarrativeSanitizerUtil.sanitizeProse(extractedProse);

      // BIDIRECTIONAL NAME SYNC: Ensure whatever name was actually spoken in Turn 1 is 100% matched in guideNpc and campaign.npcs for Turn 2!
      if (openingNarrative) {
        const guideIntroMatch = openingNarrative.match(/(?:tôi|tao|anh|tớ|mình)\s+(?:tên\s+là|tự\s+xưng\s+là|là|cứ\s+gọi\s+tôi\s+là)\s+([A-ZÀ-Ỹ][a-zà-ỹ]+(?:\s+[A-ZÀ-Ỹ][a-zà-ỹ]+){1,3})/);
        if (guideIntroMatch && guideIntroMatch[1]) {
          const detectedName = guideIntroMatch[1].trim();
          if (detectedName && !['Người Lạ', 'Chủ Thần', 'Không Gian'].includes(detectedName)) {
            guideNpc.npcName = detectedName;
            if ((guideNpc as any).privateProfile) (guideNpc as any).privateProfile.name = detectedName;
          }
        }

        rookieNpcs.forEach((rookie: any) => {
          const rookiePrivName = rookie.privateProfile?.name;
          if (rookiePrivName && openingNarrative.includes(rookiePrivName)) {
            rookie.npcName = rookiePrivName;
          }
        });
      }
    } catch (narrativeErr) {
      console.error('[GenesisController] AI Opening narrative generation failed:', narrativeErr);
      throw new Error('Không thể tạo đoạn văn mở đầu từ AI Writer. Vui lòng kiểm tra API Key hoặc thử lại.');
    }

    if (!openingNarrative) {
      throw new Error('AI Writer không tạo được đoạn văn mở đầu hợp lệ.');
    }

    const initialAttributes = parsedSimData?.attributes || {
      intelligence: 20,
      mentalForce: 20,
      neuralReflex: 20,
      muscleStrength: 20,
      cellVitality: 20,
      immunity: 20,
      conditioning: 1.0,
    };

    const cvCamp = Number(initialAttributes.cellVitality) || 20;
    const msCamp = Number(initialAttributes.muscleStrength) || 20;
    const mfCamp = Number(initialAttributes.mentalForce) || 20;
    const initialMaxStaminaCamp = StoryParserUtil.calculateMaxStamina(
      { cellVitality: cvCamp, muscleStrength: msCamp, mentalForce: mfCamp },
      starterSkills || []
    );
    const initialStaminaStateCamp = StaminaEngineService.updateStamina({
      elapsedTimeMinutes: 0,
      activity: 'RESTING',
      previousStaminaValue: { current: initialMaxStaminaCamp, max: initialMaxStaminaCamp },
      character: {
        attributes: {
          cellVitality: cvCamp,
          muscleStrength: msCamp,
          mentalForce: mfCamp,
        }
      }
    });

    return {
      id: campaignId,
      name: `${character.name || 'Người chơi'} - ${worldName}`,
      status: 'active',
      eventSeq: 1,
      isHellMode: !!isHellMode,
      writingStyle: writingStyle || 'creative_free',
      movieWorldPacingBudget: {
        worldName,
        currentTurns: 1,
        maxTurns: isHellMode ? 35 : 40,
        allocatedActs: {
          act1Threshold: 12,
          act2Threshold: isHellMode ? 24 : 28,
          act3Threshold: isHellMode ? 35 : 40,
        },
        currentAct: 1,
      },
      sidebar: {
        eventSeq: 1,
        sceneContext: {
          timeLabel: timelinePosition || 'Ngày 1 - 08:00',
          locationLabel: worldName,
          locationDetail: entryLocation,
          updatedEventSeq: 1,
        },
        character: {
          name: character.name || 'Người chơi',
          publicIdentity: character.occupation || 'Tân binh sinh tồn',
          stamina: { current: initialMaxStaminaCamp, max: initialMaxStaminaCamp },
          staminaState: initialStaminaStateCamp,
          badStatuses: [],
        },
        attributes: {
          intelligence: { base: Number(initialAttributes.intelligence) || 20, current: Number(initialAttributes.intelligence) || 20 },
          mentalForce: { base: Number(initialAttributes.mentalForce) || 20, current: Number(initialAttributes.mentalForce) || 20 },
          neuralReflex: { base: Number(initialAttributes.neuralReflex) || 20, current: Number(initialAttributes.neuralReflex) || 20 },
          muscleStrength: { base: Number(initialAttributes.muscleStrength) || 20, current: Number(initialAttributes.muscleStrength) || 20 },
          cellVitality: { base: Number(initialAttributes.cellVitality) || 20, current: Number(initialAttributes.cellVitality) || 20 },
          immunity: { base: Number(initialAttributes.immunity) || 20, current: Number(initialAttributes.immunity) || 20 },
          conditioning: { base: Number(initialAttributes.conditioning) || 1.0, current: Number(initialAttributes.conditioning) || 1.0 },
        },
        assets: {
          rewardPoints: 0,
          sidePlotDetails: {},
          lastUpdatedEventSeq: 1,
        },
        skillsSummary: { knownCount: starterSkills.length, lastRefreshedEventSeq: 1 },
        statusSummary: { mentalState: { label: 'Tỉnh táo' }, bodyState: { label: 'Khỏe mạnh' }, activeIssueCount: 0 },
        inventorySummary: { carriedCount: starterItems.length, lastUpdatedEventSeq: 1 },
        codexSummary: { entryCount: initialCodexEntries.length, lastOptimizedAt: now },
        npcSummary: { squadCount: totalSquadCount, nativeCount: 0, lastUpdatedEventSeq: 1 },
      },
      narratives: [
        GodSystemNotificationService.attachToPayload({
          eventSeq: 1,
          narrative: openingNarrative,
          createdAt: now,
        }, openingAnnouncement),
      ],
      missions: normalizedMissions,
      codexEntries: initialCodexEntries,
      npcs: squadRoster,
    };
  }

  /**
   * Initializes a campaign starting directly in the God Space (after completing a movie world).
   * In God Space: 0 active missions, 10 days of rest and preparation, spending points at the God Sphere.
   */
  static async initializeGodSpace(
    character: any,
    rewardPoints: number,
    sidePlots: any,
    teammates: any[],
    apiKey: string,
    modelId: string,
    providerId: string,
    writingStyle?: string
  ) {
    const campaignId = `camp_${Date.now()}`;
    const now = new Date().toISOString();

    const formattedSideplots = Object.entries(sidePlots || { F: 0, D: 0, C: 0, B: 0, A: 0, S: 0, SS: 0, SSS: 0 })
      .filter(([_, count]) => Number(count) > 0)
      .map(([rank, count]) => `${count} Chi tiết phụ tuyến Cấp ${rank}`)
      .join(', ') || 'Không có';

    let openingNarrative = '';
    let openingAnnouncement = '';

    try {
      const selectedStyle = character?.writingStyle || writingStyle || 'creative_free';
      const promptText = PromptBuilderService.buildGodSpaceOpeningWriterPrompt(
        character,
        Number(rewardPoints) || 0,
        formattedSideplots,
        (teammates || []).length,
        selectedStyle
      );

      const response = await callAIProvider({
        providerId,
        modelId,
        apiKey,
        systemInstruction: GOD_SPACE_WRITER_SYSTEM_PROMPT,
        prompt: promptText,
        isJsonMode: true,
      });

      let extractedProse = '';
      try {
        const parsed = CommonJsonParser.parse<any>(response, { contextName: 'Genesis Opening AI' });
        if (typeof parsed === 'string') {
          extractedProse = parsed;
        } else if (parsed && typeof parsed === 'object') {
          extractedProse = parsed.narrative || parsed.story || parsed.prose || parsed.content || parsed.openingNarrative || parsed.opening || parsed.text || '';
          openingAnnouncement = GodSystemNotificationService.normalize(parsed) || '';
        }
      } catch (parseErr) {
        console.warn('[GenesisController] God Space JSON parse fallback:', parseErr);
      }

      if (!extractedProse) {
        const match = response.match(/"(?:narrative|story|prose|content|openingNarrative|text)"\s*:\s*"((?:[^"\\]|\\.)*)"/s);
        if (match && match[1]) {
          try {
            extractedProse = JSON.parse(`"${match[1]}"`);
          } catch {
            extractedProse = match[1].replace(/\\n/g, '\n').replace(/\\"/g, '"');
          }
        }
      }

      if (!extractedProse) {
        extractedProse = response;
      }

      openingNarrative = NarrativeSanitizerUtil.sanitizeProse(extractedProse);
    } catch (err) {
      console.error('[GenesisController] AI God Space opening generation failed:', err);
      throw new Error('Không thể khởi tạo cảnh Không Gian Chủ Thần từ AI. Vui lòng kiểm tra API Key hoặc thử lại.');
    }

    if (!openingNarrative) {
      throw new Error('AI không tạo được đoạn dẫn nhập cho Không Gian Chủ Thần.');
    }

    const starterItems: any[] = [];
    if (character.basicItems) {
      const itemsList = Array.isArray(character.basicItems)
        ? character.basicItems
        : character.basicItems.split(',').map((it: string) => it.trim()).filter(Boolean);

      itemsList.forEach((item: string, idx: number) => {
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
      basicItems: Array.isArray(character.basicItems) ? character.basicItems.join(', ') : character.basicItems,
      attributes: character.attributes || { intelligence: 20, mentalForce: 20, neuralReflex: 20, muscleStrength: 20, cellVitality: 20, immunity: 20 },
    }, async (context) => {
      return CapabilityInferenceStrategy.inferCandidateCapabilitiesWithAI(context, async (promptText, systemPrompt) => {
        const response = await callAIProvider({
          providerId,
          modelId,
          apiKey,
          systemInstruction: systemPrompt,
          prompt: promptText,
          isJsonMode: true,
        });
        return response;
      });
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
        archetype: t.archetype || 'Thành viên tiểu đội sinh tồn',
        status: t.status || 'active',
      };
      return NPCUtil.normalizeNPC(rawNpc, 'squad_teammate');
    });

    const initialCodexEntries = [
      { id: 'codex_god_sphere', name: 'Quả Cầu Chủ Thần', title: 'Quả Cầu Chủ Thần', description: 'Thành phần cốt lõi của Không Gian Chủ Thần, nơi thực hiện trao đổi, chữa trị và tra cứu.', kind: 'concept', tags: ['Chủ Thần'] },
      { id: 'codex_god_space', name: 'Không Gian Chủ Thần', title: 'Không Gian Chủ Thần', description: 'Nơi sinh tồn viên nghỉ ngơi và chuẩn bị trong 10 ngày sau mỗi bộ phim.', kind: 'location', tags: ['An Toàn'] },
      ...starterItems,
      ...starterSkills
    ];

    const initialMaxStaminaGod = StoryParserUtil.calculateMaxStamina(
      { cellVitality: 20, muscleStrength: 20, mentalForce: 20 },
      starterSkills || []
    );
    const initialStaminaStateGod = StaminaEngineService.updateStamina({
      elapsedTimeMinutes: 0,
      activity: 'RESTING',
      previousStaminaValue: { current: initialMaxStaminaGod, max: initialMaxStaminaGod },
      character: { attributes: { cellVitality: 20, muscleStrength: 20, mentalForce: 20 } }
    });

    return {
      id: campaignId,
      name: `[God Space] ${character.name || 'Người chơi'}`,
      status: 'active',
      eventSeq: 1,
      sidebar: {
        eventSeq: 1,
        sceneContext: { timeLabel: 'Nghỉ ngơi - Ngày 1', locationLabel: 'Không gian Chủ Thần', locationDetail: 'Quảng trường đá trắng / Quả Cầu Chủ Thần', updatedEventSeq: 1 },
        character: {
          name: character.name || 'Người chơi',
          publicIdentity: character.occupation || 'Sinh tồn viên',
          stamina: { current: initialMaxStaminaGod, max: initialMaxStaminaGod },
          staminaState: initialStaminaStateGod,
          badStatuses: []
        },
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
      narratives: [
        GodSystemNotificationService.attachToPayload({
          eventSeq: 1,
          narrative: openingNarrative,
          createdAt: now,
        }, openingAnnouncement),
      ],
      missions: [],
      codexEntries: initialCodexEntries,
      npcs: normalizedTeammates,
    };
  }
}
