# Kiến trúc hệ thống Mô phỏng Vô Hạn Khủng Bố (Infinite Terror Studio Architecture Guide)

Tài liệu này mô tả chi tiết toàn bộ luồng hoạt động (Data Flow), vòng đời xử lý lượt chơi (Game Turn Lifecycle), cấu trúc Prompt đa tầng (Layered Context Prompt) và cơ chế Đồng bộ trạng thái (State Synchronization) của dự án **Infinite Terror Studio**.

---

## 1. Bản đồ tổng quan Hệ thống (System Flow Diagram)

Dưới đây là sơ đồ dòng dữ liệu từ khi Người chơi nhập hành động (Player Action), qua bộ lọc Kiểm duyệt Chiến thuật (Validation Engine), đóng gói ngữ cảnh, gửi đến Trí tuệ Nhân tạo (Gemini Pro), nhận phản hồi và cập nhật lại Sổ cái Chiến dịch (Campaign Ledger).

```mermaid
graph TD
    %% Nodes
    A[Người chơi - Player UI] -->|1. Nhập Hành động / Action| B(Bộ lọc Chiến thuật - Validation Engine)
    
    B -->|2a. Quét Chỉ số & Kỹ năng & Thể lực| C{Kiểm tra tính hợp lệ}
    C -->|Nếu vi phạm vật lý/skill| D[Phát sinh Thẻ Ràng buộc / Validation Tags & Directives]
    C -->|Nếu hành động bình thường| E[Không phát sinh Thẻ]
    
    B -->|2b. Ngăn chặn Hack/Prompt Injection| F[Thẻ cảnh báo Bảo mật / Security Alerts]
    
    D & E & F -->|3. Đóng gói Hành động| G(Bộ lắp ráp Ngữ cảnh - Context Engine)
    
    H[(Sổ cái Chiến dịch / Campaign State)] -->|4a. Nạp Trạng thái, Túi đồ, Codex| G
    I[(Ký ức & Lịch sử lượt chơi / Memory Service)] -->|4b. Nạp 5 lượt chơi gần nhất| G
    
    G -->|5. Tổng hợp Prompt Đa tầng / Layer 1-5| J(Gemini LLM API Gateway)
    
    J -->|6. Phản hồi JSON Cấu trúc| K(Bộ xử lý & Chuẩn hóa / Response Validator)
    
    K -->|7a. Áp dụng Patch Trạng thái / statePatch| L(Cập nhật Thể lực & Chỉ số nhân vật)
    K -->|7b. Thêm/Xóa Codex / codexEntries| M(Cập nhật Túi đồ, Kỹ năng, Thế giới)
    K -->|7c. Lọc Thông báo Chủ Thần / lordGodAnnouncement| N(Hiển thị hộp thoại Chủ Thần)
    K -->|7d. Lưu Lịch sử / narrative| O(Ghi nhớ Ký ức Lượt)
    
    L & M & N & O -->|8. Đồng bộ Sổ cái| H
    H -->|9. Cập nhật giao diện mượt mà| A
```

---

## 2. Biểu đồ tuần tự Vòng đời một Lượt chơi (Sequence Diagram)

Biểu đồ dưới đây biểu diễn chi tiết trình tự thời gian và tương tác giữa các Service trong hệ thống khi một lượt chơi được kích hoạt:

```mermaid
sequenceDiagram
    autonumber
    actor Player as Người chơi (UI)
    participant PlayComp as PlayComponent
    participant ValEngine as ValidationEngineService
    participant ContextEng as ContextEngineService
    participant Backend as Backend Server (Express)
    participant Gemini as Gemini API (Models)
    participant StoryMem as StoryMemoryService

    Player->>PlayComp: Nhập hành động & Nhấn "Gửi" (Submit)
    Note over PlayComp: Trạng thái UI chuyển sang "Đang chờ Chủ Thần..."
    
    PlayComp->>ValEngine: validateUserAction(ActionText, Campaign)
    Note over ValEngine: Quét thuộc tính, chấn thương chân,<br/>kỹ năng cần thiết, thể lực hiện tại
    ValEngine-->>PlayComp: Trả về { validationTags, additionalPrompt }
    
    PlayComp->>ContextEng: assembleContext(ActionText, Campaign, modelId)
    Note over ContextEng: Lắp ráp 5 tầng dữ liệu:<br/>L1: System, L2: Character State, L3: Codex,<br/>L4: Story History, L5: Action + Directives
    ContextEng-->>PlayComp: Trả về fullAssembledText (Prompt hoàn chỉnh)
    
    PlayComp->>Backend: HTTP POST /api/turn (payload: prompt, campaignState)
    Backend->>Gemini: generateContent(fullAssembledText)
    Note over Gemini: AI xử lý với tư cách Đại Văn Hào<br/>20 năm kinh nghiệm sáng tác chuyên nghiệp
    Gemini-->>Backend: Trả về JSON cấu trúc nghiêm ngặt (narrative, statePatch, lordGodAnnouncement...)
    Backend-->>PlayComp: Trả về JSON Turn Result
    
    Note over PlayComp: Cập nhật chỉ số (Fatigue, HP...) từ statePatch
    Note over PlayComp: Thêm/xóa vật phẩm/kỹ năng trong codexEntries
    PlayComp->>StoryMem: recordTurn(narrative, statePatch)
    Note over StoryMem: Lưu lại ký ức để làm ngữ cảnh lượt sau
    
    PlayComp-->>Player: Hiển thị đoạn văn mô tả chân thực (Prose) & Hộp thoại Chủ Thần (nếu có)
```

---

## 3. Kiến trúc 5 Tầng Ngữ cảnh (Layered Context Prompt)

Hệ thống sử dụng kỹ thuật **Deterministic Context Layering** để kiểm soát sự nhất quán của AI, triệt tiêu ảo tưởng (hallucination) và tối ưu hóa bộ nhớ đệm ẩn (implicit caching) của Gemini:

| Tầng | Tên gọi | Vai trò & Cách lắp ráp |
| :--- | :--- | :--- |
| **Layer 1** | **System Instructions** | Thiết lập cấu trúc cốt lõi, tông giọng Đại Văn Hào 20 năm kinh nghiệm, các nguyên tắc vật lý, chấn thương, và định dạng JSON bắt buộc. Lớp này byte-for-byte giống nhau qua mọi lượt để tối ưu cache. |
| **Layer 2** | **Player Character State** | Các chỉ số động hiện thời của Nhân vật chính (HP, MaxHP, Fatigue, Sức mạnh, Nhanh nhẹn, Tinh thần, Tình trạng vết thương, Khóa Gen). |
| **Layer 3** | **Active Codex Ledger** | Liệt kê danh sách các thực thể đang hoạt động xung quanh (Vật phẩm sở hữu, Kỹ năng đã học, NPC đồng hành, Bản đồ/Địa điểm hiện tại). |
| **Layer 4** | **Recent Story History** | Chứa tóm tắt bối cảnh vĩ mô cùng 5 lượt hội thoại lịch sử gần nhất, tạo cảm giác mạch lạc liên tục cho dòng thời gian cốt truyện. |
| **Layer 5** | **Current Action & Directives** | Hành động hiện tại của người chơi, được đính kèm các **Validation Tags** (ví dụ: `CONSTRAINT_LEG_INJURY_ACTIVE`) để định hướng AI viết kịch bản thất bại chân thực nếu người chơi cố chạy nhảy khi gãy chân. |

---

## 4. Cơ chế Đồng bộ hóa Trạng thái (State Synchronization Ledger)

Dự án sử dụng cơ chế **State Patching** thay vì ghi đè toàn bộ dữ liệu. Giúp bảo toàn tuyệt đối tiến trình nhân vật chính (PC) và tách biệt rõ ràng các thay đổi của NPC:

1. **State Patch Application**:
   - Khi Gemini trả về `statePatch` trong JSON, hệ thống sẽ thực hiện so khớp và cộng dồn các giá trị biến đổi thay vì gán cứng (ví dụ: `fatigueChange: +15` sẽ được cộng vào thể lực hiện tại).
2. **Dynamic Codex Management**:
   - Các vật phẩm thu thập được hoặc đánh mất trong câu chuyện được cập nhật vào mảng `codexEntries`.
   - Thuộc tính `isNpcOwned` (hoặc `npcOwned`) quy định quyền sở hữu. Nếu một vật phẩm thuộc về NPC Trương Kiệt, nó sẽ không xuất hiện trong túi đồ hiển thị của người chơi, bảo toàn ranh giới sở hữu trang bị.
3. **Chủ Thần (God System) Notices**:
   - Các dòng lệnh/nhiệm vụ hoặc điểm thưởng chỉ được hiển thị trong khung thiết kế viền xanh lục phát sáng chuyên biệt khi AI trả về dữ liệu trong trường `lordGodAnnouncement`. Mọi dòng thông báo thô sơ trong văn cảnh cốt truyện thông thường đều bị loại bỏ để giữ nguyên tính nghệ thuật của tác phẩm.

---

*Tài liệu được biên soạn bởi Trợ lý Lập trình AI Studio và lưu giữ tại gốc dự án để hỗ trợ việc phát triển, bảo trì lâu dài.*
