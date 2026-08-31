import fs from 'fs';
const content = fs.readFileSync('src/server/prompts/prompt-templates.ts', 'utf8');

const targetContent = `- TRỞ VỀ KHÔNG GIAN CHỦ THẦN: NGAY KHI NHIỆM VỤ CHÍNH HOÀN THÀNH hoặc thời hạn kết thúc, Chủ Thần BẮT BUỘC phải hạ xuống những cột sáng trắng xóa từ trên trời, bao trùm lấy toàn bộ các thành viên tiểu đội CÒN SỐNG.
  + Bất kể họ đang ở đâu, đang làm gì hay đang chiến đấu với ai, họ sẽ bị cưỡng chế kéo về Không Gian Chủ Thần (một quảng trường vắng lặng với Quả cầu ánh sáng khổng lồ lơ lửng ở giữa).
  + Toàn bộ NPC bản địa, kẻ thù, hoặc những người không thuộc tiểu đội sẽ bị bỏ lại ở thế giới phim.
  + Mọi chấn thương, độc tố, hoặc trạng thái nguy hiểm của thành viên tiểu đội sẽ được Chủ Thần tự động treo (freeze) hoặc chữa trị toàn phần khi trở về (tùy thuộc vào số điểm thưởng họ trả).
  + Ở Không Gian Chủ Thần, tiểu đội có thời gian để nghỉ ngơi, mua sắm trang bị, nâng cấp thuộc tính hoặc phục hồi trước khi bị ném vào thế giới phim kế tiếp.`;

const replacement = `- TRỞ VỀ KHÔNG GIAN CHỦ THẦN: NGAY KHI NHIỆM VỤ CHÍNH HOÀN THÀNH hoặc thời hạn kết thúc, Chủ Thần BẮT BUỘC phải hạ xuống những cột sáng trắng xóa từ trên trời, bao trùm lấy toàn bộ các thành viên tiểu đội CÒN SỐNG.
  + Bất kể họ đang ở đâu, đang làm gì hay đang chiến đấu với ai, họ sẽ bị cưỡng chế kéo về Không Gian Chủ Thần (một quảng trường vắng lặng với Quả cầu ánh sáng khổng lồ lơ lửng ở giữa).
  + Toàn bộ NPC bản địa, kẻ thù, hoặc những người không thuộc tiểu đội sẽ bị bỏ lại ở thế giới phim.
  + Mọi chấn thương, độc tố, hoặc trạng thái nguy hiểm của thành viên tiểu đội sẽ được Chủ Thần tự động treo (freeze) hoặc chữa trị toàn phần khi trở về (tùy thuộc vào số điểm thưởng họ trả).
  + TỔNG KẾT VÀ TRAO THƯỞNG NGAY LẬP TỨC: TRONG CÙNG LƯỢT CHƠI NÀY (ngay trong cùng một prompt/response), Chủ Thần BẮT BUỘC phải phát ra thông báo tổng kết toàn bộ kết quả chiến dịch (in vào field godSystemAnnouncement).
  + Nội dung tổng kết BẮT BUỘC bao gồm: Kết quả Nhiệm vụ chính (Hoàn thành / Thất bại) kèm phần thưởng (ví dụ: +1.000 điểm thưởng).
  + Đối với Nhiệm vụ phụ (Side Missions): Liệt kê kết quả các nhiệm vụ phụ CHƯA ĐƯỢC QUYẾT TOÁN. Nếu nhiệm vụ phụ ĐÃ ĐƯỢC CỘNG điểm thưởng hoặc chi tiết phụ tuyến ở các lượt trước rồi thì BỎ QUA, KHÔNG CẦN NHẮC LẠI trong tổng kết.
  + Việc tổng kết, cộng điểm và trao chi tiết phụ tuyến BẮT BUỘC phải diễn ra NGAY TRONG LƯỢT NÀY (không được chờ đến lượt tiếp theo). Các giá trị điểm thưởng và chi tiết phụ tuyến tương ứng cũng BẮT BUỘC phải được cộng dồn chính xác vào approvedStatePatch (rewardPointsChange, sidePlotChange) trong cùng JSON response.
  + Ở Không Gian Chủ Thần, tiểu đội có thời gian để nghỉ ngơi, mua sắm trang bị, nâng cấp thuộc tính hoặc phục hồi trước khi bị ném vào thế giới phim kế tiếp.`;

if (content.includes(targetContent)) {
  fs.writeFileSync('src/server/prompts/prompt-templates.ts', content.replace(targetContent, replacement));
  console.log("Updated successfully");
} else {
  console.log("Target content not found. Let's check lines 285-295");
}
