import { CharacterSetupFormValue } from '../../types.js';
import { SYSTEM_NARRATIVE_WRITER_PROMPT } from '../prompts/prompt-templates.js';

export class PromptBuilderService {
  public static buildGenesisSimulationPrompt(
    character: CharacterSetupFormValue,
    isHellMode: boolean,
    writingStyle: string
  ): string {
    const magicNumber = Math.floor(Math.random() * 1000) + 1;

    return `Bạn là Game Master tối cao của hệ thống Infinite Terror (Vô Hạn Khủng Bố), tuân thủ CANON HỢP NHẤT v6.11.
Hãy khởi tạo thông số, nhóm tân binh theo PIPELINE THỰC THI và bối cảnh khởi đầu cho chiến dịch.

=== QUY TRÌNH KỊCH BẢN PIPELINE KHỞI TẠO ĐỘI HÌNH ===
Số hiệu ngẫu nhiên (Magic Number): ${magicNumber}

BƯỚC 1: RANDOMIZE SỐ LƯỢNG VÀ THUỘC TÍNH TÂN BINH (NEWBIES)
- Randomize số lượng tân binh cùng nhập cảnh dựa theo thế giới phim và độ khó chiến dịch (thường từ 3 đến 10 người; trong thế giới đại thảm họa hoặc Hell Mode có thể từ 6 đến 15 người).
- BẮT BUỘC RANDOMIZE TÀI NĂNG TÂN BINH:
  + Nhiều tân binh hoàn toàn là dân thường KHÔNG CÓ TÀI NĂNG ĐẶC BIỆT (ghi "Không có năng khiếu đặc biệt").
  + Một số tân binh có tài năng đời thường (sơ cứu, sửa xe, lập trình, phản xạ nhanh, tập bắn cung...).
  + CHẾ ĐỘ HIỆN TẠI IS_HELL_MODE = ${!!isHellMode}: ${isHellMode ? 'BẮT BUỘC TĂNG XÁC SUẤT xuất hiện tân binh có tài năng cao cấp, bối cảnh đặc biệt, thậm chí NGƯỜI BIẾN ĐỔI GEN (Genetic-modified human), sát thủ, lính đánh thuê hoặc vật thí nghiệm sinh học trốn thoát!' : 'Tỉ lệ dân thường chiếm đa số.'}
- QUY TẮC BẢO MẬT BẮT BUỘC DÀNH CHO TÂN BINH:
  + Mỗi tân binh BẮT BUỘC có trường "appearance" (Mô tả diện mạo / trang phục bên ngoài như "Thanh niên đeo kính gọng đen run rẩy", "Người phụ nữ mặc váy công sở", "Gã đàn ông béo bụng").
  + Tên thật (name), Nghề nghiệp (occupation), Bối cảnh (background) và Tài năng (talent) vẫn được AI khởi tạo ngầm để hệ thống theo dõi, nhưng CHƯA ĐƯỢC BỘC LỘ cho nhân vật chính biết khi mới tỉnh dậy.

BƯỚC 2: TÍNH TOÁN NĂNG LỰC ĐỘI & CHỌN THẾ GIỚI PHIM (BAO GỒM CẢ NGƯỜI DẪN NHẬP - GUIDER)
- Đội hình tính gồm: Nhân vật chính + Toàn bộ Tân binh + NGƯỜI DẪN NHẬP (Lưu ý: Người Dẫn Nhập hiện tại cực kỳ mạnh, là cựu binh đã sống sót qua ít nhất 3 thế giới).
- Tổng hợp kỹ năng, nghề nghiệp và hỏa lực của cả đội (kể cả sức mạnh gánh đội của Người Dẫn Nhập) để lựa chọn THẾ GIỚI PHIM phù hợp.
- THẾ GIỚI PHIM (Movie World) BẮT BUỘC phải là một bộ phim thực tế thuộc thể loại kinh dị/giật gân/sinh tồn (có thể là phim có thật trong đời thực hoặc một bộ phim giả tưởng/AI generated nhưng phải có đầy đủ thông tin như một tác phẩm thực thụ). 
- BẮT BUỘC phải cung cấp Tên phim (worldName) và Năm sản xuất (releaseYear).
- Thế giới phim phải mang đậm tính chất khủng bố, nguy hiểm và có quy luật sinh tồn khắc nghiệt.

BƯỚC 3: SÀO LỌC / ĐÀO THẢI THÀNH VIÊN (CUT OUT MEMBERS)
- Ngay khi nhập cảnh hoặc dịch chuyển, Chủ Thần hoặc môi trường khắc nghiệt có thể lập tức loại bỏ / phân tách một vài thành viên không đủ khả năng thích nghi.
- Ghi nhận chi tiết quy trình này vào trường squadPipelineLog và openingFacts.

=== QUY TẮC VỀ BẢO MẬT DANH TÍNH TẤT CẢ NGƯỜI LẠ (GUIDER VÀ TÂN BINH) ===
- TUYỆT ĐỐI KHÔNG DÙNG NÊU TÊN "Người Dẫn Đường" HAY "Cựu binh bí ẩn".
- BẮT BUỘC miêu tả Người Dẫn Nhập và các Tân binh bằng diện mạo/độ tuổi/xưng hô đời thường của những NGƯỜI LẠ MẶT ngẫu nhiên mà nhân vật chính nhìn thấy khi mới tỉnh dậy.
- Trong trường scenario.guideName: Đặt tên theo xưng hô diện mạo đó.
- Trong trường scenario.guideDesc: Mô tả chi tiết trang phục, khí chất lạnh lùng, vết sẹo và khẩu súng trên tay.
- TUYỆT ĐỐI KHÔNG TIẾT LỘ TÊN THẬT, NGHỀ NGHIỆP, BỐI CẢNH HOẶC TÀI NĂNG CỦA CÁC TÂN BINH VÀ NGƯỜI DẪN NHẬP TRONG DẪN TRUYỆN MỞ ĐẦU.

=== YÊU CẦU THÔNG SỐ VÀ NHIỆM VỤ ===
- BẮT BUỘC TÍNH TOÁN VÀ PHÂN BỔ 6 CHỈ SỐ (intelligence, mentalForce, neuralReflex, muscleStrength, cellVitality, immunity) THỰC TẾ VÀ RIÊNG BIỆT DỰA TRÊN TUỔI, NGHỀ NGHIỆP, BỐI CẢNH, TÍNH CÁCH VÀ SỞ TRƯỜNG CỦA NHÂN VẬT CHÍNH! 
- Sử dụng Magic Number ${magicNumber} như một hạt giống ngẫu nhiên để điều chỉnh các chỉ số này một cách thực tế nhất.
- Mỗi chỉ số từ 15 đến 35 (mức người bình thường dao động 18-24; chuyên môn cao từ 25-35). BẮT BUỘC CÁC CHỈ SỐ ĐỀU PHẢI CÓ GIÁ TRỊ KHÁC NHAU.
- Phân tích và quyết định Cấp độ thông thạo (Proficiency Tier) cho các Kỹ năng/Sở trường đời thường:
  + Basic (Cơ bản): +5 Bonus vào Thể lực tối đa.
  + Proficient (Thành thạo): +15 Bonus vào Thể lực tối đa.
  + Master (Bậc thầy): +30 Bonus vào Thể lực tối đa.
- Trích xuất mentalState, bodyState, extractedStatuses.
- Fatigue (Thể lực): Chỉ trả về giá trị "current" (thường là 100 hoặc thấp hơn nếu mới tỉnh dậy mệt mỏi). Hệ thống sẽ tự tính Max Fatigue dựa trên Chỉ số và Kỹ năng.
- Tạo DUY NHẤT một NHIỆM VỤ CHÍNH (Main Mission) rõ ràng.

THÔNG TIN NHÂN VẬT CHÍNH:
Tên: ${character.name}
Tuổi: ${character.age}
Nghề nghiệp: ${character.occupation}
Bối cảnh: ${character.background}
Xuất thân: ${character.bgOrigin || 'Chưa rõ'}
Tính cách: ${character.bgPersonality || 'Điềm tĩnh'}
Bước ngoặt: ${character.bgTurningPoint || 'Chưa rõ'}
Sở trường: ${character.humanTalents}
Đồ vật mang theo: ${character.basicItems}
Trang phục: ${character.clothing || 'Trang phục thường ngày'}
Phong cách văn phong: ${writingStyle}

TRẢ VỀ DUY NHẤT MỘT JSON HỢP LỆ (không bọc markdown):
{
  "attributes": {
    "intelligence": 25,
    "mentalForce": 22,
    "neuralReflex": 27,
    "muscleStrength": 21,
    "cellVitality": 23,
    "immunity": 19
  },
  "fatigue": { "current": 100 },
  "mentalState": { "label": "Hoang mang", "description": "Vừa tỉnh dậy..." },
  "bodyState": { "label": "Choáng váng", "description": "Đầu óc ê ẩm..." },
  "extractedStatuses": [
    { "name": "Choáng nhẹ", "description": "Do thay đổi không gian đột ngột", "severity": "minor" }
  ],
  "scenario": {
    "worldName": "Resident Evil",
    "releaseYear": "2002",
    "location": "Toà biệt thự Spencer - Hành lang tầng 1",
    "worldRole": "Nạn nhân vô danh bị kéo vào thế giới phim",
    "context": "Không khí ẩm mốc, mùi máu tanh thoang thoảng...",
    "guideName": "Người đàn ông trung niên",
    "guideDesc": "Mang vết sẹo dài trên má, mặc áo khoác da sờn, tay cầm khẩu Desert Eagle"
  },
  "mission": {
    "title": "Nhiệm vụ chính: Sinh tồn trong Biệt thự Spencer",
    "goal": "Sống sót trong 7 ngày hoặc tiêu diệt Boss sinh học T-002 Tyrant",
    "reward": "1.000 điểm thưởng; 1 Chi tiết phụ tuyến cấp D",
    "failurePenalty": "Trừ 1.000 điểm thưởng. Số điểm âm sẽ bị Chủ Thần tiến hành XÓA SỔ.",
    "deadline": "7 ngày (168 giờ)",
    "isMainMission": true
  },
  "newbies": [
    {
      "appearance": "Thanh niên đeo kính gọng đen run rẩy",
      "name": "Trần Văn Nam",
      "age": 24,
      "occupation": "Lập trình viên",
      "background": "Bị kiệt sức khi OT ban đêm",
      "talent": "Tư duy logic",
      "status": "active",
      "isNameKnown": false,
      "isDetailsKnown": false
    }
  ],
  "squadPipelineLog": "Thông báo sào lọc tân binh...",
  "openingFacts": [
    "Nhân vật chính tỉnh dậy trên sàn đá lạnh lẽo...",
    "Xung quanh là những người lạ mặt đang hoảng loạn..."
  ]
}`;
  }


  public static buildSinglePhaseWriterPrompt(
    character: CharacterSetupFormValue,
    scenario: any,
    mission: any,
    initialTimeLabel: string,
    genesisData: any,
    writingStyle: string
  ): string {
    const newbiesSummary = (genesisData.newbies || [])
      .map((n: any) => `- ${n.appearance} (Tình trạng: ${n.status || 'active'})`)
      .join('\n');

    return `Hãy viết chương mở đầu cho câu chuyện sinh tồn Vô Hạn Khủng Bố.

DỮ LIỆU ĐẦU VÀO:
- Nhân vật chính: ${character.name} (${character.age} tuổi, ${character.occupation}).
- Xuất thân & Tính cách: ${character.bgOrigin || 'Chưa rõ'}, ${character.bgPersonality || 'Điềm tĩnh'}.
- Thế giới phim: ${scenario.worldName}${scenario.releaseYear ? ' (' + scenario.releaseYear + ')' : ''}.
- Địa điểm bắt đầu: ${scenario.location}.
- Thời gian in-world: ${initialTimeLabel}.
- Người dẫn nhập (mô tả diện mạo người lạ): ${scenario.guideName || 'Người đàn ông trung niên'} (${scenario.guideDesc || 'mang vết sẹo dài trên má, ánh mắt lạnh như băng'}).
- Danh sách những người lạ cùng tỉnh dậy (Tân binh):
${newbiesSummary || 'Không có tân binh khác.'}
- Vật phẩm nhân vật đang mang theo: ${character.basicItems || 'Điện thoại, ví tiền'}.
- Nhiệm vụ Chủ Thần: ${mission.title} - ${mission.goal} (Thưởng: ${mission.reward}; Phạt: ${mission.failurePenalty || 'Trừ 1.000 điểm thưởng. Âm điểm bị XÓA SỔ'}).
- Các tình tiết cốt lõi: ${(genesisData.openingFacts || []).join('; ')}.
- Văn phong mong muốn: ${writingStyle || 'creative_free'}.

NHẮC LẠI NGUYÊN TẮC QUAN TRỌNG:
1. PRIVACY & ANONYMITY: Nhân vật chính tuyệt đối KHÔNG BIẾT tên thật hay nghề nghiệp của bất cứ ai (kể cả Người dẫn nhập và các Tân binh) khi mới mở mắt ra. Chỉ miêu tả họ qua diện mạo/trang phục bên ngoài (ví dụ: "thanh niên đeo kính", "người đàn ông trung niên").
2. FILM NATIVE: Cư dân thế giới phim hoàn toàn không biết gì về hệ thống hay Chủ Thần.
3. TUYỆT ĐỐI CẤM đặt câu hỏi ở cuối đoạn văn tự sự (không dùng dấu '?', không hỏi "Bạn làm gì tiếp theo?", "Liệu bạn có...", "Bạn chọn xử trí thế nào?"). Bắt đầu và kết thúc bằng cảnh mở hoàn toàn tự nhiên, miêu tả chi tiết cảm giác hoặc tình thế căng thẳng mà TUYỆT ĐỐI KHÔNG CÓ CÂU HỎI hay dấu '?' ở cuối bài.
4. VÒNG BẢO HỘ TÂN THỦ: BẮT BUỘC miêu tả một màng chắn ánh sáng mờ nhạt (vòng bảo hộ) bao bọc nhóm người mới tỉnh dậy, ngăn cách họ với hiểm nguy của thế giới phim bên ngoài. Vòng bảo hộ này đang có đồng hồ đếm ngược (ví dụ 5 phút hoặc 10 phút) trước khi biến mất.
5. THÔNG BÁO CHỦ THẦN: Tuyệt đối KHÔNG lồng ghép hay chèn trực tiếp thông báo Chủ Thần vào trường "narrative". Thay vào đó, hãy trả về nó trong trường JSON riêng biệt "godSystemAnnouncement" ở gốc với nội dung định dạng đầy đủ: "[Thông báo Chủ Thần: ${mission.title}] [Mục tiêu: ${mission.goal}] [Thưởng: ${mission.reward}] [Phạt thất bại: ${mission.failurePenalty || 'Trừ 1.000 điểm thưởng. Số điểm âm sẽ bị XÓA SỔ'}]".`
  }

  public static buildSinglePhaseBriefPrompt(assembledContext: any): string {
    return `Bạn là Game Master / Đạo diễn kịch bản tối cao của hệ thống Infinite Terror. 
Hãy phân tích tình huống hiện tại và hành động của người chơi để đưa ra MỘT BẢN TÓM TẮT DIỄN BIẾN (STORY BRIEF) ngắn gọn.

Bản tóm tắt này sẽ được dùng làm căn cứ để viết chương truyện chi tiết sau đó.
Yêu cầu tóm tắt bao gồm:
1. Kết quả hành động (Thành công/Thất bại/Biến cố).
2. Phản ứng của môi trường và các NPC xung quanh.
3. Thay đổi về trạng thái nhân vật (Thể lực, vết thương, tâm lý).
4. Các thông tin cốt lõi cần được Chủ Thần thông báo (nếu có).

DỮ LIỆU ĐẦU VÀO:
- Hành động: ${assembledContext.currentPlayerAction}
- Bối cảnh: ${assembledContext.fullAssembledText}

HÃY TRẢ VỀ DUY NHẤT VĂN BẢN TÓM TẮT NGẮN GỌN (Dưới 300 từ).`;
  }

  public static buildStructuredNarrativePrompt(
    brief: string,
    assembledContext: any,
    campaign: any
  ): string {
    return `Bạn là Đại Văn Hào / Tác giả tiểu thuyết vô hạn lưu kinh dị đỉnh cao, tuân thủ Infinite Terror Narrative Enhancement Contract v1.4.
Dựa trên BẢN TÓM TẮT DIỄN BIẾN (Brief) được cung cấp, hãy viết chương truyện tiếp theo chi tiết, sống động và đầy kịch tính.

=== BẢN TÓM TẮT DIỄN BIẾN (STORY BRIEF) ===
${brief}

NHIỆM VỤ CỦA BẠN:
Tạo ra một phản hồi JSON cấu trúc chứa các phần riêng biệt để hệ thống hiển thị một cách UX/UI tối ưu.

CẤU TRÚC JSON YÊU CẦU:
{
  "narrativeProse": "Đoạn văn tự sự tiểu thuyết trau chuốt, giàu hình ảnh giác quan, mô tả diễn biến câu chuyện.",
  "godSystemAnnouncement": "Lời thông báo cơ giới, lạnh lẽo của Chủ Thần (nếu có sự kiện quan trọng, phần thưởng, nhiệm vụ hoặc cảnh báo). Trả về null nếu không có.",
  "characterReflection": "Đoạn mô tả ngắn về cảm nhận nội tâm hoặc trạng thái cơ thể hiện tại của nhân vật (mệt mỏi, đau đớn, hưng phấn).",
  "statePatch": {
    "fatigueChange": 0, // Thay đổi thể lực (-15 đến +15)
    "rewardPointsChange": 0,
    "mentalState": { "label": "...", "description": "..." },
    "bodyState": { "label": "...", "description": "..." },
    "newStatuses": [],
    "removedStatusNames": [],
    "missionUpdates": [],
    "newMissions": [], // Nếu kích hoạt Nhiệm vụ phụ tuyến (Side Mission Seed), trả về mảng object gồm: { "id": "mission-side-...", "title": "Nhiệm vụ phụ: ...", "description": "...", "goal": "...", "reward": "500 điểm thưởng; 1 Chi tiết phụ tuyến cấp F", "failurePenalty": "Trừ 500 điểm thưởng", "deadline": "24 giờ", "isMainMission": false }
    "discoveredCodex": [],
    "narrativeBeats": [], // Nhãn tóm tắt ngắn gọn các bước ngoặt/điểm nhấn trong cảnh (ví dụ: ["Máu đầu tiên", "Thoát hiểm ngoạn mục"])
    "backgroundEcho": { "title": "Hồi ức...", "content": "..." } // (Tùy chọn) Một đoạn ký ức hoặc dư âm từ bối cảnh nhân vật trỗi dậy dựa trên tình huống hiện tại. Trả về null nếu không có.
  }
}

QUY TẮC NARRATIVE ENHANCEMENT:
1. Văn phong: Cinematic, dồn dập, tiếng Việt trau chuốt. 
2. Tuyệt đối không dùng từ ngữ Meta (HP, Mana, Level, Game) trong narrativeProse.
3. "godSystemAnnouncement" phải mang âm hưởng máy móc, vô cảm của một thực thể tối cao.
4. "characterReflection" tập trung vào cảm giác vật lý (nhịp tim, hơi thở, sự nhức nhối của vết thương).
5. KẾT THÚC CẢNH MỞ: Dừng ở cao trào, KHÔNG đặt câu hỏi ở cuối đoạn văn.
6. QUY ĐỊNH PHẦN THƯỞNG CHỦ THẦN: Mọi phần thưởng nhiệm vụ/sự kiện từ Chủ Thần phải tuân thủ nghiêm ngặt tài liệu hệ thống (/docs). Chỉ được phép sử dụng hai loại tài nguyên: "điểm thưởng" (Reward Points) và "Chi tiết phụ tuyến cấp [Rank]" (Side Plot Details, với các cấp F, D, C, B, A, S, SS, SSS). TUYỆT ĐỐI NGHIÊM CẤM sử dụng các từ ngữ sai lệch như "Mảnh vỡ ký ức", "Mảnh ghép gen", "Mảnh vỡ", "Mảnh ghép", hoặc trực tiếp ban thưởng vật phẩm/trang bị/chỉ số trong thông báo của Chủ Thần.

Văn phong mong muốn: ${campaign.isHellMode ? 'canon_strict' : 'creative_free'}`;
  }

  public static getWriterSystemInstruction(): string {
    return SYSTEM_NARRATIVE_WRITER_PROMPT;
  }
}
