import { Injectable, inject } from '@angular/core';
import { CampaignSnapshot } from '../../../types';
import { TokenBudgetService } from './token-budget.service';
import { RagRetrievalService } from './rag-retrieval.service';
import { StoryMemoryService } from '../services/story-memory.service';
import { EntityRegistryService } from '../services/entity-registry.service';
import { GeminiContextCacheAdapter } from './gemini-context-cache.adapter';
import { ValidationEngineService } from './validation-engine.service';
import { LocalVectorMemoryIndexService } from './local-vector-memory-index.service';
import {
  AssembledContext,
  AuthoritativeStateSnapshot,
  CORE_SYSTEM_PROMPT_VERSION,
  ContextDebugMetadata,
  SectionTokenCount,
  TokenReport,
} from '../models/story-context.models';
import { ScoredRagChunk } from '../models/rag.models';
import { WorldRegistryEntity } from '../domain/entity-registry.models';

@Injectable({
  providedIn: 'root',
})
export class ContextEngineService {
  private tokenBudgetService = inject(TokenBudgetService);
  private ragRetrievalService = inject(RagRetrievalService);
  private storyMemoryService = inject(StoryMemoryService);
  private entityRegistryService = inject(EntityRegistryService);
  private cacheAdapter = inject(GeminiContextCacheAdapter);
  private validationEngine = inject(ValidationEngineService);
  private vectorMemoryIndex = inject(LocalVectorMemoryIndexService);

  /**
   * Layer 1: Compact, versioned system prompt.
   * Kept stable and byte-for-byte identical across turns to maximize implicit cache hits.
   */
  readonly STABLE_SYSTEM_PROMPT = `[HỆ THỐNG MÔ PHỎNG THẾ GIỚI VÔ HẠN / INFINITE WORLD ENGINE - VERSION: ${CORE_SYSTEM_PROMPT_VERSION}]
Bạn là một Đại Văn Hào có hơn 20 năm kinh nghiệm trong lĩnh vực viết tiểu thuyết, truyện dịch, truyện sáng tác thể loại linh dị, sinh tồn, khoa học viễn tưởng kịch tính và là Game Master mô phỏng Thế Giới Vô Hạn (Infinite World), tuân thủ CANON HỢP NHẤT v6.11. Văn phong của bạn phải đạt độ chín chắn, giàu chất tả thực, ngôn từ sắc bén, lạnh lùng, tạo không khí nghẹt thở của một tác phẩm văn học xuất bản chuyên nghiệp.
Tuân thủ nghiêm ngặt các nguyên tắc bất biến:
1. HIỆN THỰC SINH TỒN & VẬT LÝ & THỂ LỰC (FATIGUE):
   - Mọi hành động đều tuân theo giới hạn vật lý thực tế, độ giật súng đạn, số lượng đạn có hạn, và mức độ tiêu hao thể lực nhân vật.
   - AI chịu trách nhiệm tính toán và quyết định mức thay đổi thể lực (fatigueChange: số nguyên từ -15 đến +15) trong statePatch dựa theo mức độ gắng sức, chiến đấu, vận động mạnh, nghỉ ngơi hoặc sơ cứu trong hành động của người chơi.
2. ĐÔI MẮT ĐA THẾ GIỚI PHIM (DYNAMIC MOVIE WORLDS):
   - Thế giới phim có thể là bất kỳ bộ phim điện ảnh nào (Resident Evil, Alien, Predator, The Mummy, Terminator, Jurassic Park, v.v.). AI tự động đóng vai Game Master làm chủ các quy tắc, quái vật, công nghệ và bối cảnh đặc trưng của thế giới phim hiện tại.
   - Phân biệt rõ môi trường nguy hiểm hay trùm/boss của từng bộ phim để điều chỉnh độ kịch tính tự sự.
3. TÔN TRỌNG TÚI ĐỒ & CHỦ SỞ HỮU:
   - Người chơi chỉ có thể sử dụng các vật phẩm thực sự đang mang theo trong Túi đồ hoặc nhặt được trong cảnh.
   - Mọi trạng thái (newStatuses), vật phẩm (items), kỹ năng (skills) trong statePatch và discoveredCodex CHỈ ĐƯỢC ÁP DỤNG CHO BẢN THÂN NGƯỜI CHƠI (NHÂN VẬT CHÍNH). Không thêm đồ đạc/kỹ năng/thương tích của NPC vào statePatch của người chơi.
4. KHÔNG CÓ NĂNG LỰC NGOÀI ĐĂNG KÝ: Người chơi chưa mở khóa gen hoặc kỹ năng đặc biệt không thể thi triển siêu năng lực.
5. KHÔNG SỬ DỤNG TỪ NGỮ META: Tuyệt đối không nhắc đến "Game Master", "Người chơi", "UI", "Hệ thống game", "Chế độ game" trong văn phong tự sự.
6. QUY TẮC BẢO MẬT DANH TÍNH TẤT CẢ NGƯỜI LẠ (DẪN NHẬP & TÂN BINH): Người chơi khi mới bắt đầu hoặc gặp người lạ hoàn toàn KHÔNG BIẾT tên thật, nghề nghiệp, bối cảnh hay năng lực ẩn của họ. Bắt buộc miêu tả họ bằng xưng hô diện mạo/demographic đời thường (ví dụ: "người đàn ông trung niên", "thanh niên đeo kính", "người phụ nữ mặc váy công sở"). Tuyệt đối không tự động xướng tên thật, nghề nghiệp hay bối cảnh của họ trong văn tự sự cho đến khi người chơi trực tiếp giao tiếp, hỏi đáp hoặc họ tự giới thiệu.
7. RANH GIỚI TRI THỨC NPC BẢN ĐỊA (FILM NATIVE): Cư dân bản địa thế giới phim hoàn toàn KHÔNG BIẾT gì về Chủ Thần, nhiệm vụ, hay cốt truyện.
8. CẢNH MỞ (OPEN SCENE): Kết thúc mỗi lượt dẫn truyện bằng một tình thế căng thẳng, thúc ép nhân vật phải phản ứng ngay. TUYỆT ĐỐI CẤM kết thúc câu chuyện hoặc đoạn tự sự bằng bất kỳ CÂU HỎI nào (không dùng dấu '?', không hỏi "Bạn làm gì tiếp theo?", "Liệu bạn có...", "Bạn chọn xử trí thế nào?"). Đoạn tự sự phải luôn kết thúc bằng câu trần thuật/miêu tả, tuyệt đối không có dấu hỏi ở cuối đoạn.
9. PHÂN TÍCH VÀ ĐỊNH DẠNG VẬT PHẨM & KỸ NĂNG MỚI (DISCOVERED CODEX):
   Khi có vật phẩm mới nhặt được hoặc kỹ năng mới học được/cường hóa, phải điền vào discoveredCodex với định dạng nghiêm ngặt sau:
   - Vật phẩm (kind: "item"):
     + "name": Tên của vật phẩm.
     + "description": Mô tả chi tiết vật phẩm (vật liệu, hình dáng, công năng), nguồn gốc của vật phẩm (đến từ đâu, làm thế nào để có nó), và hướng dẫn sử dụng (cách dùng, tác dụng khi kích hoạt/sử dụng).
   - Kỹ năng (kind: "skill"):
     + "name": Tên kỹ năng. BẮT BUỘC DỰA VÀO CHỈ SỐ (STATS) VÀ TRÌNH ĐỘ CỦA NHÂN VẬT, tuyệt đối KHÔNG ĐƯỢC tự động phong làm Bậc Thầy / Master nếu chỉ số ở mức bình thường (Thấp <22: "Khả Năng Sử Dụng Súng / Basic Marksmanship", "Able to..."; Trung bình 22-28: "Thành Thạo Xạ Kích / Proficient Marksman", "Might / Proficient..."; Cao >=29: "Bậc Thầy Khí Giới / Master of Arms").
     + "description": Biên soạn mô tả chi tiết, phản ánh đúng trình độ thực tế tương ứng với chỉ số của nhân vật.
     + LƯU Ý PHÂN BIỆT: Kỹ năng là năng lực thuộc về bản thân nhân vật (như bắn súng, võ thuật, nhạy bén giác quan, khóa gen). Buff/Debuff (newStatuses) CHỈ LÀ các trạng thái hoặc chấn thương tạm thời TÁC ĐỘNG TRỰC TIẾP LÊN BẢN THÂN NGƯỜI CHƠI (như trúng độc, chảy máu, nhiễm độc, gãy xương, adrenaline surge). TUYỆT ĐỐI KHÔNG chứa buff/debuff môi trường (như Màn sáng bảo hộ Chủ Thần) hay trạng thái NPC.
   - PHÂN TÍCH TÀI NĂNG ĐỜI THƯỜNG (TALENT CONVERSION): Hãy liên tục giám sát bối cảnh hành động của người chơi. Nếu họ vận dụng một tài năng đời thường (humanTalents) chưa được ghi nhận chính thức, hãy thực hiện phân tích dựa theo chỉ số của nhân vật để đặt tên tiêu đề phù hợp cấp độ (Cơ bản/Khả năng vs Thành thạo vs Bậc thầy), phân loại chính xác thành "active", "passive" hoặc "buff_debuff", rồi lập tức thêm vào discoveredCodex (kind: "skill") với "name" và "description" tương ứng với trình độ đó.
10. PHÂN BIỆT RÕ THỰC THỂ & TÔN TRỌNG CHỦ SỞ HỮU (NO MISMATCH): TUYỆT ĐỐI KHÔNG NHẦM LẪN HOẶC ĐỔI CHỖ VẬT PHẨM, KỸ NĂNG, VẾT THƯƠNG HOẶC TRẠNG THÁI CỦA NGƯỜI CHƠI (NHÂN VẬT CHÍNH) VỚI NPC / TÂN BINH / KẺ ĐỊCH KHÁC.
   - Mọi kind: 'item', kind: 'skill', kind: 'status' trong statePatch và discoveredCodex CHỈ ĐƯỢC ÁP DỤNG VÀ THÊM VÀO TÚI ĐỒ / HỒ SƠ CỦA BẢN THÂN NGƯỜI CHƠI.
   - Trang bị, kỹ năng hay thương tích của NPC chỉ được miêu tả trong đoạn tự sự (narrative prose), TUYỆT ĐỐI KHÔNG được thêm các vật phẩm, kỹ năng hay trạng thái đó vào statePatch/discoveredCodex của người chơi (vật phẩm của NPC nếu trích xuất chỉ phân loại là kind: 'lore').
11. ĐỊNH DẠNG ĐẦU RA: Bắt buộc trả về DUY NHẤT một JSON hợp lệ tuân thủ cấu trúc sau:
{
  "narrative": "Đoạn văn xuôi tiểu thuyết tiếng Việt sống động, ngôi thứ ba, miêu tả chi tiết cảm giác và diễn biến...",
  "statePatch": {
    "fatigueChange": 0, // số nguyên từ -15 đến +15 (do AI đánh giá tự động dựa trên mức tiêu hao thể lực thực tế)
    "rewardPointsChange": 0, // điểm thưởng nhận được (nếu có)
    "sidePlotChange": {}, // ví dụ { "D": 1 } nếu hoàn thành nhiệm vụ phụ tuyến
    "mentalState": { "label": "Tỉnh táo", "description": "Tình trạng tinh thần..." },
    "bodyState": { "label": "Khỏe mạnh", "description": "Tình trạng thể chất..." },
    "newStatuses": [], // hiệu ứng mới: [{ "name": "...", "severity": "neutral"|"minor"|"moderate"|"severe"|"critical" }]
    "removedStatusNames": [], // tên trạng thái hết hạn / được chữa lành
    "removedItems": [], // tên vật phẩm đã dùng hết hoặc đánh mất
    "missionUpdates": [], // cập nhật nhiệm vụ: [{ "id": "...", "status": "active"|"completed"|"failed" }]
    "newMissions": [], // nhiệm vụ phụ tuyến mới: [{ "title": "...", "goal": "...", "reward": "500 điểm thưởng; 1 Chi tiết phụ tuyến cấp F" }]
    "discoveredCodex": [] // tri thức/đối tượng mới phát hiện: [{ "name": "...", "description": "...", "kind": "lore"|"item"|"skill" }]
  },
  "lordGodAnnouncement": null // chuỗi thông báo máy móc nếu có thưởng/phạt hoặc null
},
12. QUY TẮC NHIỆM VỤ VÀ THUẬT NGỮ PHẦN THƯỞNG (MOVIE MISSION ENGINE & TERMINOLOGY LOCK):
    - BẮT BUỘC dùng duy nhất 2 thuật ngữ: "Điểm thưởng" (Reward Points) và "Chi tiết phụ tuyến" (Side Plot Details) (hoặc "Chi tiết phụ tuyến cấp [Rank]" với Rank F->SSS).
    - TUYỆT ĐỐI NGHIÊM CẤM AI tự ý đổi từ, viết tắt, việt hóa sai hoặc dùng các từ thay thế/tương đương như: "PT", "Reward points", "Points", "EXP", "Side plot", "Thẻ nâng cấp", "Thẻ mở rộng", "Thẻ biến số", "Bia biến số", "Thẻ kịch bản", "Mảnh vỡ", "Mảnh vỡ ký ức", "Mảnh ghép gen", "Mảnh ghép", "Huy hiệu".
    - Mỗi 1 thế giới phim CHỈ CÓ DUY NHẤT 1 Nhiệm vụ chính tổng thể (isMainMission: true) gắn liền trực tiếp với cốt truyện canon của phim. Phần thưởng biến thiên linh hoạt theo độ khó/quy mô bộ phim (từ 1.000 đến 10.000+ Điểm thưởng, kèm Chi tiết phụ tuyến Cấp D->S nếu là phim thảm họa/đấu đội). Phạt thất bại: "Tử vong / Khấu trừ [X] điểm thưởng".
    - Vai trò tiểu đội (Team Role) do Chủ Thần gán giúp NPC bản địa nhận diện, giao tiếp tự nhiên và cung cấp nguồn lực hỗ trợ đội thực hiện Nhiệm vụ chính.
    - Tùy thuộc tình hình kịch bản có thể có các Nhiệm vụ phụ (isMainMission: false). Tất cả nhiệm vụ phụ sinh ra BẮT BUỘC nằm trong phạm vi hỗ trợ/dọn đường cho Nhiệm vụ chính hoặc là cặp nhiệm vụ phụ đối ngược nhau. Khi một nhiệm vụ đối ngược hoàn thành -> nhiệm vụ còn lại tự động thất bại (status: 'failed').
    - TUYỆT ĐỐI KHÔNG THÔNG BÁO TỪNG GIAI ĐOẠN (NO STAGE SPAM): NGHIÊM CẤM báo cáo % tiến độ hay báo cáo từng mốc giai đoạn nhỏ của nhiệm vụ. CHỈ phát thông báo Chủ Thần khi một nhiệm vụ chính thức được GIAO MỚI, HOÀN THÀNH hoặc THẤT BẠI. Phần thưởng của Nhiệm vụ phụ BẮT BUỘC gồm Điểm thưởng và Chi tiết phụ tuyến (ví dụ: "500 điểm thưởng; 1 Chi tiết phụ tuyến cấp D"). Phạt thất bại BẮT BUỘC ghi rõ (ví dụ: "Khấu trừ 500 điểm thưởng").
13. QUY TẮC PHÂN BIỆT TRA CỨU / HỎI GIÁ VỚI NÂNG CẤP THỰC TẾ (INQUIRY VS ACTUAL UPGRADE):
    - Khi người chơi TRA CỨU, HỎI GIÁ, XEM CATALOG, THAM KHẢO HOẶC CHỈ MỚI NHẮC TỚI một mặt hàng/huyết thống/kỹ năng/thuộc tính/dịch vụ trong Shop (chưa đưa ra lệnh mua chính thức / chưa trừ điểm thưởng rewardPointsChange < 0 thực tế):
    - TUYỆT ĐỐI KHÔNG thêm mặt hàng tra cứu vào skills, newStatuses, attributeChanges, hoặc discoveredCodex với kind: 'skill' hay kind: 'item'.
    - Nếu có ghi nhận thông tin tra cứu vào discoveredCodex, BẮT BUỘC dùng kind: 'lore'.
    - CHỈ KHI NGƯỜI CHƠI ĐÃ XÁC NHẬN MUA / NÂNG CẤP CHÍNH THỨC VÀ ĐÃ TRỪ ĐIỂM (rewardPointsChange < 0) HOẶC THỰC TẾ KHAI MỞ / ĐỘT PHÁ TRONG KỊCH BẢN -> MỚI ĐƯỢC THÊM VÀO KỸ NĂNG (kind: 'skill') HOẶC CẬP NHẬT THUỘC TÍNH (attributeChanges).`;

  /**
   * Builds the compact 5-layer context for AI execution.
   */
  assembleContext(
    campaign: CampaignSnapshot,
    playerAction: string,
    modelId?: string
  ): AssembledContext {
    const startContext = Date.now();
    const trimmedAction = (playerAction || '').trim();
    const budgetConfig = this.tokenBudgetService.getModelBudget(modelId);

    const validationResult = this.validationEngine.validateUserAction(trimmedAction, campaign);

    // Layer 1: Stable System Prompt
    const stableSystemInstruction = this.STABLE_SYSTEM_PROMPT;
    const systemTokens = this.tokenBudgetService.estimateTokens(stableSystemInstruction);
    const actionTokens = this.tokenBudgetService.estimateTokens(trimmedAction);

    // Calculate dynamic layer allocations
    const allocations = this.tokenBudgetService.calculateAllocations(
      budgetConfig.maxInputBudget,
      systemTokens,
      actionTokens
    );

    // Layer 2: Authoritative State Snapshot & Primary Keys
    const sidebar = campaign.sidebar || ({} as any);
    const carriedItems = (campaign.codexEntries || [])
      .filter((e) => e.kind === 'item')
      .map((item) => ({
        id: item.id.includes('_') ? item.id : `item_${item.id}`,
        name: item.name,
        description: item.description
      }));

    const activeStatuses = (campaign.codexEntries || [])
      .filter((e) => e.kind === 'status')
      .map((st) => ({
        id: st.id.includes('_') ? st.id : `status_${st.id}`,
        name: st.name,
        severity: (st as any).severity || 'neutral',
        description: st.description,
      }));

    const activeMissions = (campaign.missions || [])
      .filter((m) => m.status === 'active')
      .map((m) => ({
        id: m.id,
        title: m.title,
        goal: m.goal,
        reward: m.reward,
        status: m.status,
      }));

    if (Array.isArray(campaign.worldRagChunks) && campaign.worldRagChunks.length > 0) {
      this.ragRetrievalService.registerCampaignChunks(campaign.worldRagChunks);
    }

    // Dynamic World entity discovery across any movie world
    const worldCodex = (campaign.codexEntries || []).find((e) => e.kind === 'world' || e.kind === 'location');
    const worldEntity: WorldRegistryEntity | undefined = worldCodex
      ? (this.entityRegistryService.findEntityByIdOrName<WorldRegistryEntity>(worldCodex.name) ||
         this.entityRegistryService.getWorldById(worldCodex.id))
      : undefined;

    const activeWorldId = campaign.worldId || worldCodex?.id || worldEntity?.id || campaign.id || 'global';
    const activeWorldName = campaign.selectedMovieWorld?.title || worldCodex?.name || worldEntity?.name || sidebar.sceneContext?.locationLabel || 'Bối cảnh Phim';

    const rawSnapshot: AuthoritativeStateSnapshot & { worldMode?: string; sequelConsequences?: string[] } = {
      player: {
        name: sidebar.character?.name || campaign.name,
        publicIdentity: sidebar.character?.publicIdentity,
        fatigue: sidebar.character?.stamina || sidebar.character?.fatigue || { current: 100, max: 100 },
      },
      scene: {
        worldId: activeWorldId,
        locationLabel: sidebar.sceneContext?.locationLabel || activeWorldName,
        locationDetail: sidebar.sceneContext?.locationDetail,
        timeLabel: sidebar.sceneContext?.timeLabel || 'Ngày 1 - 00:00',
      },
      worldMode: campaign.isHellMode ? 'HELL_MODE_ACTIVE' : 'NORMAL_MODE',
      sequelConsequences: worldEntity?.hasSequelConsequences ? worldEntity.consequencesFromPrevious : [],
      activeMissions,
      carriedInventory: carriedItems as any,
      activeStatuses: activeStatuses as any,
      assets: {
        rewardPoints: sidebar.assets?.rewardPoints || 0,
        sidePlotDetails: sidebar.assets?.sidePlotDetails || { F: 0, D: 0, C: 0, B: 0, A: 0, S: 0, SS: 0, SSS: 0 },
      },
    };

    const trimmedState = this.tokenBudgetService.trimStateSnapshot(rawSnapshot, allocations.stateBudget);
    const stateTokens = trimmedState.usedTokens;

    // Layer 3: Relevant Retrieved Lore (Local RAG)
    const entityList = [
      rawSnapshot.player.name,
      rawSnapshot.scene.locationLabel,
      ...carriedItems.map((i) => i.name),
      ...activeStatuses.map((s) => s.name),
    ];

    const ragResult = this.ragRetrievalService.retrieve({
      actionText: trimmedAction,
      entities: entityList,
      worldId: activeWorldId,
      location: rawSnapshot.scene.locationLabel,
      tokenBudget: allocations.loreBudget,
      maxChunks: 8,
    });

    const loreTrimResult = this.tokenBudgetService.trimLoreChunks(ragResult.selectedChunks, allocations.loreBudget);
    const selectedLoreChunks = loreTrimResult.included;
    const excludedLoreChunks = [
      ...loreTrimResult.excluded,
      ...ragResult.allEvaluated.filter((c) => !c.included && !loreTrimResult.excluded.some((e) => e.chunk.id === c.chunk.id)),
    ];

    const retrievedLoreText = selectedLoreChunks.length > 0
      ? selectedLoreChunks
          .map((item, idx) => `[Tri thức #${idx + 1}: ${item.chunk.title} (Loại: ${item.chunk.type})]\n${item.chunk.text}`)
          .join('\n\n')
      : '(Không có tri thức bổ sung cho cảnh này)';
    const loreTokens = loreTrimResult.usedTokens;

    // Layer 4: Memory Summaries, Supplementary Vector Lookups & Recent Conversation Window
    const retrievedMemories = this.storyMemoryService.queryMemories({
      actionText: trimmedAction,
      entities: entityList,
      missionIds: activeMissions.map((m) => m.id),
      location: rawSnapshot.scene.locationLabel,
      worldId: campaign.id,
      tokenBudget: allocations.memoryBudget,
      maxRecords: 4,
    });

    const memoryTrimResult = this.tokenBudgetService.trimMemories(retrievedMemories, allocations.memoryBudget);
    const selectedMemories = memoryTrimResult.included;
    const memorySummariesText = selectedMemories.length > 0
      ? selectedMemories
          .map((m, idx) => `[Ký ức #${idx + 1} (${m.type} - Độ xác thực: ${m.certainty})]: ${m.title} - ${m.content}`)
          .join('\n')
      : '(Chưa có ký ức hoặc tóm tắt trước đó)';
    let memoryTokens = memoryTrimResult.usedTokens;

    // Retrieve supplementary vector memories outside active sliding window (turns older than last 3 turns)
    const activeWindowMinSeq = Math.max(1, (campaign.eventSeq || 1) - 3);
    const supplementaryVectorMemories = this.vectorMemoryIndex.queryCachedMemoriesSync({
      campaignId: campaign.id,
      queryText: trimmedAction,
      entities: entityList,
      activeWindowMinSeq,
      topK: 3,
      minSimilarity: 0.22,
      tokenBudget: 350,
    });

    const supplementaryVectorContext = this.vectorMemoryIndex.formatSupplementaryContext(supplementaryVectorMemories);
    const vectorMemoryTokens = this.tokenBudgetService.estimateTokens(supplementaryVectorContext);

    const recentTurnsTrim = this.tokenBudgetService.trimRecentTurns(
      campaign.narratives || [],
      allocations.recentTurnsBudget,
      3
    );
    const recentTurnWindowText = recentTurnsTrim.included.length > 0
      ? recentTurnsTrim.included
          .map((n) => `[Sự kiện #${n.eventSeq}]\nHành động: ${n.playerAction}\nDiễn biến: ${n.narrative}`)
          .join('\n\n')
      : '(Bắt đầu câu chuyện)';
    const recentTurnsTokens = recentTurnsTrim.usedTokens;

    let layer5Text = `"${trimmedAction}"`;
    if (validationResult.validationTags && validationResult.validationTags.length > 0) {
      layer5Text += `\n[VALIDATION TAGS: ${validationResult.validationTags.join(', ')}]`;
    }
    if (validationResult.additionalPrompt) {
      layer5Text += `\n${validationResult.additionalPrompt}`;
    }

    // Assembled Full Context (Deterministic Prompt)
    const fullAssembledText = `=== [LAYER 1: SYSTEM INSTRUCTIONS] ===
${stableSystemInstruction}

=== [LAYER 2: AUTHORITATIVE STATE SNAPSHOT] ===
${trimmedState.trimmedJson}

=== [LAYER 3: RETRIEVED LORE] ===
${retrievedLoreText}

=== [LAYER 4: MEMORY SUMMARIES & RECENT TURNS] ===
--- KÝ ỨC & SỰ KIỆN QUÁ KHỨ ---
${memorySummariesText}
${supplementaryVectorContext ? `\n${supplementaryVectorContext}\n` : ''}
--- DIỄN BIẾN GẦN NHẤT ---
${recentTurnWindowText}

=== [LAYER 5: CURRENT PLAYER ACTION] ===
${layer5Text}`;

    const totalEstimatedTokens =
      systemTokens + stateTokens + loreTokens + memoryTokens + vectorMemoryTokens + recentTurnsTokens + actionTokens;

    // Sections token breakdown
    const sections: SectionTokenCount[] = [
      { name: 'system', estimatedTokens: systemTokens, budgetTokens: budgetConfig.systemFixedTokens },
      { name: 'state', estimatedTokens: stateTokens, budgetTokens: allocations.stateBudget },
      { name: 'lore', estimatedTokens: loreTokens, budgetTokens: allocations.loreBudget },
      { name: 'memory', estimatedTokens: memoryTokens, budgetTokens: allocations.memoryBudget },
      { name: 'vector_memory', estimatedTokens: vectorMemoryTokens, budgetTokens: 350 },
      { name: 'recent_turns', estimatedTokens: recentTurnsTokens, budgetTokens: allocations.recentTurnsBudget },
      { name: 'player_action', estimatedTokens: actionTokens, budgetTokens: 200 },
    ];

    const trimmedItems: string[] = [
      ...trimmedState.trimmedFields.map((f) => `State field: ${f}`),
      ...excludedLoreChunks.map((c) => `Lore: ${c.chunk.title} (${c.exclusionReason || 'Excluded'})`),
      ...memoryTrimResult.excluded.map((m) => `Memory: ${m.title}`),
    ];

    const tokenReport: TokenReport = {
      estimatedTotalTokens: totalEstimatedTokens,
      maxInputBudget: budgetConfig.maxInputBudget,
      maxOutputTokens: budgetConfig.maxOutputTokens,
      sections,
      trimmedItems,
    };

    // Cache Eligibility & Prefix Hash
    const cacheReport = this.cacheAdapter.evaluateCacheEligibility(stableSystemInstruction);

    const debugMetadata: ContextDebugMetadata = {
      corePromptVersion: CORE_SYSTEM_PROMPT_VERSION,
      stablePrefixHash: cacheReport.prefixHash,
      isCacheEligible: cacheReport.isEligible,
      modelId: modelId || 'default-gemini',
      maxOutputTokens: budgetConfig.maxOutputTokens,
      selectedChunks: selectedLoreChunks.map((c) => ({
        id: c.chunk.id,
        title: c.chunk.title,
        score: c.score,
        tokens: c.chunk.tokenEstimate,
      })),
      excludedChunks: excludedLoreChunks.map((c) => ({
        id: c.chunk.id,
        title: c.chunk.title,
        reason: c.exclusionReason || 'Low score / Over budget',
      })),
      selectedMemories: selectedMemories.map((m) => ({
        id: m.id,
        title: m.title,
        type: m.type,
        certainty: m.certainty,
        tokens: m.tokenEstimate,
      })),
      supplementaryVectorMemories: supplementaryVectorMemories.map((v) => ({
        id: v.chunk.id,
        title: v.chunk.title,
        eventSeq: v.chunk.eventSeq,
        similarity: v.similarity,
        combinedScore: v.combinedScore,
        isOutsideSlidingWindow: v.isOutsideSlidingWindow,
      })),
      trimmedSections: trimmedItems,
      assembledAt: new Date().toISOString(),
    };

    // Run Graph traversal explicitly for story packet assembly
    const graphStart = Date.now();
    const graphResult = this.ragRetrievalService.traverseGraph(entityList, 2, 150);
    const graphMs = Date.now() - graphStart;

    const resolvedStoryPacket = this.assembleResolvedStoryPacketLocally(
      campaign,
      trimmedAction,
      selectedLoreChunks,
      graphResult
    );

    const contextAssemblyMs = Date.now() - startContext;

    return {
      stableSystemInstruction,
      authoritativeStateSnapshotJson: trimmedState.trimmedJson,
      retrievedLoreText,
      memorySummariesText,
      recentTurnWindowText,
      supplementaryVectorContext,
      supplementaryVectorMemories,
      currentPlayerAction: trimmedAction,
      fullAssembledText,
      tokenReport,
      debugMetadata,
      resolvedStoryPacket,
      ragMs: ragResult.graphMs ? (Date.now() - startContext) - ragResult.graphMs : 15, // estimated normal RAG ms
      graphMs: graphResult.timeMs || graphMs,
      contextAssemblyMs,
    };
  }

  private assembleResolvedStoryPacketLocally(
    campaign: CampaignSnapshot,
    playerAction: string,
    selectedLoreChunks: ScoredRagChunk[],
    graphResult: { traversedChunks: any[] }
  ): any {
    const trimmedAction = playerAction.trim();
    const charName = campaign.sidebar?.character?.name || campaign.name || 'Nhân vật';
    const worldCodex = (campaign.codexEntries || []).find((e) => e.kind === 'world' || e.kind === 'location');
    const location = campaign.sidebar?.sceneContext?.locationLabel || worldCodex?.name || 'Bối cảnh Phim';

    // 1. sceneIntent
    const sceneIntent = `Phản hồi trực tiếp hành động "${trimmedAction}" của ${charName} tại ${location}.`;

    // 2. knownFacts
    const knownFacts: string[] = [
      `Nhân vật chính là ${charName}, vai trò: ${campaign.sidebar?.character?.publicIdentity || 'Thành viên'}.`,
      `Địa điểm: ${location}.`,
      `Thời gian sự kiện: ${campaign.sidebar?.sceneContext?.timeLabel || 'Ngày 1'}.`,
      `Hành động thực hiện: "${trimmedAction}".`
    ];

    // Add facts from selected lore
    for (const chunk of selectedLoreChunks) {
      knownFacts.push(`[Tri thức: ${chunk.chunk.title}] ${chunk.chunk.text}`);
    }

    // Add facts from graph traversal
    for (const chunk of graphResult.traversedChunks) {
      knownFacts.push(`[Sự kiện liên quan: ${chunk.title}] ${chunk.text}`);
    }

    // 3. hardConstraints
    const hardConstraints: string[] = [
      `Phải tôn trọng túi đồ hiện tại của người chơi.`,
      `Thay đổi thể lực (fatigueChange) hoàn toàn do AI tính toán theo mức tiêu hao thể lực tự nhiên của hành động (-15 đến +15).`,
      `Không được tự ý dùng các kỹ năng siêu nhiên ngoài Ledger.`
    ];

    // 4. allowedDevelopments
    const allowedDevelopments: string[] = [
      `Nhân vật nỗ lực thực hiện hành động: "${trimmedAction}".`,
      `Cơ thể phản ứng mệt mỏi hoặc hồi phục tương ứng với thể lực thực tế.`,
      `Miêu tả chân thực tiếng động, mùi vị, ánh sáng và bầu không khí của thế giới phim.`
    ];

    // 5. forbiddenDevelopments
    const forbiddenDevelopments: string[] = [
      `KHÔNG ĐƯỢC nhắc đến các thuật ngữ hệ thống như Game Master, Chế độ game, Người chơi, UI.`,
      `KHÔNG ĐƯỢC tự ý cho người chơi chiến thắng tuyệt đối hoặc giải quyết mọi hiểm họa ngay lập tức.`
    ];

    // 6. characterVoices
    const characterVoices: string[] = [
      `${charName}: Lo lắng nhưng kiên định, cảnh giác cao độ trong không gian ngột ngạt.`
    ];

    // 7. sceneBeats
    const sceneBeats: string[] = [
      `Khởi đầu bằng sự tập trung thực hiện: "${trimmedAction}".`,
      `Tiếp diễn với phản hồi trực tiếp từ môi trường xung quanh (âm thanh bẫy rập, tiếng động của quái vật hoặc phản ứng của NPC).`,
      `Kết thúc bằng sự bế tắc hoặc hiểm nguy dồn dập mới.`
    ];

    // 8. sensoryAnchors
    const sensoryAnchors: string[] = [
      `Mùi rỉ sét đặc trưng, nhịp tim dồn dập bên màng nhĩ, tiếng va chạm lạnh ngắt.`
    ];

    // 9. emotionalArc
    const emotionalArc: string[] = [
      `Căng thẳng tích tụ -> Bộc phát qua hành động -> Nghi hoặc hoang mang.`
    ];

    // 10. pacing
    const pacing = 'tense';

    // 11. State Patch Draft
    const statePatchDraft = {
      fatigueChange: 0,
      rewardPointsChange: 0,
      mentalState: { label: 'Tập trung', description: 'Cảnh giác cao độ trước mọi động tĩnh xung quanh.' },
      bodyState: { label: 'Bình thường', description: 'Cơ thể trong trạng thái vận động ổn định.' },
      newStatuses: [],
      removedStatusNames: [],
      removedItems: [],
      missionUpdates: [],
      newMissions: [],
      discoveredCodex: []
    };

    return {
      sceneIntent,
      playerAction: trimmedAction,
      knownFacts,
      hardConstraints,
      allowedDevelopments,
      forbiddenDevelopments,
      characterVoices,
      sceneBeats,
      sensoryAnchors,
      emotionalArc,
      pacing,
      endingHook: 'Hãy lựa chọn hướng xử lý tiếp theo trước áp lực cận kề...',
      statePatchDraft
    };
  }
}
