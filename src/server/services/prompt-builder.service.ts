import { CharacterSetupFormValue } from '../../types';
import { SYSTEM_NARRATIVE_WRITER_PROMPT } from '../prompts/prompt-templates';

export class PromptBuilderService {
  public static buildGenesisSimulationPrompt(
    character: CharacterSetupFormValue,
    isHellMode: boolean,
    writingStyle: string
  ): string {
    return `Bạn là Game Master tối cao của hệ thống Infinite Terror (Vô Hạn Khủng Bố), tuân thủ CANON HỢP NHẤT v6.11.
Hãy khởi tạo thông số, nhóm tân binh theo PIPELINE THỰC THI và bối cảnh khởi đầu cho chiến dịch.

=== QUY TRÌNH KỊCH BẢN PIPELINE KHỞI TẠO ĐỘI HÌNH ===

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
- Tổng hợp kỹ năng, nghề nghiệp và hỏa lực của cả đội (kể cả sức mạnh gánh đội của Người Dẫn Nhập) để lựa chọn THẾ GIỚI PHIM phù hợp (ví dụ: Resident Evil, Alien, Silent Hill, Predator, Jurassic Park, The Thing, Deep Blue Sea, Starship Troopers...).

BƯỚC 3: SÀO LỌC / ĐÀO THẢI THÀNH VIÊN (CUT OUT MEMBERS)
- Ngay khi nhập cảnh hoặc dịch chuyển, Chủ Thần hoặc môi trường khắc nghiệt có thể lập tức loại bỏ / phân tách một vài thành viên không đủ khả năng thích nghi (ví dụ: 1-2 tân binh hoảng loạn tháo chạy ra khỏi bán kính 100m của Chủ Thần bị nổ tung đầu, hoặc ngất xỉu không chịu nổi áp lực không gian).
- Ghi nhận chi tiết quy trình này vào trường squadPipelineLog và openingFacts.

=== QUY TẮC VỀ BẢO MẬT DANH TÍNH TẤT CẢ NGƯỜI LẠ (GUIDER VÀ TÂN BINH) ===
- TUYỆT ĐỐI KHÔNG DÙNG NÊU TÊN "Người Dẫn Đường" HAY "Cựu binh bí ẩn".
- BẮT BUỘC miêu tả Người Dẫn Nhập và các Tân binh bằng diện mạo/độ tuổi/xưng hô đời thường của những NGƯỜI LẠ MẶT ngẫu nhiên mà nhân vật chính nhìn thấy khi mới tỉnh dậy.
- Trong trường scenario.guideName: Đặt tên theo xưng hô diện mạo đó (ví dụ: "Người đàn ông trung niên", "Phụ nữ trung niên tóc ngắn").
- Trong trường scenario.guideDesc: Mô tả chi tiết trang phục, khí chất lạnh lùng, vết sẹo và khẩu súng trên tay.
- TUYỆT ĐỐI KHÔNG TIẾT LỘ TÊN THẬT, NGHỀ NGHIỆP, BỐI CẢNH HOẶC TÀI NĂNG CỦA CÁC TÂN BINH VÀ NGƯỜI DẪN NHẬP TRONG DẪN TRUYỆN MỞ ĐẦU. Nhân vật chính và các tân binh khi mới tỉnh dậy KHÔNG HỂ BIẾT GÌ VỀ NHAU trừ khi mở lời hỏi hoặc được tự giới thiệu trong hội thoại về sau.

=== YÊU CẦU THÔNG SỐ VÀ NHIỆM VỤ ===
- Phân tích Nhân vật chính để trích xuất mentalState, bodyState, extractedStatuses, Thể lực fatigue (50-150) và 6 chỉ số (15-35).
- Tạo DUY NHẤT một NHIỆM VỤ CHÍNH (Main Mission) rõ ràng. Phần thưởng (reward) tuân thủ Canon v6.11: "1000 điểm thưởng + 1 Chi tiết phụ tuyến cấp D". Cấm các từ meta "Thẻ biến số", "Bia biến số".
- 3-4 gạch đầu dòng openingFacts phản ánh khoảnh khắc nhân vật chính cùng nhóm tân binh tỉnh dậy under sự giám sát của gã người lạ tay lăm lăm khẩu súng.
- LƯU Ý QUAN TRỌNG: TUYỆT ĐỐI KHÔNG ĐƯỢC chứa các từ meta "Hell Mode", "Chế độ địa ngục", "Normal Mode", "Game Master", "Người chơi", "Chế độ game" trong bất kỳ trường dữ liệu nào.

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
    "intelligence": 20,
    "mentalForce": 20,
    "neuralReflex": 20,
    "muscleStrength": 20,
    "cellVitality": 20,
    "immunity": 20
  },
  "fatigue": { "current": 100, "max": 100 },
  "mentalState": { "label": "Hoang mang", "description": "Vừa tỉnh dậy..." },
  "bodyState": { "label": "Choáng váng", "description": "Đầu óc ê ẩm..." },
  "extractedStatuses": [
    { "name": "Choáng nhẹ", "description": "Do thay đổi không gian đột ngột", "severity": "minor" }
  ],
  "scenario": {
    "worldName": "Resident Evil 1",
    "location": "Toà biệt thự Spencer - Hành lang tầng 1",
    "worldRole": "Nạn nhân vô danh bị kéo vào thế giới phim",
    "context": "Không khí ẩm mốc, mùi máu tanh thoang thoảng...",
    "guideName": "Người đàn ông trung niên",
    "guideDesc": "Mang vết sẹo dài trên má, mặc áo khoác da sờn, tay cầm khẩu Desert Eagle"
  },
  "mission": {
    "title": "Nhiệm vụ chính: Sinh tồn trong Biệt thự Spencer",
    "goal": "Sống sót trong 7 ngày hoặc tiêu diệt Boss sinh học",
    "reward": "1000 điểm thưởng + 1 Chi tiết phụ tuyến cấp D"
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
- Thế giới phim: ${scenario.worldName}.
- Địa điểm bắt đầu: ${scenario.location}.
- Thời gian in-world: ${initialTimeLabel}.
- Người dẫn nhập (mô tả diện mạo người lạ): ${scenario.guideName || 'Người đàn ông trung niên'} (${scenario.guideDesc || 'mang vết sẹo dài trên má, ánh mắt lạnh như băng'}).
- Danh sách những người lạ cùng tỉnh dậy (Tân binh):
${newbiesSummary || 'Không có tân binh khác.'}
- Vật phẩm nhân vật đang mang theo: ${character.basicItems || 'Điện thoại, ví tiền'}.
- Nhiệm vụ Chủ Thần: ${mission.title} - ${mission.goal} (Thưởng: ${mission.reward}).
- Các tình tiết cốt lõi: ${(genesisData.openingFacts || []).join('; ')}.
- Văn phong mong muốn: ${writingStyle || 'creative_free'}.

NHẮC LẠI NGUYÊN TẮC QUAN TRỌNG:
1. PRIVACY & ANONYMITY: Nhân vật chính tuyệt đối KHÔNG BIẾT tên thật hay nghề nghiệp của bất cứ ai (kể cả Người dẫn nhập và các Tân binh) khi mới mở mắt ra. Chỉ miêu tả họ qua diện mạo/trang phục bên ngoài (ví dụ: "thanh niên đeo kính", "người đàn ông trung niên").
2. FILM NATIVE: Cư dân thế giới phim hoàn toàn không biết gì về hệ thống hay Chủ Thần.
3. TUYỆT ĐỐI CẤM đặt câu hỏi ở cuối đoạn văn tự sự (không dùng dấu '?', không hỏi "Bạn làm gì tiếp theo?", "Liệu bạn có...", "Bạn chọn xử trí thế nào?"). Bắt đầu và kết thúc bằng cảnh mở hoàn toàn tự nhiên, miêu tả chi tiết cảm giác hoặc tình thế căng thẳng mà TUYỆT ĐỐI KHÔNG CÓ CÂU HỎI hay dấu '?' ở cuối bài.
4. VÒNG BẢO HỘ TÂN THỦ: BẮT BUỘC miêu tả một màng chắn ánh sáng mờ nhạt (vòng bảo hộ) bao bọc nhóm người mới tỉnh dậy, ngăn cách họ với hiểm nguy của thế giới phim bên ngoài. Vòng bảo hộ này đang có đồng hồ đếm ngược (ví dụ 5 phút hoặc 10 phút) trước khi biến mất.
5. THÔNG BÁO CHỦ THẦN: BẮT BUỘC chèn lời thông báo lạnh lẽo, vô cảm của Chủ Thần vang lên trong đầu nhân vật chính hoặc hiển thị trên đồng hồ đen, trích dẫn chính xác nội dung nhiệm vụ: "${mission.title} - ${mission.goal} (Thưởng: ${mission.reward})". Đây là ngoại lệ duy nhất được phép dùng từ ngữ hệ thống trong narrative.`
  }

  public static getWriterSystemInstruction(): string {
    return SYSTEM_NARRATIVE_WRITER_PROMPT;
  }
}
