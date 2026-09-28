import { CommonJsonParser } from '../utils/common-json-parser.util.js';
import { callAIProvider } from '../services/ai-provider-runner.service.js';
import { NPCUtil, isScenarioNPC, isNpcDeceased } from '../../app/core/models/NPC.js';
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
import { MovieWorldPoolService } from '../services/movie-world-pool.service.js';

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
        maxOutputTokens: 4096,
      });

      parsedSimData = CommonJsonParser.parse(simResponse, { contextName: 'Genesis Simulation AI' });
    } catch (err) {
      console.warn('[GenesisController] AI Genesis simulation generation warning, attempting fallback recovery:', err);
    }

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

    // If worldName is missing or invalid, gracefully fallback to canon movie pool
    if (!worldName || worldName.toLowerCase() === 'undefined' || worldName.toLowerCase() === 'null') {
      const fallbackMovie = MovieWorldPoolService.rollRandomMovieWorld({ character, isHellMode });
      worldName = fallbackMovie.vietnameseTitle || fallbackMovie.title;
      if (!scenarioObj.entryLocation) scenarioObj.entryLocation = fallbackMovie.entryLocation;
      if (!scenarioObj.timelinePosition) scenarioObj.timelinePosition = fallbackMovie.timelinePosition;
    }

    const releaseYear = Number(scenarioObj.releaseYear) || 2000;
    const entryLocation = scenarioObj.entryLocation || 'Bên trong khu vực màng bảo hộ 1 phút';
    const timelinePosition = scenarioObj.timelinePosition || 'Ngày 1 - 08:00';
    const teamRole = scenarioObj.teamRole || 'Tiểu đội sinh tồn nhập cảnh';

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
      // 1. If simulation already provided starter skills, use them directly (saves 20-30s and prevents timeouts)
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
          name: s.name || s.title || `Kỹ năng ${idx + 1}`,
          title: s.name || s.title || `Kỹ năng ${idx + 1}`,
          description: s.description || 'Kỹ năng khởi đầu',
          category: s.category || 'active',
          kind: 'skill',
          tags: ['starter-skill', s.category || 'active'],
        }));
      }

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
      } catch (skillErr) {
        console.warn('[GenesisController] Skill inference AI warning:', skillErr);
        return [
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
    })();

    const rawNewbies = Array.isArray(simDataObj?.newbies)
      ? simDataObj.newbies
      : (Array.isArray(simDataObj?.rookieNpcs) ? simDataObj.rookieNpcs : (Array.isArray(simDataObj?.rookies) ? simDataObj.rookies : []));

    const guidePublicDesc = scenarioObj.guideDisplayDescriptor || 'người cựu binh có vẻ ngoài trầm lặng và sắc bén';
    const guideVisibleContext = scenarioObj.guideVisibleDescription || 'đang đứng quan sát xung quanh với ánh mắt cảnh giác';
    const guidePriv = scenarioObj.guidePrivateProfile || {};
    const guideResolvedName = String(guidePriv.name || scenarioObj.guideName || 'Cựu binh').trim();

    const guideNpc = NPCUtil.normalizeNPC({
      npcId: 'squad_1',
      npcName: guideResolvedName !== 'Cựu binh' ? guideResolvedName : guidePublicDesc,
      npcType: 'squad_teammate',
      trust: 50,
      affection: 50,
      respect: 60,
      relationship: { affection: 50, trust: 50, respect: 60, attraction: 10, familiarity: 30, resentment: 0 },
      description: `${guideResolvedName} (${guidePublicDesc}): ${guideVisibleContext}. Đây là cựu binh đã sống sót qua các thế giới trước.`,
      skills: Array.isArray(scenarioObj.guideSkills) && scenarioObj.guideSkills.length > 0 ? scenarioObj.guideSkills : ['Kỹ năng sinh tồn cựu binh'],
      equipment: Array.isArray(scenarioObj.guideEquipment) && scenarioObj.guideEquipment.length > 0 ? scenarioObj.guideEquipment : ['Trang bị dã chiến cá nhân'],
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

    const inferRookieEquipment = (occupation: string, background: string, rawEq?: any): string[] => {
      if (Array.isArray(rawEq) && rawEq.length > 0 && !(rawEq.length === 1 && rawEq[0] === 'Vật dụng cá nhân')) {
        return rawEq.map((e: any) => String(e?.name || e).trim()).filter(Boolean);
      }
      const occ = `${occupation || ''} ${background || ''}`.toLowerCase();
      if (occ.includes('bác sĩ') || occ.includes('y tế') || occ.includes('y tá') || occ.includes('dược sĩ')) {
        return ['Túi sơ cứu y tế', 'Cồn sát khuẩn & Băng gạc', 'Kéo y tế'];
      }
      if (occ.includes('công an') || occ.includes('cảnh sát') || occ.includes('bảo vệ')) {
        return ['Gậy baton kim loại', 'Đèn pin chiến thuật', 'Điện thoại & Ví da'];
      }
      if (occ.includes('lính') || occ.includes('bộ đội') || occ.includes('đặc nhiệm') || occ.includes('sát thủ') || occ.includes('đánh thuê')) {
        return ['Dao găm dã chiến', 'Áo khoác rằn ri', 'Bật lửa & Dây thừng'];
      }
      if (occ.includes('sinh viên') || occ.includes('học sinh')) {
        return ['Ba lô đi học', 'Bình nước giữ nhiệt', 'Điện thoại thông minh'];
      }
      if (occ.includes('lập trình') || occ.includes('it') || occ.includes('kỹ sư')) {
        return ['Laptop dã chiến', 'Pin sạc dự phòng', 'Bộ phụ kiện & Cáp sạc'];
      }
      if (occ.includes('thợ máy') || occ.includes('cơ khí') || occ.includes('sửa chữa')) {
        return ['Bộ kìm & Cờ lê đa năng', 'Găng tay làm việc', 'Đèn pin mini'];
      }
      if (occ.includes('đầu bếp') || occ.includes('nấu ăn')) {
        return ['Dao bếp gấp gọn', 'Bật lửa gas', 'Gói gia vị cá nhân'];
      }
      if (occ.includes('huấn luyện viên') || occ.includes('thể thao') || occ.includes('vận động viên')) {
        return ['Bình nước thể thao', 'Thanh năng lượng', 'Băng quấn cổ tay'];
      }
      if (occ.includes('giáo viên') || occ.includes('nhà báo') || occ.includes('văn phòng')) {
        return ['Sổ tay ghi chép', 'Bút bi kim loại', 'Bình giữ nhiệt & Ví tiền'];
      }
      return ['Điện thoại di động', 'Bật lửa & Chìa khóa', 'Bình nước cá nhân'];
    };

    const rookieNpcs = rawNewbies.map((newbie: any, idx: number) => {
      const pub = newbie.publicProfile || {};
      const priv = newbie.privateProfile || {};
      const rookieName = String(priv.name || newbie.name || newbie.npcName || `Tân binh #${idx + 1}`).trim();
      const rookieApp = String(pub.appearance || newbie.description || `Thanh niên #${idx + 1}`).trim();
      const rookieOcc = priv.occupation || newbie.occupation || 'Người thường';
      const rookieBg = priv.background || newbie.background || 'Đến từ thế giới thực';
      const rookieEq = inferRookieEquipment(rookieOcc, rookieBg, newbie.equipment || priv.equipment);

      return NPCUtil.normalizeNPC({
        npcId: newbie.entityId || `squad_${idx + 2}`,
        npcName: rookieName,
        npcType: 'squad_teammate',
        trust: 45,
        affection: 45,
        respect: 45,
        relationship: { affection: 45, trust: 45, respect: 45, attraction: 10, familiarity: 20, resentment: 0 },
        description: `${rookieName} (${rookieApp}): Tân binh đến từ thế giới thực. Nghề nghiệp: ${rookieOcc}.`,
        skills: priv.talent ? [priv.talent] : [`Chuyên môn: ${rookieOcc}`],
        equipment: rookieEq,
        archetype: rookieOcc || 'Tân binh đời thường',
        status: pub.status || 'active',
        publicProfile: {
          appearance: rookieApp,
          status: pub.status || 'active'
        },
        privateProfile: {
          name: rookieName,
          occupation: rookieOcc,
          background: rookieBg,
          talent: priv.talent || `Chuyên môn: ${rookieOcc}`
        }
      }, 'squad_teammate');
    });

    const squadRoster = [guideNpc, ...rookieNpcs];
    const totalSquadCount = 1 + squadRoster.length; // 1 Player + Guide + Rookies

    const rawMissions = Array.isArray(simDataObj?.missions) && simDataObj.missions.length > 0
      ? simDataObj.missions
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

      // If extractedProse still contains raw JSON or markdown wrapping, cleanly extract the narrative string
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

      // TRUNCATION DETECTION & SEAMLESS CONTINUATION
      // If prose was cut off abruptly (e.g. ends with "Đây" or letters without punctuation), complete it via continuation.
      const trimmedRawProse = extractedProse.trim();
      const endsWithTerminalPunctuation = /[.!?…"”’']\s*$/.test(trimmedRawProse);
      if (!endsWithTerminalPunctuation && trimmedRawProse.length > 100) {
        console.warn('[GenesisController] Phát hiện văn bản mở đầu bị ngắt câu giữa chừng (thiếu dấu kết thúc câu). Đang gọi AI tiếp nối câu chuyện...');
        try {
          const tailSnippet = trimmedRawProse.slice(-150);
          const continuationPrompt = `Đoạn văn mở đầu sau đây đang viết dở thì bị gián đoạn ở những từ cuối:
"...${tailSnippet}"

YÊU CẦU: Hãy viết tiếp phần còn lại từ ngay sau cụm từ bị ngắt để hoàn thành trọn vẹn câu nói/phân cảnh mở đầu (khoảng 150-300 từ).
LƯU Ý QUAN TRỌNG:
- Bắt đầu viết tiếp ngay lập tức, KHÔNG lặp lại phần đã viết ở trên.
- Đảm bảo câu văn kết thúc trọn vẹn với dấu câu (. hoặc ! hoặc ?).
- Chỉ trả về văn xuôi thuần túy tiếng Việt, không chèn markdown, không bọc JSON.`;

          const continuationResponse = await callAIProvider({
            providerId,
            modelId,
            apiKey,
            prompt: continuationPrompt,
            systemInstruction: 'Bạn là nhà văn tiểu thuyết tiếp tục viết đoạn văn đang dở. Chỉ trả về văn xuôi tiếng Việt thuần túy tiếp theo, kết thúc bằng dấu câu hoàn chỉnh.',
            temperature: 0.7,
            isJsonMode: false,
            maxOutputTokens: 1024,
          });

          if (continuationResponse && typeof continuationResponse === 'string' && continuationResponse.trim().length > 10) {
            const cleanContinuation = NarrativeSanitizerUtil.sanitizeProse(continuationResponse.trim());
            extractedProse = trimmedRawProse + ' ' + cleanContinuation;
            console.log('[GenesisController] Đã nối đoạn văn tiếp nối thành công.');
          }
        } catch (contErr) {
          console.error('[GenesisController] Lỗi khi gọi AI nối tiếp văn bản:', contErr);
          // Fallback: If continuation fails, cleanly close the cut-off dangling words
          // e.g. "năm rồi. Đây" -> "năm rồi."
          extractedProse = trimmedRawProse.replace(/[,;\s]+[^\s.!?…"”’']+\s*$/, '.');
        }
      }

      openingNarrative = NarrativeSanitizerUtil.sanitizeProse(extractedProse);

      // CANONICAL NAME PRESERVATION & SYNC:
      // squad_1 is strictly the guide (Trần Mạnh Hùng). It must NEVER be overwritten by rookie names (e.g. Lê Minh Thư).
      const knownRookieNames = new Set<string>();
      rookieNpcs.forEach((r: any) => {
        if (r.privateProfile?.name) knownRookieNames.add(r.privateProfile.name.toLowerCase().trim());
        if (r.npcName && !r.npcName.startsWith('Tân binh')) knownRookieNames.add(r.npcName.toLowerCase().trim());
      });

      // 1. Establish and lock canonical guide name
      if (guideResolvedName && guideResolvedName !== 'Cựu binh' && !guideResolvedName.startsWith('Tân binh')) {
        guideNpc.npcName = guideResolvedName;
        if ((guideNpc as any).privateProfile) {
          (guideNpc as any).privateProfile.name = guideResolvedName;
        }
      }

      // 2. Only if guide has no known name, attempt safe extraction from narrative
      if (openingNarrative && (!guideNpc.npcName || guideNpc.npcName === 'Cựu binh')) {
        const guideIntroMatch = openingNarrative.match(/(?:tôi|tao|anh|tớ|mình)\s+(?:tên\s+là|tự\s+xưng\s+là|là|cứ\s+gọi\s+tôi\s+là)\s+([A-ZÀ-Ỹ][a-zà-ỹ]+(?:\s+[A-ZÀ-Ỹ][a-zà-ỹ]+){1,3})/);
        if (guideIntroMatch && guideIntroMatch[1]) {
          const detectedName = guideIntroMatch[1].trim();
          const detectedLower = detectedName.toLowerCase();
          // STRICT RULE: If detected name is one of the rookie names, DO NOT assign to guide!
          if (detectedName && !['Người Lạ', 'Chủ Thần', 'Không Gian'].includes(detectedName) && !knownRookieNames.has(detectedLower)) {
            guideNpc.npcName = detectedName;
            if ((guideNpc as any).privateProfile) (guideNpc as any).privateProfile.name = detectedName;
          }
        }
      }

      // 3. Sync rookie names accurately based on their private profiles and appearances
      rookieNpcs.forEach((rookie: any) => {
        const rookiePrivName = rookie.privateProfile?.name;
        if (rookiePrivName && openingNarrative.includes(rookiePrivName)) {
          rookie.npcName = rookiePrivName;
        }
      });
    } catch (narrativeErr) {
      console.warn('[GenesisController] AI Opening narrative generation warning, using canon fallback:', narrativeErr);
    }

    if (!openingNarrative) {
      openingNarrative = `Ý thức dần hồi phục giữa cảm giác mất trọng lượng kỳ dị. Khi mở mắt ra, bạn nhận thấy mình và các thành viên khác đang hiện diện tại ${entryLocation} trong thế giới ${worldName}.\n\nBao quanh cả tiểu đội là một màng ánh sáng bảo hộ bán trong suốt của Chủ Thần đang khẽ chớp tắt, báo hiệu 1 phút an toàn tuyệt đối trước khi kịch bản thế giới phim chính thức bắt đầu.\n\n${guidePublicDesc} nhanh chóng quét ánh mắt sắc lạnh quanh toàn đội rồi lên tiếng: "Tất cả tập trung và kiểm tra lại trạng thái. Màng bảo hộ sẽ tan biến trong chưa đầy một phút nữa, sau đó bất kỳ sai lầm nào cũng phải trả giá bằng mạng sống."`;
    }

    const initialAttributes = simDataObj?.attributes || {
      intelligence: 20,
      mentalForce: 20,
      neuralReflex: 20,
      muscleStrength: 20,
      cellVitality: 20,
      immunity: 20,
      conditioning: 1.0,
    };

    const starterSkills = await starterSkillsPromise;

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
