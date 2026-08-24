const fs = require('fs');
let code = fs.readFileSync('src/server/controllers/codex.controller.ts', 'utf8');

const newPrompt = `\`Bạn là trợ lý AI chuyên phân tích văn bản cho một game nhập vai Chủ Thần Không Gian (Vô Hạn Lưu).
Nhiệm vụ của bạn là đọc đoạn văn bản sau và trích xuất TẤT CẢ các mục Codex (Bách khoa toàn thư) MỚI vừa xuất hiện. ĐẶC BIỆT chú ý tìm kiếm và trích xuất:
1. Thông báo của Hệ thống Chủ Thần (God System notifications).
2. Vật phẩm, vũ khí mới xuất hiện (new items).
3. Sự xuất hiện của các NPC mới hoặc quái vật (NPC appearances).
4. Các kỹ năng đặc biệt, cường hóa hoặc huyết thống (special skills).

BẮT BUỘC phân loại cẩn thận trường "kind" để tránh nhầm lẫn giữa thông tin bách khoa (lore) và túi đồ/chỉ số cá nhân của nhân vật chính. Đảm bảo các buff/hiệu ứng tạm thời được phân tách rõ ràng với vật phẩm thực tế:
- "god_system" : Các thông báo, quy tắc, nhiệm vụ hoặc giọng nói trực tiếp từ Hệ thống Chủ Thần.
- "npc" : Các NPC quan trọng, người dẫn nhập, tân binh khác, quái vật.
- "location" : Địa điểm nổi bật, bối cảnh cốt truyện.
- "item" : CHỈ DÙNG CHO Vật phẩm/Vũ khí vật chất mà CHÍNH NHÂN VẬT CHÍNH đang sở hữu, đang cầm, hoặc vừa thu thập được. KHÔNG dùng cho buff vô hình.
- "lore_item" : Vật phẩm/Vũ khí CỦA NGƯỜI KHÁC (ví dụ: súng của NPC, đồ vật người khác cầm), hoặc đồ vật môi trường.
- "skill" : CHỈ DÙNG CHO Kỹ năng/Phép thuật/Huyết thống mà CHÍNH NHÂN VẬT CHÍNH vừa học được hoặc sở hữu.
- "lore_skill" : Kỹ năng/Phép thuật của NPC hoặc quái vật thi triển.
- "status" : CHỈ DÙNG CHO Trạng thái bất thường đang áp dụng trực tiếp lên cơ thể NHÂN VẬT CHÍNH (ví dụ: trúng độc, chảy máu).
- "buff_temporary" : Các buff tạm thời, bùa lợi, hoặc hiệu ứng hỗ trợ có thời hạn lên nhân vật chính (ví dụ: bùa tăng tốc, aura). Bắt buộc phải tách biệt mục này khỏi "item".
- "environment" : Các hiệu ứng môi trường, quy luật thế giới, hoặc phòng hộ của hệ thống (ví dụ: "Vòng bảo hộ tân thủ").

KHÔNG trích xuất các mục đã tồn tại trong danh sách này: [\${existingNames.join(', ')}]
Chỉ trích xuất các mục thực sự nổi bật và đáng chú ý.

Trả về kết quả DƯỚI DẠNG MẢNG JSON nghiêm ngặt (không markdown, không giải thích):
[
  {
    "id": "c-random-uuid",
    "name": "Tên mục (ngắn gọn, tối đa 3-4 từ)",
    "title": "Tên mục đầy đủ",
    "description": "Mô tả chi tiết dựa trên thông tin trong văn bản",
    "kind": "god_system|npc|location|item|lore_item|skill|lore_skill|status|buff_temporary|environment",
    "tags": ["tag1", "tag2"]
  }
]
Nếu không có mục nào mới hoặc đáng chú ý, trả về mảng rỗng []\``;

const startIndex = code.indexOf('\`Bạn là trợ lý AI chuyên phân tích văn bản cho một game nhập vai.');
const endIndex = code.indexOf('\nNếu không có mục nào mới hoặc đáng chú ý, trả về mảng rỗng []\`');

if (startIndex !== -1 && endIndex !== -1) {
  const newCode = code.substring(0, startIndex) + newPrompt + code.substring(endIndex + '\nNếu không có mục nào mới hoặc đáng chú ý, trả về mảng rỗng []\`'.length);
  fs.writeFileSync('src/server/controllers/codex.controller.ts', newCode);
  console.log('Successfully updated codex.controller.ts');
} else {
  console.log('Could not find prompt boundaries.');
}
