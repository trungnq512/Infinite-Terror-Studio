import { CommonJsonParser } from '../utils/common-json-parser.util.js';
import { callAIProvider } from '../services/ai-provider-runner.service.js';
import { NPCUtil, isScenarioNPC, isNpcDeceased } from '../../app/core/models/NPC.js';
import { NpcRegistryService } from '../services/npc-registry.service.js';
import { CodexController } from './codex.controller.js';
import { SkillEngineService } from '../../app/core/skill-engine/skill-engine.service.js';
import { StoryParserUtil } from '../../app/core/utils/story-parser.util.js';
import { StaminaEngineService } from '../../app/core/fatigue-engine/fatigue-engine.service.js';
import { CapabilityInferenceStrategy } from '../../app/core/skill-engine/strategies/inference-handler.strategy.js';
import { PromptBuilderService } from '../services/prompt-builder.service.js';
import {
  WORLD_GENESIS_SIMULATION_SYSTEM_PROMPT,
  WORLD_GENESIS_WRITER_SYSTEM_PROMPT,
  GOD_SPACE_WRITER_SYSTEM_PROMPT,
} from '../prompts/prompt-templates.js';
import { NarrativeSanitizerUtil } from '../../app/core/utils/narrative-sanitizer.util.js';
import { GodSystemNotificationService } from '../../app/core/services/god-system-notification.service.js';
import { loadInitializedDocsData } from '../docs-loader.js';
import { createSafeSidePlotDetails } from '../../app/core/models/game-entities.model.js';
import { ConfirmedMovieWorld } from '../../types.js';
import { RagChunk } from '../../app/core/models/rag.models.js';
import { MovieWorldRagService } from '../services/movie-world-rag.service.js';
import { MissionUtil } from '../../app/core/models/mission.js';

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

    const confirmedMovieWorld: ConfirmedMovieWorld | null =
      character?.selectedMovieWorld && typeof character.selectedMovieWorld === 'object' && String(character.selectedMovieWorld.title || '').trim()
        ? (character.selectedMovieWorld as ConfirmedMovieWorld)
        : null;

    const customWorldId = confirmedMovieWorld
      ? MovieWorldRagService.slugifyWorldId(confirmedMovieWorld.title, confirmedMovieWorld.releaseYear)
      : '';

    const simulationPrompt = PromptBuilderService.buildWorldGenesisSimulationPrompt(
      character,
      isHellMode,
      writingStyle,
      Date.now() % 1000000,
      ragSimulationPromptBlock,
      confirmedMovieWorld
    );

    let parsedSimData: any = null;
    let worldRagChunks: RagChunk[] = [];

    const simCallPromise = (async () => {
      try {
        const simResponse = await callAIProvider({
          providerId,
          modelId,
          apiKey,
          systemInstruction: WORLD_GENESIS_SIMULATION_SYSTEM_PROMPT,
          prompt: simulationPrompt,
          isJsonMode: true,
          temperature: 0.7,
          maxOutputTokens: 8192,
        });

        parsedSimData = CommonJsonParser.parse(simResponse, { contextName: 'Genesis Simulation AI' });
      } catch (err) {
        console.warn('[GenesisController] AI Genesis simulation generation warning, attempting fallback recovery:', err);
      }
    })();

    const worldRagPromise = confirmedMovieWorld
      ? MovieWorldRagService.extractWorldDossierToRagChunks({
          world: confirmedMovieWorld,
          worldId: customWorldId,
          providerId,
          modelId,
          apiKey,
        }).catch((ragErr) => {
          console.warn('[GenesisController] World dossier extraction fallback:', ragErr);
          return [] as RagChunk[];
        })
      : Promise.resolve([] as RagChunk[]);

    const [, extractedRagChunks] = await Promise.all([simCallPromise, worldRagPromise]);
    worldRagChunks = extractedRagChunks;

    // Unwrap common JSON envelope structures (array, simulation, data, result)
    let simDataObj: any = parsedSimData;
    if (Array.isArray(simDataObj) && simDataObj.length > 0) {
      simDataObj = simDataObj[0];
    }
    if (simDataObj && typeof simDataObj === 'object') {
      if (simDataObj.simulation && typeof simDataObj.simulation === 'object' && !Array.isArray(simDataObj.simulation)) {
        simDataObj = { ...simDataObj, ...simDataObj.simulation };
      }
      if (simDataObj.data && typeof simDataObj.data === 'object' && !Array.isArray(simDataObj.data)) {
        simDataObj = { ...simDataObj, ...simDataObj.data };
      }
      if (simDataObj.result && typeof simDataObj.result === 'object' && !Array.isArray(simDataObj.result)) {
        simDataObj = { ...simDataObj, ...simDataObj.result };
      }
    }

    let scenarioObj: any = simDataObj?.scenario;
    if (typeof scenarioObj === 'string') {
      scenarioObj = { worldName: scenarioObj };
    } else if (!scenarioObj || typeof scenarioObj !== 'object') {
      scenarioObj = {};
    }

    let worldName = String(
      (confirmedMovieWorld ? confirmedMovieWorld.title : '') ||
      scenarioObj.worldName ||
      scenarioObj.name ||
      scenarioObj.movieName ||
      scenarioObj.movie ||
      scenarioObj.title ||
      simDataObj?.worldName ||
      simDataObj?.movieName ||
      simDataObj?.movie ||
      simDataObj?.title ||
      ''
    ).trim();

    const releaseYear = Number(confirmedMovieWorld?.releaseYear || scenarioObj.releaseYear) || 0;
    const entryLocation = scenarioObj.entryLocation || confirmedMovieWorld?.entryLocation || '';
    const timelinePosition = scenarioObj.timelinePosition || confirmedMovieWorld?.timelinePosition || '';
    const teamRole = scenarioObj.teamRole || '';
    const resolvedWorldId = customWorldId || MovieWorldRagService.slugifyWorldId(worldName, releaseYear);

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

    const starterSkillsPromise = (async () => {
      const candidateSimSkills = Array.isArray(simDataObj?.skills) && simDataObj.skills.length > 0
        ? simDataObj.skills
        : (Array.isArray(simDataObj?.character?.skills) && simDataObj.character.skills.length > 0
          ? simDataObj.character.skills
          : (Array.isArray(simDataObj?.starterSkills) && simDataObj.starterSkills.length > 0
            ? simDataObj.starterSkills
            : (Array.isArray(parsedSimData?.skills) && parsedSimData.skills.length > 0 ? parsedSimData.skills : [])));

      if (candidateSimSkills.length > 0) {
        return candidateSimSkills.map((s: any, idx: number) => ({
          id: `skill-start-${idx}`,
          name: s.name || s.title || '',
          title: s.name || s.title || '',
          description: s.description || '',
          category: s.category || 'active',
          kind: 'skill',
          tags: ['starter-skill', s.category || 'active'],
        }));
      }

      const inferredCapabilities = await SkillEngineService.inferStartingSkills({
        name: character.name || '',
        age: Number(character.age) || 0,
        occupation: character.occupation || '',
        background: character.background || '',
        bgOrigin: character.bgOrigin,
        bgPersonality: character.bgPersonality,
        bgTurningPoint: character.bgTurningPoint,
        humanTalents: character.humanTalents,
        basicItems: Array.isArray(character.basicItems) ? character.basicItems.join(', ') : character.basicItems,
        attributes: parsedSimData?.attributes || character.attributes || {},
      }, async (context) => {
        return CapabilityInferenceStrategy.inferCandidateCapabilitiesWithAI(context, async (promptText, systemPrompt) => {
          const response = await callAIProvider({
            providerId,
            modelId,
            apiKey,
            systemInstruction: systemPrompt,
            prompt: promptText,
            isJsonMode: true,
            maxOutputTokens: 2048,
          });
          return response;
        });
      });

      return SkillEngineService.toUiSkillModelList(inferredCapabilities).map((s, idx) => ({
        id: `skill-start-${idx}`,
        name: s.name,
        title: s.name,
        description: s.description,
        category: s.category,
        kind: 'skill',
        tags: ['starter-skill', s.category],
      }));
    })();

    const rawNewbiesList = Array.isArray(simDataObj?.newbies)
      ? simDataObj.newbies
      : (Array.isArray(simDataObj?.rookieNpcs) ? simDataObj.rookieNpcs : (Array.isArray(simDataObj?.rookies) ? simDataObj.rookies : []));

    const guidePriv = scenarioObj.guidePrivateProfile || simDataObj?.guidePrivateProfile || {};
    const guideResolvedName = String(
      guidePriv.name || scenarioObj.guideName || simDataObj?.guideName || ''
    ).trim();
    const guidePublicDesc = String(
      scenarioObj.guideDisplayDescriptor || simDataObj?.guideDisplayDescriptor || simDataObj?.guidePublicDescription || guidePriv.appearance || ''
    ).trim();
    const guideVisibleContext = String(scenarioObj.guideVisibleDescription || simDataObj?.guideVisibleDescription || '').trim();

    const rawNewbies = rawNewbiesList.filter((newbie: any) => {
      if (!newbie || typeof newbie !== 'object') return false;
      const nbId = String(newbie.entityId || newbie.npcId || newbie.id || '').trim().toLowerCase();
      if (nbId === 'squad_1' || newbie.isGuide === true) return false;
      const nbName = String(newbie.privateProfile?.name || newbie.name || newbie.npcName || '').trim().toLowerCase();
      if (guideResolvedName && nbName && nbName === guideResolvedName.toLowerCase()) return false;
      return true;
    });

    const guideEffectiveName = guideResolvedName || guidePublicDesc;
    const guideNpc = NPCUtil.normalizeNPC({
      npcId: 'squad_1',
      npcName: guideEffectiveName,
      npcType: 'squad_teammate',
      trust: guidePriv.trust,
      affection: guidePriv.affection,
      respect: guidePriv.respect,
      relationship: guidePriv.relationship,
      description: guideVisibleContext ? `${guideEffectiveName} (${guidePublicDesc}): ${guideVisibleContext}` : guidePublicDesc,
      skills: Array.isArray(scenarioObj.guideSkills) && scenarioObj.guideSkills.length > 0
        ? scenarioObj.guideSkills
        : (Array.isArray(guidePriv.skills) ? guidePriv.skills : (guidePriv.talent ? [guidePriv.talent] : [])),
      equipment: Array.isArray(scenarioObj.guideEquipment) && scenarioObj.guideEquipment.length > 0
        ? scenarioObj.guideEquipment
        : (Array.isArray(guidePriv.equipment) ? guidePriv.equipment : []),
      archetype: guidePriv.occupation || '',
      status: guidePriv.status || '',
      psychologicalState: guidePriv.psychologicalState || guidePriv.personality || '',
      behaviorState: guidePriv.behaviorState,
      shopSentimentAnalysis: guidePriv.shopSentimentAnalysis,
      publicProfile: {
        appearance: guidePublicDesc,
        status: guidePriv.status || ''
      },
      privateProfile: {
        name: guideResolvedName,
        occupation: guidePriv.occupation || '',
        background: guidePriv.background || '',
        talent: guidePriv.talent || ''
      }
    }, 'squad_teammate');

    const rookieNpcs = rawNewbies.map((newbie: any, idx: number) => {
      const pub = newbie.publicProfile || {};
      const priv = newbie.privateProfile || {};
      const rookieName = String(priv.name || newbie.name || newbie.npcName || '').trim();
      const rookieApp = String(pub.appearance || newbie.appearance || newbie.description || '').trim();
      const rookieOcc = String(priv.occupation || newbie.occupation || '').trim();
      const rookieBg = String(priv.background || newbie.background || '').trim();
      const rawEq = newbie.equipment || priv.equipment;
      const rookieEq = Array.isArray(rawEq)
        ? rawEq.map((e: any) => String(e?.name || e).trim()).filter(Boolean)
        : [];
      const rookieSkills = Array.isArray(newbie.skills) && newbie.skills.length > 0
        ? newbie.skills
        : (priv.talent ? [priv.talent] : []);

      return NPCUtil.normalizeNPC({
        npcId: newbie.entityId || `squad_${idx + 2}`,
        npcName: rookieName || rookieApp,
        npcType: 'squad_teammate',
        trust: newbie.trust,
        affection: newbie.affection,
        respect: newbie.respect,
        relationship: newbie.relationship,
        description: rookieApp,
        skills: rookieSkills,
        equipment: rookieEq,
        archetype: rookieOcc,
        status: pub.status || newbie.status || '',
        psychologicalState: newbie.psychologicalState || priv.personality || '',
        behaviorState: newbie.behaviorState,
        shopSentimentAnalysis: newbie.shopSentimentAnalysis,
        publicProfile: {
          appearance: rookieApp,
          status: pub.status || newbie.status || ''
        },
        privateProfile: {
          name: rookieName,
          occupation: rookieOcc,
          background: rookieBg,
          talent: priv.talent || ''
        }
      }, 'squad_teammate');
    }).filter((r: any) => Boolean(r.npcName || r.description));

    const squadRoster = [
      ...(guideNpc.npcName || guideNpc.description ? [guideNpc] : []),
      ...rookieNpcs,
    ];
    const totalSquadCount = 1 + squadRoster.length; // 1 Player + Guide + Rookies

    const rawMissions = Array.isArray(simDataObj?.missions)
      ? simDataObj.missions
      : (Array.isArray(scenarioObj?.missions) ? scenarioObj.missions : []);

    const normalizedMissions = MissionUtil.reconcileMissions(
      rawMissions.map((m: any, idx: number) => {
        const isMain = m.isMain === true || m.isMainMission === true || (idx === 0 && m.isMainMission !== false && m.isMain !== false);
        const goalText = String(m.goal || m.description || 'Sinh tồn và hoàn thành chỉ thị Chủ Thần.').trim();
        return {
          id: m.id || (isMain ? 'mission_main_1' : `mission_side_${idx + 1}`),
          title: m.title || (isMain ? `Nhiệm vụ chính: Sinh tồn tại ${worldName || 'Thế giới phim'}` : `Nhiệm vụ phụ ${idx + 1}`),
          description: m.description || '',
          goal: goalText,
          reward: m.reward || (isMain ? '1.000 điểm thưởng' : '500 điểm thưởng'),
          failurePenalty: m.failurePenalty || m.penalty || '',
          type: isMain ? 'main' : 'side',
          status: (m.status === 'completed' || m.status === 'failed' || m.status === 'hidden') ? m.status : 'active',
          isMainMission: isMain,
          isMain,
          worldName: worldName || undefined,
          progressPercentage: Number(m.progressPercentage ?? m.progress ?? 0) || 0,
          discoveredAtEventSeq: 1,
          history: [
            {
              turnSeq: 1,
              actionSummary: 'Chủ Thần kích hoạt nhiệm vụ',
              impactDescription: `Khởi tạo mục tiêu: "${goalText}"`,
              impactType: 'neutral' as const,
              progressPercentage: Number(m.progressPercentage ?? m.progress ?? 0) || 0,
              status: 'active' as const,
            }
          ],
          latestProgressSummary: `Khởi tạo mục tiêu: "${goalText}"`,
        };
      }),
      worldName || undefined
    );

    const primaryMainMission = normalizedMissions.find((m) => m.isMainMission || m.isMain) || normalizedMissions[0];
    let openingAnnouncement = GodSystemNotificationService.formatOpeningNotice(
      worldName,
      teamRole,
      totalSquadCount,
      primaryMainMission?.goal || ''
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
        timelinePosition,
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
            `- Cựu binh dẫn đường (ID: squad_1, diện mạo: "${guidePublicDesc}") có tên thật là "${guideResolvedName}". Khi anh ta mở lời tự xưng tên/giới thiệu trong 1 phút màng bảo hộ, BẮT BUỘC xưng đúng tên "${guideResolvedName}".`,
            rookieDirectives ? `- Danh sách tên thật các tân binh trong hồ sơ:\n${rookieDirectives}` : '',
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
        maxOutputTokens: 8192,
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

      if (extractedProse && typeof extractedProse === 'string' && (extractedProse.trim().startsWith('{') || extractedProse.includes('```'))) {
        try {
          const cleaned = CommonJsonParser.cleanMarkdownJson(extractedProse);
          const parsed = JSON.parse(cleaned);
          if (parsed && typeof parsed === 'object') {
            extractedProse = parsed.narrative || parsed.story || parsed.prose || parsed.content || extractedProse;
          }
        } catch {
          const match = extractedProse.match(/"(?:narrative|story|prose|content|openingNarrative|text)"\s*:\s*"((?:[^"\\]|\\.)*)"/s);
          if (match && match[1]) {
            try {
              extractedProse = JSON.parse(`"${match[1]}"`);
            } catch {
              extractedProse = match[1].replace(/\\n/g, '\n').replace(/\\"/g, '"');
            }
          }
        }
      }

      const trimmedRawProse = extractedProse.trim();
      const endsWithTerminalPunctuation = /[.!?…"”’']\s*$/.test(trimmedRawProse);
      if (!endsWithTerminalPunctuation && trimmedRawProse.length > 100) {
        try {
          const tailSnippet = trimmedRawProse.slice(-150);
          const continuationPrompt = `Đoạn văn mở đầu sau đây đang viết dở thì bị gián đoạn ở những từ cuối:
"...${tailSnippet}"

YÊU CẦU: Hãy viết tiếp phần còn lại từ ngay sau cụm từ bị ngắt để hoàn thành trọn vẹn câu nói/phân cảnh mở đầu (khoảng 150-300 từ).
LƯU Ý QUAN TRỌNG:
- Bắt đầu viết tiếp ngay lập tức, KHÔNG lặp lại phần đã viết ở trên.
- Đảm bảo câu văn kết thúc trọn vẹn với dấu câu (. hoặc ! hoặc ?).
- Trả về DUY NHẤT JSON hợp lệ theo định dạng: { "continuationProse": "Đoạn văn viết tiếp thuần túy tiếng Việt..." }`;

          const continuationResponse = await callAIProvider({
            providerId,
            modelId,
            apiKey,
            prompt: continuationPrompt,
            systemInstruction: 'Bạn là nhà văn tiểu thuyết tiếp tục viết đoạn văn đang dở. Trả về DUY NHẤT JSON { "continuationProse": "..." } bằng tiếng Việt thuần túy kết thúc bằng dấu câu hoàn chỉnh.',
            temperature: 0.7,
            isJsonMode: true,
            maxOutputTokens: 1024,
          });

          let extractedContinuation = '';
          try {
            const parsedContinuation = CommonJsonParser.parse<any>(continuationResponse, { contextName: 'Genesis Continuation Writer' });
            extractedContinuation = String(
              parsedContinuation?.continuationProse ||
              parsedContinuation?.narrative ||
              parsedContinuation?.text ||
              parsedContinuation?.content ||
              ''
            ).trim();
          } catch {
            extractedContinuation = String(continuationResponse || '').trim();
          }

          if (extractedContinuation.length > 10) {
            const cleanContinuation = NarrativeSanitizerUtil.sanitizeProse(extractedContinuation);
            extractedProse = trimmedRawProse + ' ' + cleanContinuation;
          }
        } catch (contErr) {
          console.error('[GenesisController] Lỗi khi gọi AI nối tiếp văn bản:', contErr);
        }
      }

      openingNarrative = NarrativeSanitizerUtil.sanitizeProse(extractedProse);
    } catch (narrativeErr) {
      console.warn('[GenesisController] AI Opening narrative generation error:', narrativeErr);
      throw narrativeErr;
    }

    const simNativeNpcs = Array.isArray(simDataObj?.nativeNpcs)
      ? simDataObj.nativeNpcs
      : (Array.isArray(simDataObj?.npcs) ? simDataObj.npcs : (Array.isArray(scenarioObj?.nativeNpcs) ? scenarioObj.nativeNpcs : []));

    const aiCodexEntries = Array.isArray(simDataObj?.codexEntries) ? simDataObj.codexEntries : [];
    let extractedOpeningCodex: any[] = aiCodexEntries;
    let extractedOpeningEntities: any[] = [];

    if (openingNarrative) {
      try {
        const extractionResult = await CodexController.extractStructuredEntities(
          openingNarrative,
          [...aiCodexEntries, ...starterItems],
          apiKey,
          modelId,
          1,
          providerId
        );
        if (Array.isArray(extractionResult.codexEntries) && extractionResult.codexEntries.length > 0) {
          extractedOpeningCodex = extractionResult.codexEntries;
        }
        if (Array.isArray(extractionResult.entities)) {
          extractedOpeningEntities = extractionResult.entities;
        }
      } catch (extErr) {
        console.warn('[GenesisController] Opening narrative entity extraction warning:', extErr);
      }
    }

    const initialNpcs = NpcRegistryService.registerAndTickSceneCharacters({
      existingNpcs: squadRoster,
      narrativeText: openingNarrative,
      playerCharacterName: character.name || '',
      npcUpdates: simNativeNpcs,
      codexEntries: extractedOpeningCodex,
      extractedEntities: extractedOpeningEntities,
      newbies: rawNewbies,
      eventSeq: 1,
      worldIndex: 1,
    });

    const initialAttributes = simDataObj?.attributes || character.attributes || {};

    const starterSkills = await starterSkillsPromise;

    const existingEntryIds = new Set(extractedOpeningCodex.map((e: any) => e?.id || e?.name));
    const initialCodexEntries = [
      ...extractedOpeningCodex,
      ...starterItems.filter((it: any) => !existingEntryIds.has(it.id) && !existingEntryIds.has(it.name)),
      ...starterSkills,
    ];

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
      name: worldName || 'Chiến dịch sinh tồn',
      worldId: resolvedWorldId,
      status: 'active',
      eventSeq: 1,
      isHellMode: !!isHellMode,
      writingStyle: writingStyle || 'creative_free',
      ...(confirmedMovieWorld ? { selectedMovieWorld: confirmedMovieWorld } : {}),
      ...(worldRagChunks.length > 0 ? { worldRagChunks } : {}),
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
          sidePlotDetails: createSafeSidePlotDetails(),
          lastUpdatedEventSeq: 1,
        },
        skillsSummary: { knownCount: starterSkills.length, lastRefreshedEventSeq: 1 },
        statusSummary: { mentalState: { label: 'Tỉnh táo' }, bodyState: { label: 'Khỏe mạnh' }, activeIssueCount: 0 },
        inventorySummary: { carriedCount: starterItems.length, lastUpdatedEventSeq: 1 },
        codexSummary: { entryCount: initialCodexEntries.length, lastOptimizedAt: now },
        npcSummary: {
          squadCount: initialNpcs.filter(n => n.npcType === 'squad_teammate').length,
          nativeCount: initialNpcs.filter(n => n.npcType === 'native_npc').length,
          lastUpdatedEventSeq: 1,
        },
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
      npcs: initialNpcs,
      newbies: rawNewbies,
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
      console.warn('[GenesisController] AI God Space opening generation warning, using canon fallback:', err);
    }

    if (!openingNarrative) {
      openingNarrative = `Một luồng ánh sáng chói lòa bao phủ toàn bộ thị giác, xua tan mùi máu tanh và khói lửa của chiến trường sinh tử. Khi đôi chân bạn chạm vào mặt sàn đá cẩm thạch trắng lạnh lẽo, bạn nhận ra mình đã bình an trở về Không Gian Chủ Thần.\n\nPhía trên bầu trời đen tuyền vô tận, Quả Cầu Chủ Thần (God Sphere) rực rỡ tỏa ra ánh sáng ấm áp, chữa lành các vết thương thể xác và tinh thần. Toàn đội có đúng 10 ngày nghỉ ngơi, trao đổi trang bị, nâng cấp huyết thống và kỹ năng trước khi bước vào nhiệm vụ kinh hoàng tiếp theo.`;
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
      const isNative = t.npcType === 'native_npc' || isScenarioNPC(t) || String(t.npcId || '').startsWith('world_');
      const isDead = isNpcDeceased(t.status);
      const rawNpc = {
        npcId: t.npcId || (isNative ? `world_past_${idx + 1}` : `squad_${idx + 1}`),
        npcName: t.npcName || (isNative ? `Nhân vật bản địa ${idx + 1}` : `Đồng đội ${idx + 1}`),
        npcType: isNative ? 'native_npc' : 'squad_teammate',
        trust: t.trust ?? (isNative ? 50 : 60),
        affection: t.affection ?? (isNative ? 50 : 60),
        respect: t.respect ?? (isNative ? 50 : 60),
        relationship: t.relationship || { affection: t.affection || 50, trust: t.trust || 50, respect: t.respect || 50, attraction: 20, familiarity: 40, resentment: 0 },
        relationshipHistory: t.relationshipHistory || [],
        relationshipMemories: t.relationshipMemories || [],
        description: t.description || (isNative ? 'Cư dân bản địa thế giới phim trước.' : 'Đồng đội sinh tồn.'),
        skills: Array.isArray(t.skills) ? t.skills : [],
        equipment: Array.isArray(t.equipment) ? t.equipment : [],
        archetype: t.archetype || (isNative ? 'Bản địa' : 'Thành viên tiểu đội sinh tồn'),
        status: isNative ? (isDead ? 'deceased' : 'inactive') : (t.status || 'active'),
        psychologicalState: isNative ? (isDead ? 'Đã tử vong' : 'Ở lại thế giới phim trước (Inactive)') : (t.psychologicalState || 'Tỉnh táo'),
        lastActionSummary: t.lastActionSummary || (isNative ? 'Ở lại thế giới phim trước. Toàn bộ tương tác và thiện cảm được bảo lưu.' : undefined),
      };
      return NPCUtil.normalizeNPC(rawNpc, isNative ? 'native_npc' : 'squad_teammate');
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
      name: 'Không Gian Chủ Thần',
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
        assets: { rewardPoints: Number(rewardPoints) || 0, sidePlotDetails: createSafeSidePlotDetails(sidePlots), lastUpdatedEventSeq: 1 },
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
