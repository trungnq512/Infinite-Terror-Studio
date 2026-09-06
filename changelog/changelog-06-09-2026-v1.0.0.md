# Changelog: Infinite Terror Studio (Vô Hạn Khủng Bố)
**Ngày ghi nhận:** 06-09-2026  
**Phiên bản:** v1.0.0  
**Mục tiêu cập nhật:** Tối ưu hóa hệ thống RAG, bảo vệ tính toàn vẹn của mạch truyện (Anti-Repetition & Continue Story), ngăn chặn rò rỉ bộ nhớ AI (Memory Leak Remediation), và bảo đảm suất hiển thị Từ điển Codex (Force Codex Inclusion).

---

## 1. Tối Ưu Hóa RAG: Bỏ LLM Re-Ranking & Áp Dụng Multi-Source Weighting
- **Loại bỏ LLM Re-ranking thứ cấp:** Loại bỏ bước dùng LLM phụ để chấm điểm lại RAG chunks, giúp giảm độ trễ 2–4 giây mỗi lượt chơi, tiết kiệm token và bảo toàn 100% dữ liệu canon gốc mà không bị lọc nhầm.
- **Áp dụng Trọng số Đa nguồn (Multi-Source Weighting)** tại `GenesisRagService`:
  - `CODEX` (Nhân vật, NPC, Roster, Hồ sơ thực thể): **1.6** (Mức ưu tiên cao nhất, chống quên hoặc nhận diện sai nhân vật).
  - `AI_MEMORY` (Bộ nhớ AI, chỉ số tâm lý, trạng thái chấn thương): **1.5**.
  - `STORY_HISTORY` (Lịch sử mạch truyện, các lượt chơi gần nhất, nhật ký sự kiện): **1.45**.
  - `CORE_LORE` (Luật ngầm thế giới phim, vật lý, cơ chế Chủ Thần): **1.4**.
  - `QUEST` (Nhiệm vụ chính tuyến / phụ tuyến): **1.25**.
  - `ITEM / SKILL` (Quy tắc vật phẩm, kỹ năng): **1.1**.
- **Cơ chế Direct Hit Guarantee (Trúng đích trực tiếp):** Tự động nhân hệ số **2.0x** cho các chunk dữ liệu có tiêu đề hoặc thực thể trùng khớp trực tiếp với hành động và ngữ cảnh của người chơi.

---

## 2. Bảo Đảm Suất Hiển Thị Từ Điển Codex (Force Codex Inclusion)
- **Bảo lưu tối thiểu 1–2 vị trí cho Codex:** Trong hàm phân bổ ngân sách token (`trimToTokenBudget` của `GenesisRagService`), luôn dành riêng tối thiểu 1–2 slot ưu tiên cao nhất cho các thực thể Codex/NPC có liên quan đến phân cảnh hiện tại.
- **Bổ sung `relevantCodexEntries` vào `ResolvedTurnPacket`:** Tự động tiêm các mục Codex liên quan vào gói sự kiện lượt được chuyển cho Writer model (`PromptBuilderService.enforceCodexInclusion`), đảm bảo văn phong và hành vi của đồng đội (Trịnh Xá, Chiêm Lam, Trương Kiệt...) luôn nhất quán.

---

## 3. Chống Rò Rỉ Bộ Nhớ AI (AI Memory Leak Detection & Remediation)
- **Nâng cấp `NarrativeSanitizerUtil`:**
  - `detectAIMemoryLeaks(text)`: Tự động phát hiện các chuỗi meta rò rỉ từ mô hình như `npcIntent`, `ideas`, `newElements`, `majorChanges`, hoặc các thẻ hệ thống `[AI_MEMORY: ...]`, `[STAT_CHANGE: ...]`.
  - `extractLeakedAIMemory(narrative)`: Tự động bóc tách các khối JSON và thẻ hành động cơ học ra khỏi văn xuôi tự sự, trả dữ liệu sạch sẽ về cấu trúc bộ nhớ và giữ cho phần mô tả văn học nguyên bản 100%.
  - `extractAllTags(text)`: Bộ parser regex không cần gọi LLM, nhận diện và chuẩn hóa các thẻ `STAT_CHANGE`, `CURRENCY_CHANGE`, `INVENTORY_ADD`, `INVENTORY_REMOVE`, `CODEX_NEW`, `MISSION_UPDATE`.
- **Nâng cấp `NarrativeValidatorService`:**
  - Kiểm tra mã `NV-MEMORY-LEAK`: Cảnh báo và đánh dấu không hợp lệ nếu văn bản tự sự chứa rác hệ thống hoặc mã JSON rò rỉ.
  - Kiểm tra mã `NV-ENDING-QUESTION`: Kiểm tra vi phạm Giao thức Cảnh Mở (Open Scene Protocol).

---

## 4. Chống Lặp Lại & Thúc Đẩy Diễn Biến Cốt Truyện (Anti-Repetition & Continue Story Architecture)
- **Quy tắc Chống Lặp Lại trong System Instruction (`prompt-templates.ts`):**
  - Nghiêm cấm lặp lại nguyên văn hoặc tóm tắt lại câu kết của lượt trước.
  - Nghiêm cấm các câu mở đầu tóm tắt sáo rỗng như: *"Ở lượt trước..."*, *"Tiếp tục diễn biến..."*, *"Sau khi..."*, *"Như đã biết..."*.
- **Hàm `NarrativeSanitizerUtil.cleanRepetitiveStart()`:**
  - Tự động cắt bỏ các đoạn mở đầu mang tính recap khi phát hiện sự lặp lại giữa hai lượt chơi kế tiếp.
- **Thực thi Giao thức Cảnh Mở (Open Scene Protocol):**
  - Buộc lượt chơi dừng lại ở cao trào, miêu tả cảm quan môi trường hoặc mối nguy hiểm cận kề.
  - Tuyệt đối cấm kết thúc lượt chơi bằng câu hỏi (không có dấu `?` cuối câu, không hỏi *"Bạn sẽ làm gì tiếp theo?"*).

---

## 5. Bảo Tồn Kiến Trúc Hệ Thống & Giao Diện
- **Bảo lưu UI Lock (`RULE[AGENTS_md]`):** Tuyệt đối không thay đổi giao diện Dark Sci-fi / Ngọc lục bảo Chủ Thần hiện tại, giữ nguyên cấu trúc Quick Panel 2 cột và các thành phần trạng thái.
- **Bảo lưu Kiến Trúc Server-side RAG:** Toàn bộ dữ liệu Vector DB và logic RAG tiếp tục vận hành an toàn trên Express/Node.js backend, không chuyển xuống Web Worker/Client để tránh làm nặng trình duyệt và bảo mật luồng dữ liệu.
