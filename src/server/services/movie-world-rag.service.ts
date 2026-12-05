import { ConfirmedMovieWorld, MovieWorldValidationResponse } from '../../types.js';
import { RagChunk, RagGraphEdge } from '../../app/core/models/rag.models.js';
import { callAIProvider, resolveApiKeyRobustly } from './ai-provider-runner.service.js';
import { CommonJsonParser } from '../utils/common-json-parser.util.js';
import { MOVIE_WORLD_POOL, MoviePoolItem, MovieWorldPoolService } from './movie-world-pool.service.js';

export interface ValidateMovieWorldInput {
  movieName: string;
  providerId?: string;
  modelId?: string;
  apiKey?: string;
}

export interface ExtractWorldDossierInput {
  world: ConfirmedMovieWorld;
  worldId: string;
  providerId?: string;
  modelId?: string;
  apiKey?: string;
}

interface RawExtractedDossier {
  worldOverview?: {
    settingSummary?: string;
    geographyAndLocations?: string[];
    worldRules?: string[];
    survivalHazards?: string[];
  };
  nativeNpcs?: Array<{
    name?: string;
    aliases?: string[];
    role?: string;
    faction?: string;
    personality?: string;
    capabilities?: string;
    canonPlotArc?: string;
    survivalFate?: string;
    firstAppearance?: string;
  }>;
  nativeItems?: Array<{
    name?: string;
    category?: string;
    location?: string;
    functionAndRules?: string;
    hazardOrRequirement?: string;
  }>;
  plotTimeline?: Array<{
    stage?: string;
    timeMarker?: string;
    location?: string;
    keyEvents?: string;
    activeThreats?: string;
    canonOutcome?: string;
    hiddenSecrets?: string;
  }>;
}

export class MovieWorldRagService {
  static slugifyWorldId(title: string, releaseYear?: number): string {
    const base = String(title || 'custom-world')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 48);
    const yearSuffix = releaseYear && Number(releaseYear) > 0 ? `_${Math.round(Number(releaseYear))}` : '';
    return `world_${base || 'custom'}${yearSuffix}`;
  }

  private static estimateTokens(text: string): number {
    return Math.max(12, Math.ceil((text || '').length / 3.8));
  }

  private static findPoolMatch(query: string): MoviePoolItem | undefined {
    const norm = String(query || '').trim().toLowerCase();
    if (!norm) return undefined;
    return MOVIE_WORLD_POOL.find((m) => {
      const t = m.title.toLowerCase();
      const vt = m.vietnameseTitle.toLowerCase();
      return t === norm || vt === norm || t.includes(norm) || vt.includes(norm);
    });
  }

  /**
   * Validates whether a user-entered Movie World is a real/verifiable work under /docs §3.0-3.1 canon rules.
   */
  static async validateMovieWorld(input: ValidateMovieWorldInput): Promise<MovieWorldValidationResponse> {
    const rawQuery = String(input?.movieName || '').trim();
    if (!rawQuery || rawQuery.length < 2) {
      return {
        valid: false,
        reason: 'Vui lòng nhập tên thế giới phim hoặc tác phẩm hợp lệ (tối thiểu 2 ký tự).',
      };
    }

    if (/^(asdf|qwer|zxcv|test\d*|123+|aaa+|xxx+|none|null|undefined)$/i.test(rawQuery)) {
      return {
        valid: false,
        reason: `"${rawQuery}" không phải là tên một bộ phim, series, anime hay tác phẩm có thật theo chuẩn tài liệu /docs.`,
      };
    }

    const effectiveProviderId = (input.providerId || 'google').trim();
    const resolvedApiKey = resolveApiKeyRobustly(input.apiKey, effectiveProviderId);
    const effectiveModelId = (input.modelId || '').trim() || (
      effectiveProviderId.toLowerCase() === 'google' || effectiveProviderId.toLowerCase() === 'gemini'
        ? 'gemini-3.8-flash'
        : ''
    );

    if (!resolvedApiKey) {
      return {
        valid: false,
        reason: 'Thiếu API Key để kiểm tra thế giới phim. Vui lòng cấu hình API Key trong Cài đặt chung.',
      };
    }

    if (!effectiveModelId) {
      return {
        valid: false,
        reason: 'Thiếu cấu hình Model AI trong Cài đặt chung để xác thực thế giới phim.',
      };
    }

    const poolHint = this.findPoolMatch(rawQuery);
    const poolHintBlock = poolHint
      ? `\nGỢI Ý THAM CHIẾU TỪ POOL NỘI BỘ (chỉ dùng nếu đúng tác phẩm người dùng nhập): Title="${poolHint.title}", VietnameseTitle="${poolHint.vietnameseTitle}", ReleaseYear=${poolHint.releaseYear}, Genre="${poolHint.genre}".`
      : '';

    const promptText = `Bạn là Hội đồng Kiểm định Canon của Hệ thống Thế Giới Vô Hạn (Infinite World Engine).
NHIỆM VỤ: Kiểm tra xem tên đầu vào "${rawQuery}" có phải là MỘT "Thế giới Phim" hợp lệ theo đúng quy định trong /docs (Mục 3.0 - 3.1) hay không.${poolHintBlock}

ĐỊNH NGHĨA THẾ GIỚI PHIM HỢP LỆ THEO /DOCS (MỤC 3.0 - 3.1):
1. "Thế giới phim" là tên gọi cơ chế bao quát:
   - Phim điện ảnh (live-action / hoạt hình chiếu rạp), Series truyền hình, Anime, Tác phẩm hình ảnh có cốt truyện rõ ràng,
   - HOẶC tác phẩm hư cấu kiểm chứng được / Thần thoại / Truyền thuyết kinh điển có mạch nguồn, niên đại, bối cảnh địa lý, quy tắc và thực thể riêng.
2. BẮT BUỘC PHẢI TỪ CHỐI (valid = false) nếu thuộc một trong các trường hợp sau:
   - Chuỗi ký tự vô nghĩa, chữ gõ bừa, tên tự bịa (OC/fanfiction tự chế), tác phẩm không tồn tại trên thực tế.
   - Yêu cầu pha trộn/lai ghép nhiều vũ trụ không cùng mạch canon trong một câu (ví dụ: "Resident Evil trộn Naruto" hoặc "Alien vs Harry Potter").
   - Mô tả quá chung chung không xác định nổi tác phẩm cụ thể nào (ví dụ: "một ngôi nhà ma nào đó", "thế giới tận thế ngẫu nhiên").
   - Nội dung hoàn toàn phi thực tế/meta-game không mang tính tác phẩm có cốt truyện.
3. QUY TẮC CHỌN MẠCH CANON DUY NHẤT (SINGLE CONTINUITY):
   - Nếu tên tác phẩm có nhiều phiên bản (ví dụ: bản điện ảnh gốc vs remake vs game vs tiểu thuyết), hãy chọn MỘT phiên bản tiêu biểu nhất (thường là bản điện ảnh/anime gốc nổi tiếng nhất, trừ khi người dùng ghi rõ năm hoặc bản khác) và ghi rõ trong "continuityNote" để tránh trộn lẫn mạch truyện.

TRẢ VỀ DUY NHẤT MỘT JSON OBJECT HỢP LỆ (KHÔNG MARKDOWN):
{
  "valid": true,
  "reason": "Lý do ngắn gọn bằng tiếng Việt (BẮT BUỘC chi tiết nếu valid=false để giải thích vì sao bị từ chối).",
  "title": "Tên chính thức bằng tiếng Anh hoặc tên gốc quốc tế (ví dụ: Resident Evil, Train to Busan, Jujutsu Kaisen)",
  "vietnameseTitle": "Tên tiếng Việt quen thuộc nếu có (ví dụ: Vùng Đất Quỷ Dữ, Chuyến Tàu Sinh Tử)",
  "releaseYear": 2002,
  "genre": "Thể loại ngắn gọn bằng tiếng Việt (ví dụ: Kinh dị sinh tồn · Khoa học viễn tưởng)",
  "description": "Mô tả tổng quan thế giới phim bằng tiếng Việt (3-5 câu súc tích: bối cảnh thời đại/địa điểm, cốt truyện trung tâm, mối đe dọa đặc trưng và không khí sinh tồn). Không spoil quá đà gây rối.",
  "continuityNote": "Ghi chú bản canon duy nhất được khóa (ví dụ: Bản điện ảnh live-action 2002, tách biệt với loạt game Capcom).",
  "entryLocation": "Địa điểm nhập cảnh đầu màn tiêu biểu và hợp lý nhất bên trong màng bảo hộ 1 phút (tiếng Việt)",
  "timelinePosition": "Mốc thời điểm mở màn kịch bản chuẩn (tiếng Việt, kèm giờ giả định ví dụ: Ngày 1 - 19:30, ngay trước khi sự cố bùng phát)",
  "coreHazard": "Mối nguy hiểm cốt lõi đặc trưng nhất của thế giới này (tiếng Việt)"
}`;

    try {
      console.log(`[MovieWorldRagService] Validating movie world "${rawQuery}" using provider="${effectiveProviderId}", model="${effectiveModelId}"`);
      const responseText = await callAIProvider({
        providerId: effectiveProviderId,
        modelId: effectiveModelId,
        apiKey: resolvedApiKey,
        prompt: promptText,
        isJsonMode: true,
        temperature: 0.15,
        maxOutputTokens: 1536,
        allowModelFallback: false,
      });

      const parsed = CommonJsonParser.parse<any>(responseText, { contextName: 'Validate Movie World' });
      const isValid = Boolean(parsed?.valid);

      if (!isValid) {
        return {
          valid: false,
          reason: String(parsed?.reason || `"${rawQuery}" không phải là thế giới phim/tác phẩm hợp lệ theo quy định /docs.`).trim(),
        };
      }

      const title = String(parsed?.title || poolHint?.title || rawQuery).trim();
      const releaseYear = Number(parsed?.releaseYear || poolHint?.releaseYear || 0) || new Date().getFullYear();

      return {
        valid: true,
        reason: String(parsed?.reason || 'Thế giới phim hợp lệ theo canon /docs.').trim(),
        title,
        vietnameseTitle: String(parsed?.vietnameseTitle || poolHint?.vietnameseTitle || '').trim() || undefined,
        releaseYear,
        genre: String(parsed?.genre || poolHint?.genre || 'Sinh tồn kịch tính').trim(),
        description: String(
          parsed?.description ||
          poolHint?.coreHazard ||
          `Thế giới của tác phẩm ${title} (${releaseYear}).`
        ).trim(),
        continuityNote: String(parsed?.continuityNote || `Bản canon chính (${releaseYear})`).trim(),
        entryLocation: String(parsed?.entryLocation || poolHint?.entryLocation || '').trim() || undefined,
        timelinePosition: String(parsed?.timelinePosition || poolHint?.timelinePosition || '').trim() || undefined,
        coreHazard: String(parsed?.coreHazard || poolHint?.coreHazard || '').trim() || undefined,
        threatTier: poolHint?.threatTier,
      };
    } catch (err: any) {
      throw new Error(err?.message || 'Không thể kết nối AI để xác thực thế giới phim.');
    }
  }

  /**
   * Builds the custom movie directive for Genesis simulation, preserving exact Barely Survivable / Canon Integrity rules.
   */
  static buildCustomWorldDirective(confirmedWorld: ConfirmedMovieWorld, characterOrTeam?: any): string {
    const poolMatch = this.findPoolMatch(confirmedWorld.title) || this.findPoolMatch(confirmedWorld.query);
    const movieItem: MoviePoolItem = {
      title: confirmedWorld.title,
      vietnameseTitle: confirmedWorld.vietnameseTitle || confirmedWorld.title,
      genre: confirmedWorld.genre || poolMatch?.genre || 'Sinh tồn kịch tính',
      releaseYear: Number(confirmedWorld.releaseYear) || poolMatch?.releaseYear || 2000,
      entryLocation:
        confirmedWorld.entryLocation ||
        poolMatch?.entryLocation ||
        `Khu vực ngoại vi hoặc phòng kín hợp lệ thuộc bối cảnh mở đầu của ${confirmedWorld.title}`,
      timelinePosition:
        confirmedWorld.timelinePosition ||
        poolMatch?.timelinePosition ||
        'Ngày 1 - Giai đoạn mở màn trước khi biến cố lớn của phim chính thức bùng phát',
      coreHazard:
        confirmedWorld.coreHazard ||
        poolMatch?.coreHazard ||
        confirmedWorld.description ||
        `Hiểm họa đặc trưng nguyên tác của ${confirmedWorld.title}`,
      threatTier: (confirmedWorld.threatTier as any) || poolMatch?.threatTier,
    };

    const baseDirective = MovieWorldPoolService.getMovieDiversityPromptDirective(movieItem, characterOrTeam);
    return `${baseDirective}

RÀNG BUỘC THẾ GIỚI NGƯỜI CHƠI ĐÃ CHỌN (CONFIRMED MOVIE WORLD LOCK):
- Đây là thế giới do người chơi chủ động chọn và xác nhận trước khi khởi tạo chiến dịch: "${confirmedWorld.title}" (${movieItem.releaseYear}).
- Mạch Canon khóa chặt: ${confirmedWorld.continuityNote || `Bản chính thức (${movieItem.releaseYear})`}. Tuyệt đối không trộn lẫn bản remake/game/novel khác mạch.
- BẮT BUỘC giữ nguyên toàn bộ cơ chế khởi đầu tiêu chuẩn của Chủ Thần: người chơi KHÔNG tự động có tri thức siêu nhiên về kịch bản ngoài hiểu biết văn hóa đại chúng bình thường ở thế giới thực; cả đội tỉnh dậy bên trong màng bảo hộ 1 phút; Cựu binh dẫn đường và nhóm Tân binh tuân thủ quy tắc bình thường.`;
  }

  /**
   * Extracts deep structured Movie World Knowledge (Native NPCs, Native Items, Full Plot Timeline, World Rules)
   * into categorized RagChunks for persistent RAG memory & vector indexing.
   */
  static async extractWorldDossierToRagChunks(input: ExtractWorldDossierInput): Promise<RagChunk[]> {
    const { world, worldId } = input;
    const now = new Date().toISOString();
    const effectiveProviderId = (input.providerId || 'google').trim();
    const resolvedApiKey = resolveApiKeyRobustly(input.apiKey, effectiveProviderId);
    const effectiveModelId = (input.modelId || '').trim() || (
      effectiveProviderId.toLowerCase() === 'google' || effectiveProviderId.toLowerCase() === 'gemini'
        ? 'gemini-3.8-flash'
        : ''
    );

    const baselineChunks = this.buildBaselineChunks(world, worldId, now);

    if (!resolvedApiKey || !effectiveModelId) {
      return baselineChunks;
    }

    const extractionPrompt = `Bạn là Hệ thống Lưu trữ Tri thức Canon Thế Giới Phim (World Lore RAG Architect) của Không Gian Chủ Thần.
NHIỆM VỤ: Trích xuất TOÀN BỘ hồ sơ tri thức nguyên tác của thế giới phim sau đây để nạp vào bộ nhớ RAG dài hạn phục vụ Game Master trong suốt chiến dịch (tuyệt đối trung thực nguyên tác, không tự bịa lore giả):

TÁC PHẨM ĐÃ XÁC NHẬN:
- Tên chính thức: "${world.title}" (${world.vietnameseTitle || world.title})
- Năm phát hành: ${world.releaseYear}
- Thể loại: ${world.genre}
- Mạch Canon khóa: ${world.continuityNote || `Bản chính thức ${world.releaseYear}`}
- Mô tả nền: ${world.description}

YÊU CẦU TRÍCH XUẤT ĐẦY ĐỦ 4 MẢNG TRI THỨC (BẰNG TIẾNG VIỆT RÕ RÀNG, CHUẨN XÁC):
1. "worldOverview": Tổng quan bối cảnh địa lý, tổ chức/phe phái, quy luật vật lý/siêu nhiên/sinh học đặc thù và các mối nguy hiểm cốt lõi.
2. "nativeNpcs": Danh sách các NHÂN VẬT BẢN ĐỊA (Native NPCs) quan trọng của tác phẩm (6 đến 12 nhân vật gồm nhân vật chính nguyên tác, đồng minh bản địa, phản diện/trùm). Mỗi nhân vật cần rõ: tên, bí danh/chức danh, phe phái, tính cách, năng lực/vũ khí đặc trưng, diễn biến tuyến truyện gốc và số phận canon.
3. "nativeItems": Danh sách VẬT PHẨM / TRANG BỊ / CHÌA KHÓA / ĐẶC VẬT BẢN ĐỊA (Native Items & Objects) đặc trưng của tác phẩm (5 đến 10 vật phẩm tiêu biểu: vũ khí đặc trưng, thiết bị giải mã, huyết thanh/thuốc giải, bảo vật, tài liệu mật, phương tiện thoát hiểm). Ghi rõ vị trí gốc, công năng, quy tắc kích hoạt và rủi ro.
4. "plotTimeline": TOÀN BỘ MẠCH CỐT TRUYỆN THEO TRÌNH TỰ THỜI GIAN (Full Plot Timeline) chia thành 5 đến 8 mốc giai đoạn từ lúc mở màn -> cao trào giữa phim -> bước ngoặt -> đại kết cục & điều kiện thoát hiểm/sống sót. Ghi rõ mốc thời gian, địa điểm, sự kiện chính diễn ra theo canon, mối đe dọa hoạt động và bí mật ẩn giấu.

TRẢ VỀ DUY NHẤT MỘT JSON OBJECT HỢP LỆ (KHÔNG BỌC MARKDOWN):
{
  "worldOverview": {
    "settingSummary": "...",
    "geographyAndLocations": ["Địa điểm 1: mô tả", "Địa điểm 2: mô tả"],
    "worldRules": ["Quy tắc vận hành 1", "Quy tắc sinh học/siêu nhiên 2"],
    "survivalHazards": ["Hiểm họa 1", "Hiểm họa 2"]
  },
  "nativeNpcs": [
    {
      "name": "Tên nhân vật bản địa",
      "aliases": ["Biệt danh nếu có"],
      "role": "Vai trò trong nguyên tác",
      "faction": "Tổ chức/Phe phái",
      "personality": "Tính cách và động cơ",
      "capabilities": "Kỹ năng, trang bị, sức mạnh bản địa",
      "canonPlotArc": "Hành trình & hành động theo cốt truyện gốc",
      "survivalFate": "Kết cục gốc (Sống sót / Tử vong ở hồi nào)",
      "firstAppearance": "Địa điểm/cảnh xuất hiện đầu tiên"
    }
  ],
  "nativeItems": [
    {
      "name": "Tên vật phẩm / thiết bị / bảo vật bản địa",
      "category": "Vũ khí / Y tế / Chìa khóa / Dữ liệu / Cổ vật / Công nghệ",
      "location": "Nơi vật phẩm thường nằm trong nguyên tác",
      "functionAndRules": "Công năng thực tế và quy tắc sử dụng",
      "hazardOrRequirement": "Điều kiện dùng hoặc tác dụng phụ/nguy hiểm"
    }
  ],
  "plotTimeline": [
    {
      "stage": "Giai đoạn 1: Khởi phát sự cố",
      "timeMarker": "Thời điểm tương đối",
      "location": "Khu vực diễn ra",
      "keyEvents": "Các sự kiện canon diễn ra",
      "activeThreats": "Thực thể/bẫy đe dọa hoạt động ở giai đoạn này",
      "canonOutcome": "Kết quả nếu không có sự can thiệp của đội Luân Hồi",
      "hiddenSecrets": "Bí mật hậu trường / cơ hội mở Chi tiết phụ tuyến"
    }
  ]
}`;

    try {
      const responseText = await callAIProvider({
        providerId: effectiveProviderId,
        modelId: effectiveModelId,
        apiKey: resolvedApiKey,
        prompt: extractionPrompt,
        isJsonMode: true,
        temperature: 0.2,
        maxOutputTokens: 8192,
      });

      const parsed = CommonJsonParser.parse<RawExtractedDossier>(responseText, {
        contextName: 'Movie World Lore RAG Extraction',
      });

      const extractedChunks = this.convertDossierToRagChunks(parsed, world, worldId, now);
      return extractedChunks.length > 0 ? extractedChunks : baselineChunks;
    } catch (err) {
      console.warn('[MovieWorldRagService] AI lore dossier extraction failed, using deterministic baseline RAG chunks:', err);
      return baselineChunks;
    }
  }

  private static buildBaselineChunks(world: ConfirmedMovieWorld, worldId: string, now: string): RagChunk[] {
    const overviewText = [
      `Thế giới phim: ${world.title}${world.vietnameseTitle ? ` (${world.vietnameseTitle})` : ''} - Năm phát hành: ${world.releaseYear}.`,
      `Thể loại: ${world.genre}.`,
      world.continuityNote ? `Mạch canon khóa: ${world.continuityNote}.` : '',
      `Mô tả thế giới: ${world.description}`,
      world.entryLocation ? `Địa điểm khởi đầu chuẩn: ${world.entryLocation}.` : '',
      world.timelinePosition ? `Mốc thời gian mở màn: ${world.timelinePosition}.` : '',
      world.coreHazard ? `Mối nguy hiểm cốt lõi: ${world.coreHazard}.` : '',
    ].filter(Boolean).join('\n');

    return [
      {
        id: `${worldId}_overview_base`,
        title: `Hồ sơ Thế giới: ${world.title} (${world.releaseYear})`,
        text: overviewText,
        type: 'world_lore',
        tags: ['movie_world_rag', 'world_overview', worldId],
        entities: [world.title, ...(world.vietnameseTitle ? [world.vietnameseTitle] : [])],
        worldId,
        priority: 10,
        isHardRule: false,
        tokenEstimate: this.estimateTokens(overviewText),
        updatedAt: now,
      },
    ];
  }

  private static convertDossierToRagChunks(
    dossier: RawExtractedDossier,
    world: ConfirmedMovieWorld,
    worldId: string,
    now: string
  ): RagChunk[] {
    const chunks: RagChunk[] = [];
    const overviewId = `${worldId}_overview`;

    // 1. World Overview & Rules
    const wo = dossier?.worldOverview || {};
    const locationsList = Array.isArray(wo.geographyAndLocations) ? wo.geographyAndLocations.filter(Boolean) : [];
    const rulesList = Array.isArray(wo.worldRules) ? wo.worldRules.filter(Boolean) : [];
    const hazardsList = Array.isArray(wo.survivalHazards) ? wo.survivalHazards.filter(Boolean) : [];

    const overviewText = [
      `Thế giới: ${world.title} (${world.releaseYear}) — ${world.continuityNote || 'Canon gốc'}.`,
      wo.settingSummary || world.description,
      locationsList.length > 0 ? `Địa danh & Khu vực trọng yếu:\n- ${locationsList.join('\n- ')}` : '',
      rulesList.length > 0 ? `Quy luật thế giới:\n- ${rulesList.join('\n- ')}` : '',
      hazardsList.length > 0 ? `Mối đe dọa sinh tồn:\n- ${hazardsList.join('\n- ')}` : '',
    ].filter(Boolean).join('\n\n');

    chunks.push({
      id: overviewId,
      title: `Tổng quan & Quy luật Thế giới: ${world.title} (${world.releaseYear})`,
      text: overviewText,
      type: 'world_lore',
      tags: ['movie_world_rag', 'world_overview', 'world_rule', worldId],
      entities: [world.title, ...(world.vietnameseTitle ? [world.vietnameseTitle] : []), ...locationsList.slice(0, 6)],
      worldId,
      priority: 10,
      isHardRule: false,
      tokenEstimate: this.estimateTokens(overviewText),
      updatedAt: now,
    });

    // 2. Native NPCs
    const npcs = Array.isArray(dossier?.nativeNpcs) ? dossier.nativeNpcs : [];
    npcs.forEach((npc, idx) => {
      if (!npc || !npc.name) return;
      const npcId = `${worldId}_npc_${idx + 1}`;
      const aliases = Array.isArray(npc.aliases) ? npc.aliases.filter(Boolean) : [];
      const text = [
        `[NPC Bản địa - ${world.title}]: ${npc.name}${aliases.length > 0 ? ` (Bí danh: ${aliases.join(', ')})` : ''}`,
        npc.role ? `Vai trò: ${npc.role}` : '',
        npc.faction ? `Phe phái / Tổ chức: ${npc.faction}` : '',
        npc.personality ? `Tính cách & Động cơ: ${npc.personality}` : '',
        npc.capabilities ? `Năng lực / Vũ khí bản địa: ${npc.capabilities}` : '',
        npc.firstAppearance ? `Xuất hiện lần đầu: ${npc.firstAppearance}` : '',
        npc.canonPlotArc ? `Tuyến truyện canon: ${npc.canonPlotArc}` : '',
        npc.survivalFate ? `Số phận nguyên tác: ${npc.survivalFate}` : '',
      ].filter(Boolean).join('\n');

      const graphEdges: RagGraphEdge[] = [
        { targetId: overviewId, relation: 'grounds_in', weight: 0.8 },
      ];

      chunks.push({
        id: npcId,
        title: `NPC Bản địa: ${npc.name} (${world.title})`,
        text,
        type: 'native_npc',
        tags: ['movie_world_rag', 'native_npc', worldId, npc.faction || 'native'].filter(Boolean),
        entities: [npc.name, ...aliases, world.title, ...(npc.faction ? [npc.faction] : [])],
        worldId,
        priority: 8,
        isHardRule: false,
        tokenEstimate: this.estimateTokens(text),
        updatedAt: now,
        graphEdges,
      });
    });

    // 3. Native Items
    const items = Array.isArray(dossier?.nativeItems) ? dossier.nativeItems : [];
    items.forEach((item, idx) => {
      if (!item || !item.name) return;
      const itemId = `${worldId}_item_${idx + 1}`;
      const text = [
        `[Vật phẩm Bản địa - ${world.title}]: ${item.name}${item.category ? ` (${item.category})` : ''}`,
        item.location ? `Vị trí gốc trong phim: ${item.location}` : '',
        item.functionAndRules ? `Công năng & Cơ chế: ${item.functionAndRules}` : '',
        item.hazardOrRequirement ? `Yêu cầu / Rủi ro: ${item.hazardOrRequirement}` : '',
      ].filter(Boolean).join('\n');

      chunks.push({
        id: itemId,
        title: `Vật phẩm Bản địa: ${item.name} (${world.title})`,
        text,
        type: 'native_item',
        tags: ['movie_world_rag', 'native_item', worldId, item.category || 'object'].filter(Boolean),
        entities: [item.name, world.title, ...(item.location ? [item.location] : [])],
        worldId,
        priority: 8,
        isHardRule: false,
        tokenEstimate: this.estimateTokens(text),
        updatedAt: now,
        graphEdges: [{ targetId: overviewId, relation: 'relates_to', weight: 0.75 }],
      });
    });

    // 4. Full Plot Timeline
    const beats = Array.isArray(dossier?.plotTimeline) ? dossier.plotTimeline : [];
    beats.forEach((beat, idx) => {
      if (!beat || (!beat.stage && !beat.keyEvents)) return;
      const beatId = `${worldId}_plot_${idx + 1}`;
      const nextBeatId = idx + 1 < beats.length ? `${worldId}_plot_${idx + 2}` : undefined;
      const text = [
        `[Cốt truyện Canon - ${world.title}] ${beat.stage || `Giai đoạn ${idx + 1}`}`,
        beat.timeMarker ? `Thời điểm: ${beat.timeMarker}` : '',
        beat.location ? `Địa điểm: ${beat.location}` : '',
        beat.keyEvents ? `Diễn biến chính: ${beat.keyEvents}` : '',
        beat.activeThreats ? `Hiểm họa đang hoạt động: ${beat.activeThreats}` : '',
        beat.canonOutcome ? `Kết cục nguyên tác: ${beat.canonOutcome}` : '',
        beat.hiddenSecrets ? `Bí mật & Cơ hội Phụ tuyến: ${beat.hiddenSecrets}` : '',
      ].filter(Boolean).join('\n');

      const graphEdges: RagGraphEdge[] = [
        { targetId: overviewId, relation: 'grounds_in', weight: 0.85 },
      ];
      if (nextBeatId) {
        graphEdges.push({ targetId: nextBeatId, relation: 'precedes', weight: 0.95 });
      }

      chunks.push({
        id: beatId,
        title: `Cốt truyện #${idx + 1}: ${beat.stage || `Mốc ${idx + 1}`} (${world.title})`,
        text,
        type: 'plot_timeline',
        tags: ['movie_world_rag', 'plot_timeline', worldId, `act_${idx + 1}`],
        entities: [
          world.title,
          ...(beat.location ? [beat.location] : []),
          ...(beat.stage ? [beat.stage] : []),
        ],
        worldId,
        priority: 9,
        isHardRule: false,
        tokenEstimate: this.estimateTokens(text),
        updatedAt: now,
        graphEdges,
      });
    });

    return chunks;
  }

  /**
   * Server-side fast keyword/entity selector over campaign.worldRagChunks to guarantee world RAG memory
   * grounds every simulation & writer turn even if client-assembled lore was truncated or absent.
   */
  static selectRelevantWorldRagChunks(
    worldRagChunks: RagChunk[] | undefined,
    actionText: string,
    currentLocation?: string,
    maxChunks: number = 6
  ): RagChunk[] {
    if (!Array.isArray(worldRagChunks) || worldRagChunks.length === 0) {
      return [];
    }

    const norm = (s: string) =>
      String(s || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9\s]/g, ' ')
        .trim();

    const queryNorm = norm(`${actionText || ''} ${currentLocation || ''}`);
    const queryWords = queryNorm.split(/\s+/).filter((w) => w.length > 2);

    const scored = worldRagChunks.map((chunk) => {
      const textNorm = norm(`${chunk.title} ${chunk.text} ${(chunk.entities || []).join(' ')}`);
      let score = (chunk.priority || 5) * 0.5;
      if (chunk.type === 'world_lore') score += 3;
      for (const w of queryWords) {
        if (textNorm.includes(w)) score += 1.5;
      }
      for (const ent of chunk.entities || []) {
        const entNorm = norm(ent);
        if (entNorm && queryNorm.includes(entNorm)) score += 4;
      }
      return { chunk, score };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, maxChunks).map((s) => s.chunk);
  }

  static formatWorldRagPromptBlock(chunks: RagChunk[]): string {
    if (!Array.isArray(chunks) || chunks.length === 0) return '';
    const entries = chunks
      .map((c, idx) => `--- [LORE RAG #${idx + 1}: ${c.title} (${c.type})] ---\n${c.text}`)
      .join('\n\n');

    return `=== KHO TRI THỨC THẾ GIỚI PHIM (WORLD RAG MEMORY — CHỈ DÀNH CHO ĐẠO DIỄN / GAME MASTER) ===
LƯU Ý BẮT BUỘC:
- Sử dụng dữ liệu NPC bản địa, Vật phẩm bản địa và Mạch cốt truyện dưới đây để mô phỏng chuẩn xác nguyên tác, vị trí đồ vật và hành xử nhân vật.
- TUYỆT ĐỐI BẢO MẬT RANH GIỚI TRI THỨC: Nhân vật chính KHÔNG TỰ ĐỘNG BIẾT tên, bí mật hay diễn biến tương lai trong kho RAG này trừ khi trực tiếp quan sát, đối thoại hoặc thu thập trong cảnh.
${entries}
=== KẾT THÚC KHO TRI THỨC THẾ GIỚI PHIM ===`;
  }
}
