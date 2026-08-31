import fs from 'fs';
let content = fs.readFileSync('src/server/app-logic.ts', 'utf8');

const duplicate = ` NGAY TRONG LƯỢT NÀY, BẮT BUỘC TỔNG KẾT VÀ TRAO THƯỞNG: Cập nhật missionDelta.update cho Nhiệm vụ chính và tất cả nhiệm vụ phụ chưa hoàn thành; ĐỒNG THỜI BẮT BUỘC phải cộng toàn bộ điểm thưởng và chi tiết phụ tuyến tương ứng vào sidebarDelta.rewardPointsChange và sidebarDelta.sidePlotChange ngay lập tức (Không được chờ lượt sau). NGAY TRONG LƯỢT NÀY, BẮT BUỘC TỔNG KẾT VÀ TRAO THƯỞNG: Cập nhật missionDelta.update cho Nhiệm vụ chính và tất cả nhiệm vụ phụ chưa hoàn thành; ĐỒNG THỜI BẮT BUỘC phải cộng toàn bộ điểm thưởng và chi tiết phụ tuyến tương ứng vào sidebarDelta.rewardPointsChange và sidebarDelta.sidePlotChange ngay lập tức (Không được chờ lượt sau).`;
const correct = ` NGAY TRONG LƯỢT NÀY, BẮT BUỘC TỔNG KẾT VÀ TRAO THƯỞNG: Cập nhật missionDelta.update cho Nhiệm vụ chính và tất cả nhiệm vụ phụ chưa hoàn thành; ĐỒNG THỜI BẮT BUỘC phải cộng toàn bộ điểm thưởng và chi tiết phụ tuyến tương ứng vào sidebarDelta.rewardPointsChange và sidebarDelta.sidePlotChange ngay lập tức (Không được chờ lượt sau).`;

if(content.includes(duplicate)) {
  fs.writeFileSync('src/server/app-logic.ts', content.replace(duplicate, correct));
  console.log("Fixed!");
}
