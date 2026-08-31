import fs from 'fs';
const content = fs.readFileSync('src/server/app-logic.ts', 'utf8');

const targetContent = `- KHI HOÀN THÀNH NHIỆM VỤ CHÍNH HOẶC KẾT THÚC THỜI HẠN: Toàn bộ thành viên sống sót của tiểu đội sẽ bị cột sáng kéo về Không Gian Chủ Thần. Cập nhật 'sceneContext.place' thành "Không Gian Chủ Thần" và 'sceneContext.deadline' thành "Không có".`;

const replacement = `- KHI HOÀN THÀNH NHIỆM VỤ CHÍNH HOẶC KẾT THÚC THỜI HẠN: Toàn bộ thành viên sống sót của tiểu đội sẽ bị cột sáng kéo về Không Gian Chủ Thần. Cập nhật 'sceneContext.place' thành "Không Gian Chủ Thần" và 'sceneContext.deadline' thành "Không có". NGAY TRONG LƯỢT NÀY, BẮT BUỘC TỔNG KẾT VÀ TRAO THƯỞNG: Cập nhật missionDelta.update cho Nhiệm vụ chính và tất cả nhiệm vụ phụ chưa hoàn thành; ĐỒNG THỜI BẮT BUỘC phải cộng toàn bộ điểm thưởng và chi tiết phụ tuyến tương ứng vào sidebarDelta.rewardPointsChange và sidebarDelta.sidePlotChange ngay lập tức (Không được chờ lượt sau).`;

if (content.includes(targetContent)) {
  fs.writeFileSync('src/server/app-logic.ts', content.replace(targetContent, replacement));
  console.log("Updated app-logic.ts successfully");
} else {
  console.log("Target content not found in app-logic.ts");
}
