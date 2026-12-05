# God System Notifications Specification (Chủ Thần / God System)

## 1. Introduction & Canonical Philosophy
In the **Infinite Terror Studio** universe, the **God System (Chủ Thần Không Gian)** is the absolute, omnipotent, rule-based overseer of all horror survival campaigns (e.g., Resident Evil, The Mummy, Aliens). It communicates with transmigrated teams via cold, mechanical, precision-crafted system announcements.

Every God System broadcast follows rigorous formatting rules and conveys specific canonical game events: scenario entries, main quests, side quests, team casualties, rewards/penalties, and danger level spikes.

---

## 2. Canonical God System Notification Cases

The God System broadcasts announcements across 6 canonical cases:

### Case 1: Scenario Entry Announcement (Khởi đầu màn chơi / Vào màn)
- **Context**: Triggered at the very beginning of a horror movie scenario when transmigrators materialize in the dimension.
- **Content**: Movie title, background lore summary, initial participant count, and survival duration requirement.
- **Example**: `[00:00:00] Chào mừng đến với Không gian Chủ Thần. Phim trường: Resident Evil (Biệt thự Spencer). Thời gian tồn tại tối thiểu: 24 giờ. Số lượng thành viên: 6.`

### Case 2: Main Quest Assignment (Nhiệm vụ chính / Main Mission)
- **Context**: Issued immediately after scenario entry or upon entering a new narrative chapter. Mandatory completion required to avoid total team erasure.
- **Attributes**: Title, goal, reward points (Thưởng điểm), failure penalty (Hình phạt / Xóa sổ), deadline.
- **Example**: `[00:05:00] Nhiệm vụ chính: Sống sót trong Biệt thự Spencer trong vòng 24 giờ. Phần thưởng: 2000 điểm thưởng. Hình phạt: Xóa sổ (Death).`

### Case 3: Side Quest & Branch Plot Trigger (Nhiệm vụ phụ / Side Plot / Chi nhánh cốt truyện)
- **Context**: Triggered when players interact with hidden clues, rescue key NPCs, or challenge elite monsters. Linked to side plot rank rewards (`F, D, C, B, A, S, SS, SSS`).
- **Example**: `[00:15:30] Nhiệm vụ phụ kích hoạt: Tìm kiếm và thu thập mẫu G-Virus. Phần thưởng: 1000 điểm thưởng + C-rank Side Plot Delta.`

### Case 4: Team Casualty Notice (Thông báo tử vong thành viên)
- **Context**: Real-time broadcast whenever a participant dies in the current campaign. Warns surviving members and often incurs team point deductions.
- **Example**: `[00:22:15] Cảnh báo tổn thất: Thành viên [Mark] đã tử vong tại Sector C-3. Tổng số thành viên còn lại: 4/6.`

### Case 5: Reward & Penalty Disbursement (Thông báo Thưởng / Phạt điểm)
- **Context**: Triggered upon completion/failure of objectives or rule infractions. Adjusts player reward points and inventories.
- **Example**: `[00:30:00] Tổng kết nhiệm vụ: Hoàn thành mục tiêu khám phá tầng hầm. Cộng 1500 điểm thưởng. Số dư hiện tại: 3500 điểm.`

### Case 6: Danger Level Spike & Emergency Alert (Cảnh báo Cấp độ Nguy hiểm & Khẩn cấp)
- **Context**: Triggered when environmental hazards escalate, boss monsters emerge, or countdown timers near expiration.
- **Example**: `[00:45:00] Cảnh báo khẩn cấp: Thực thể đột biến Licker xuất hiện số lượng lớn. Cấp độ nguy hiểm khu vực tăng lên Level S.`

---

## 3. JSON Payload Structure Example (`NarrativeTurnEnvelope`)

```json
{
  "version": "3.0.0",
  "packetType": "turn_response",
  "narrative": {
    "sceneDescription": "Hành lang u tối của Biệt thự Spencer phảng phất mùi máu và thuốc sát trùng.",
    "dialogue": [
      {
        "speaker": "Chủ Thần (God System)",
        "text": "[00:05:00] Nhiệm vụ chính đã được thiết lập. Hãy chú ý quy tắc sinh tồn.",
        "isGodSystem": true
      }
    ],
    "playerAction": "Quan sát bảng điều khiển điện tử trên tường.",
    "announcements": [
      "[00:05:00] Nhiệm vụ chính: Sống sót trong Biệt thự Spencer trong vòng 24 giờ."
    ],
    "timestamp": "Ngày 1 - 00:05",
    "location": "Biệt thự Spencer - Tầng 1"
  },
  "stateDeltas": {
    "staminaDelta": 0,
    "fatigueAccumulation": 1,
    "rewardPointsDelta": 0,
    "sidePlotDeltas": {
      "F": 0,
      "D": 0,
      "C": 0,
      "B": 0,
      "A": 0,
      "S": 0,
      "SS": 0,
      "SSS": 0
    },
    "statusConditionsAdded": [],
    "statusConditionsRemoved": [],
    "itemsAdded": [],
    "itemsRemoved": []
  },
  "codexEntities": {
    "recognizedEntities": []
  },
  "missions": [
    {
      "id": "mission-spencer-main",
      "title": "Nhiệm vụ chính: Sống sót trong Biệt thự Spencer",
      "description": "Sống sót và khám phá bí mật của Umbrella Corporation.",
      "goal": "Sống sót 24h & Thoát khỏi biệt thự",
      "isMain": true,
      "status": "active",
      "rewardPoints": 2000,
      "failurePenalty": "Xóa sổ (Death)",
      "deadline": "24:00:00"
    }
  ],
  "status": {
    "turnCount": 1,
    "currentDangerLevel": "B",
    "phase": "exploration"
  }
}
```

---

## 4. UI Rendering & Styling Specifications

Per **AGENTS.md (Section 2)** and the **UI Lock Directive**, all God System notification blocks must strictly adhere to the following design system:

- **Background**: `bg-black/85`
- **Border**: `border border-emerald-500/30 border-l-4 border-l-emerald-500`
- **Shadow**: `shadow-[0_0_15px_rgba(16,185,129,0.12)]`
- **Corner Badge**: `Chủ Thần / God System` (Monospace, uppercase, emerald, tracking-widest)
- **Indicator**: `▶` (Emerald-500, animated pulse)
- **Timestamp Prefix**: Matched for patterns like `[00:00:00]`, `[00:05:00]`, `Nhiệm vụ chính`, `Nhiệm vụ phụ`, or referencing horror movie scenarios (e.g., `Biệt thự Spencer`).
