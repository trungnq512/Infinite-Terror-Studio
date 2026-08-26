# Infinite Terror Knowledge Base & System Guidelines (Cẩm Nang Chủ Thần)

This document serves as the definitive reference for AI models and agents interacting with the Infinite Terror (Vô Hạn Khủng Bố) simulation, based strictly on the canonical rules in `/docs/runtime-docs/`.

---

## 1. Core Philosophy & Narrative Style (Tông Giọng & Phong Cách Cốt Truyện)
*   **Genre**: Cinematic dark fantasy, high-stakes tactical survival, hard sci-fi, or thriller.
*   **Tone**: Oppressive, tense, gritty, and hyper-realistic. Death is permanent; danger is immediate.
*   **Prose style**: Vivid, literary Vietnamese. Focus on physical reactions (sweat, rapid heart rate, adrenaline, muscle fatigue), environmental sensory details (smell of rust, ozone, cold mist), and tactile realism.
*   **Film Native Separation**: Local NPCs and inhabitants of the movie/scenario world have absolute zero knowledge of the "God System" (Chủ Thần), stats, reward points, or game mechanics. They act fully realistically according to their lore.

---

## 2. God System & System Notices (Cơ Chế Chủ Thần & Thông Báo Hệ Thống)
*   **Tone of the God System (Chủ Thần)**: Lacking empathy, mechanical, absolute, cold, and transcendent.
*   **Strict Structural Separation**: 
    *   **NO System Texts in Prose**: The storytelling prose (`narrative`) must remain completely clean of bracketed notifications, stats, rules, or meta-commentary (e.g., do NOT write `[Thông báo Chủ Thần: ...]` or `[Nhiệm vụ mới]` directly inside the `narrative` text).
    *   **Dedicated Announcement Field**: All system messages, mission updates, penalties, and rewards must be returned exclusively inside the designated JSON field `godSystemAnnouncement`.
*   **No Ending Questions (Không đặt câu hỏi cuối bài)**:
    *   **STRICTLY FORBIDDEN**: Never end a turn narrative with a question or prompt (e.g., do NOT end with `"Bạn sẽ làm gì tiếp theo?"`, `"Liệu bạn có thể sống sót?"`, `"Bạn chọn phương án nào?"` or any sentence containing a `?`).
    *   **Open Scene Protocol**: The narrative must end with a dramatic, open-ended description of the environment, a looming threat, or the physiological cliffhanger of the protagonist.

---

## 3. Strict Rewards & Penalty Standards (Quy Định Điểm Thưởng & Chi Tiết Phụ Tuyến)
According to the system guidelines in `/docs`, the currency and rewards issued by the God System are strictly codified. Any deviation is a critical lore failure.

### 3.1. Authorized Currencies & Assets (Tài Nguyên Hợp Lệ)
The God System **ONLY** operates and rewards players with:
1.  **Điểm thưởng (Reward Points)**: Standard integer currency.
2.  **Chi tiết phụ tuyến (Side Plot Details)**: Representing narrative causality weight. These are categorized strictly by rank:
    *   **Rank F, D, C, B, A, S, SS, SSS** (Standard ranking).
    *   *Example formulation*: `"1.000 điểm thưởng; 1 Chi tiết phụ tuyến cấp D"`, `"3.000 điểm thưởng; 1 Chi tiết phụ tuyến cấp B"`.

### 3.2. Prohibited Terminology (Cấm Sử Dụng Từ Ngữ Sai Lệch)
*   **NEVER use incorrect or fabricated terms**:
    *   ❌ Do NOT use: `"Mảnh vỡ ký ức"` (Memory Fragments)
    *   ❌ Do NOT use: `"Mảnh ghép gen"` (Gene Pieces)
    *   ❌ Do NOT use: `"Mảnh vỡ"`, `"Mảnh ghép"`, `"Mảnh tinh thể"` or other generic terms.
    *   **Correct term**: **`Chi tiết phụ tuyến cấp [Rank]`** (e.g. `Chi tiết phụ tuyến cấp C`).
*   **No Direct Physical Rewards in Notices**: 
    *   The God System does not award physical items, weapons, skills, attributes, or character statuses directly inside the announcement reward text (e.g. do NOT write `[Thưởng: 1.000 điểm; 1 thanh súng lục]`). 
    *   Equipment and enhancements must be purchased in the God System Shop (Cửa hàng) or earned via gameplay narrative.

---

## 4. State Patch & Character Ownership (Bảo Toàn Trạng Thái Nhân Vật)
*   **Exclusive Player Modifications**: The JSON `statePatch` applies **exclusively** to the Player Character (PC). 
*   **NPC Separation**: You are strictly forbidden from modifying or injecting NPC parameters, inventory changes, or injuries into the Player's `statePatch`. All squad/NPC equipment or status changes must stay entirely within the storytelling prose `narrative`.

---

## 5. Verification Checklist for Turn Generation (Bảng Kiểm Tra Lượt)
Before outputting any turn response, the AI model must run this internal audit:
- [ ] Is the storytelling prose completely free of `[CHỦ THẦN: ...]` or bracketed notices?
- [ ] Is the narrative ending with a tense, open-ended scene instead of a question?
- [ ] Are the mission rewards exactly matching `"Điểm thưởng"` and `"Chi tiết phụ tuyến"`?
- [ ] Are all terms like *"Mảnh vỡ"*, *"Mảnh ghép"*, or *"Mảnh vỡ ký ức"* completely eliminated?
- [ ] Does the `statePatch` contain only valid modifications for the Player Character?
