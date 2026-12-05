# Unified JSON Structure Specification (v3.0.0)

## 1. Architecture Overview & Symmetry Contract

In Infinite Terror Studio v3.0.0, the communication protocol between the client application and the AI reasoning engine is unified under a single parent entity: **`NarrativeTurnEnvelope`**.

### Symmetrical Request/Response Architecture
Both the **AI Request** (sent by the client or game coordinator) and the **AI Response** (produced by the AI model) share the **exact same JSON structure**. 

```
+-------------------------------------------------------------------------+
|                        NarrativeTurnEnvelope                            |
+-------------------------------------------------------------------------+
| • version: "3.0.0"                                                      |
| • packetType: "turn_request" (client -> AI) | "turn_response" (AI -> client)
| • narrative: { sceneDescription, dialogue, playerAction, announcements } |
| • stateDeltas: { staminaDelta, fatigueAccumulation, itemsAdded, ... }   |
| • codexEntities: { recognizedEntities: [...] }                          |
| • tacticalMap: { playerPosition, sectors, entities }                    |
| • skills: [ { id, name, level, proficiency, unlocked } ]                |
| • missions: [ { id, title, type, status, rewardPoints, sidePlotDetails } ]
| • status: { turnCount, currentDangerLevel, phase }                      |
+-------------------------------------------------------------------------+
```

### Why Unified Symmetry?
1. **Lossless State Transitions**: The AI receives the exact current game snapshot and outputs the corresponding deltas within the same data contract.
2. **Deterministic Validation**: The client service `AIResponseAdapter` uses one consolidated validation engine for outgoing payloads, incoming payloads, and test fixtures.
3. **Resilience Against Malformed AI Output**: If the LLM generates markdown fences, trailing commas, or omitted sub-objects, `AIResponseAdapter` automatically repairs, sanitizes, and fills default values.

---

## 2. TypeScript Schema Specification

```typescript
export const CURRENT_ENVELOPE_VERSION = '3.0.0';

export type SidePlotRank = 'F' | 'D' | 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS';

export const DEFAULT_SIDE_PLOT_DELTAS: Record<SidePlotRank, number> = {
  F: 0,
  D: 0,
  C: 0,
  B: 0,
  A: 0,
  S: 0,
  SS: 0,
  SSS: 0,
};

export interface ItemDurability {
  current: number;
  max: number;
}

export interface RecognizedEntityModel {
  id: string;
  name: string;
  type: 'character' | 'item' | 'location' | 'concept' | 'status' | string;
  description: string;
  relationships?: Array<{
    targetId: string;
    relationType: string;
    description: string;
  }>;
}

export interface TacticalSectorModel {
  id: string;
  name: string;
  code: string;
  type: string;
  description: string;
  isCurrentLocation: boolean;
}

export interface TacticalEntityModel {
  id: string;
  name: string;
  x: number;
  y: number;
  type: string;
  isHostile: boolean;
}

export interface SkillItemModel {
  id: string;
  name: string;
  level: number;
  proficiency: number;
  unlocked: boolean;
  description: string;
}

export interface MissionItemModel {
  id: string;
  title: string;
  description: string;
  goal?: string;
  isMain?: boolean;
  type?: 'main' | 'side' | string;
  status: 'active' | 'completed' | 'failed' | string;
  reward?: string;
  rewardPoints: number;
  sidePlotDetails?: Record<SidePlotRank, number>;
  failurePenalty?: string;
  deadline?: string;
  progressPercentage?: number;
}

export interface NarrativeTurnEnvelope {
  version?: string;
  packetType?: 'turn_request' | 'turn_response' | string;
  narrative: {
    sceneDescription: string;
    dialogue?: string;
    playerAction?: string;
    godSystemAnnouncements: string[];
    choices?: string[];
    timestamp: string;
    location: string;
    stopPoint?: string;
  };
  stateDeltas: {
    staminaDelta: number;
    fatigueAccumulation: number;
    fatigueDelta?: number; // Backward-compatible alias
    rewardPointsDelta: number;
    sidePlotDeltas: Record<SidePlotRank, number>;
    statusConditionsAdded: Array<{
      id?: string;
      name: string;
      label?: string;
      description?: string;
      severity?: string;
    }>;
    statusConditionsRemoved: string[];
    itemsAdded: Array<{
      id?: string;
      name: string;
      description?: string;
      kind?: string;
      quantity?: number;
      durability?: ItemDurability | number;
    }>;
    itemsRemoved: string[];
  };
  codexEntities: {
    recognizedEntities: RecognizedEntityModel[];
  };
  tacticalMap?: {
    gridWidth: number;
    gridHeight: number;
    playerPosition: { x: number; y: number };
    sectors?: TacticalSectorModel[];
    entities: TacticalEntityModel[];
  };
  skills?: SkillItemModel[];
  missions?: MissionItemModel[];
  status: {
    turnCount: number;
    currentDangerLevel: string;
    phase: string;
  };
}

export interface EnvelopeValidationResult {
  isValid: boolean;
  envelope: NarrativeTurnEnvelope;
  errors: string[];
  warnings: string[];
  repaired: boolean;
}
```

---

## 3. Field-by-Field Reference

| Field Path | Type | Required | Description |
| :--- | :--- | :---: | :--- |
| `version` | `string` | Yes | Specification version (currently `"3.0.0"`). |
| `packetType` | `'turn_request' \| 'turn_response'` | Yes | Designates packet directionality. |
| `narrative.sceneDescription` | `string` | Yes | Rich atmospheric prose describing current sensory perceptions, actions, and consequences. |
| `narrative.dialogue` | `string` | Optional | Direct speech, radio broadcasts, or team conversations. |
| `narrative.playerAction` | `string` | Yes | The user's action in request; acknowledged action in response. |
| `narrative.godSystemAnnouncements` | `string[]` | Yes | Array of monospace announcements from the Lord God (missions, timers, rewards). |
| `narrative.choices` | `string[]` | Optional | Suggested tactical options or branch points. |
| `narrative.timestamp` | `string` | Yes | In-universe timeline marker (e.g. `"Ngày 1 - 00:05"`). |
| `narrative.location` | `string` | Yes | In-universe location identifier (e.g. `"The Hive - Ga tàu điện ngầm"`). |
| `narrative.stopPoint` | `string` | Optional | Prompt guiding the player's next move. |
| `stateDeltas.staminaDelta` | `number` | Yes | Net change in active stamina pool (recovery > 0, consumption < 0). |
| `stateDeltas.fatigueAccumulation` | `number` | Yes | Fatigue load accrued from strenuous exertion, which suppresses stamina recovery. |
| `stateDeltas.rewardPointsDelta` | `number` | Yes | Net reward points earned (positive) or spent (negative). |
| `stateDeltas.sidePlotDeltas` | `Record<SidePlotRank, number>` | Yes | Concrete record of 8 ranks (`F, D, C, B, A, S, SS, SSS`) defaulting to 0. |
| `stateDeltas.statusConditionsAdded` | `Array<Status>` | Yes | New physical or mental afflictions/buffs applied this turn. |
| `stateDeltas.statusConditionsRemoved`| `string[]` | Yes | Names or IDs of cured or expired status effects. |
| `stateDeltas.itemsAdded` | `Array<Item>` | Yes | Items obtained or crafted during turn, supporting `durability` (`{ current, max }`). |
| `stateDeltas.itemsRemoved` | `string[]` | Yes | Items consumed, destroyed, or lost during the turn. |
| `codexEntities.recognizedEntities` | `Array<Entity>` | Yes | Extracted NPCs, lore artifacts, locations, or enemy species. |
| `tacticalMap` | `Object` | Optional | Grid coordinates and positions of player, squad, and enemies. |
| `skills` | `Array<Skill>` | Optional | Character skill roster with levels and proficiency. |
| `missions` | `Array<Mission>` | Optional | Active and updated missions with reward points and detailed side-plot ranks (`sidePlotDetails`). |
| `missions` | `Array<Mission>` | Optional | Active, completed, or failed mission objectives. |
| `status.turnCount` | `number` | Yes | Monotonically increasing turn sequence index (`eventSeq`). |
| `status.currentDangerLevel` | `string` | Yes | Threat rating (`"Tiêu chuẩn"`, `"Cực hạn"`, `"Tử địa"`). |
| `status.phase` | `string` | Yes | Game state (`"active"`, `"god_space"`, `"dead"`). |

---

## 4. Concrete Example 1: AI Turn Request (`packetType: "turn_request"`)

When the user enters an action (e.g., *"Rút dao găm M9, áp sát kiểm tra góc khuất toa tàu"*), the client constructs and delivers this request packet:

```json
{
  "version": "3.0.0",
  "packetType": "turn_request",
  "narrative": {
    "sceneDescription": "Đoàn tàu ngầm giảm tốc rồi dừng hẳn trước cánh cổng phong tỏa B2 của The Hive. Khói xám mỏng bốc lên từ hệ thống phanh thủy lực.",
    "dialogue": "Trương Kiệt rít một hơi thuốc lá, mắt nheo lại: 'Tất cả chuẩn bị, từ giờ trở đi không được rời xa tao quá mười bước.'",
    "playerAction": "Rút dao găm M9, áp sát kiểm tra góc khuất toa tàu.",
    "godSystemAnnouncements": [
      "[00:00:00] Khởi động kịch bản Resident Evil 1.",
      "[00:04:45] Nhiệm vụ chính: Sống sót trong The Hive và trở về Không Gian Chủ Thần."
    ],
    "choices": [
      "Kiểm tra cửa toa tàu trước",
      "Tiếp cận Trương Kiệt để hỏi thêm thông tin",
      "Giữ vị trí hỗ trợ tân binh"
    ],
    "timestamp": "Ngày 1 - 00:05",
    "location": "The Hive - Ga tàu điện ngầm ngầm B2",
    "stopPoint": "Bạn sẽ tiếp cận góc khuất như thế nào?"
  },
  "stateDeltas": {
    "staminaDelta": 0,
    "fatigueAccumulation": 0,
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
    "recognizedEntities": [
      {
        "id": "npc_truong_kiet",
        "name": "Trương Kiệt",
        "type": "character",
        "description": "Cựu binh luân hồi dẫn đường, mang súng Desert Eagle.",
        "relationships": [
          {
            "targetId": "player",
            "relationType": "guide",
            "description": "Đánh giá khả năng sinh tồn của tân binh"
          }
        ]
      },
      {
        "id": "loc_the_hive",
        "name": "The Hive",
        "type": "location",
        "description": "Căn cứ nghiên cứu ngầm của tập đoàn Umbrella dưới thành phố Raccoon."
      }
    ]
  },
  "tacticalMap": {
    "gridWidth": 880,
    "gridHeight": 540,
    "playerPosition": { "x": 440, "y": 270 },
    "sectors": [
      {
        "id": "sector_train_b2",
        "name": "Khoang tàu ngầm",
        "code": "SEC-T01",
        "type": "train_compartment",
        "description": "Toa tàu nối liền biệt thự Spencer và phòng điều hành The Hive.",
        "isCurrentLocation": true
      }
    ],
    "entities": [
      {
        "id": "ent_truong_kiet",
        "name": "Trương Kiệt",
        "x": 455,
        "y": 265,
        "type": "friendly_squad",
        "isHostile": false
      }
    ]
  },
  "skills": [
    {
      "id": "skill_basic_melee",
      "name": "Cận chiến cơ bản",
      "level": 1,
      "proficiency": 10,
      "unlocked": true,
      "description": "Thao tác sử dụng vũ khí lạnh tiêu chuẩn của người thường."
    }
  ],
  "missions": [
    {
      "id": "mission_main_hive_survival",
      "title": "Nhiệm vụ chính: Sống sót tại The Hive",
      "description": "Sinh tồn và vượt qua mọi hiểm họa trong căn cứ The Hive.",
      "goal": "Sống sót và rời khỏi The Hive cùng đội lính đánh thuê trước khi cửa ngục đóng.",
      "isMain": true,
      "type": "main",
      "status": "active",
      "reward": "1.000 điểm thưởng; 1 Chi tiết phụ tuyến cấp D",
      "rewardPoints": 1000,
      "sidePlotDetails": {
        "F": 0,
        "D": 1,
        "C": 0,
        "B": 0,
        "A": 0,
        "S": 0,
        "SS": 0,
        "SSS": 0
      },
      "failurePenalty": "Trừ 1.000 điểm thưởng (Xóa sổ nếu âm điểm)",
      "deadline": "03:00:00",
      "progressPercentage": 10
    }
  ],
  "status": {
    "turnCount": 1,
    "currentDangerLevel": "Tiêu chuẩn",
    "phase": "active"
  }
}
```

---

## 5. Concrete Example 2: AI Turn Response (`packetType: "turn_response"`)

The AI engine executes the turn, simulates physical consequences, and returns the unified envelope:

```json
{
  "version": "3.0.0",
  "packetType": "turn_response",
  "narrative": {
    "sceneDescription": "Lưỡi dao găm M9 ánh lên vệt kim loại lạnh lẽo khi bạn bước chậm rãi về phía góc tối của toa tàu. Đằng sau đống thùng gỗ mục nát, một vệt chất lỏng dính nhớt màu nâu sẫm nhỏ giọt xuống sàn sắt. Không có tiếng thở, nhưng mùi máu tanh nồng lập tức xộc thẳng vào khứu giác. Bạn kịp phát hiện một hộp đạn quân dụng 9mm còn nguyên kẹp chì nằm kẹt dưới thanh ray.",
    "dialogue": "Alice khẽ giật mình nhìn về phía bạn: 'Có gì ở đó không?'\nTrương Kiệt không ngoảnh đầu lại: 'Tốt lắm, động tác rất dứt khoát. Nhặt lấy đạn rồi rút về ngay.'",
    "playerAction": "Rút dao găm M9, áp sát kiểm tra góc khuất toa tàu.",
    "godSystemAnnouncements": [
      "[Thông báo Chủ Thần: Thu thập thành công Hộp đạn 9mm tiêu chuẩn.]"
    ],
    "choices": [
      "Nhặt hộp đạn 9mm và rút lui về phía Trương Kiệt",
      "Dùng mũi dao kiểm tra vết dịch nhầy khả nghi",
      "Báo hiệu cho đội lính đánh thuê Umbrella cảnh giác"
    ],
    "timestamp": "Ngày 1 - 00:07",
    "location": "The Hive - Ga tàu điện ngầm B2",
    "stopPoint": "Bạn sẽ cầm lấy hộp đạn hay kiểm tra vết dịch nhầy kỳ lạ?"
  },
  "stateDeltas": {
    "staminaDelta": -3,
    "fatigueAccumulation": 3,
    "rewardPointsDelta": 50,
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
    "statusConditionsAdded": [
      {
        "id": "status_tactical_vigilance",
        "name": "Cảnh giác chiến thuật",
        "label": "Cảnh giác",
        "description": "Tinh thần tập trung cao độ, giảm nguy cơ bị phục kích.",
        "severity": "minor"
      }
    ],
    "statusConditionsRemoved": [],
    "itemsAdded": [
      {
        "id": "item_ammo_9mm_box",
        "name": "Hộp đạn 9mm Parabellum",
        "description": "Hộp 15 viên đạn quân dụng chuẩn của lính Umbrella.",
        "kind": "item",
        "quantity": 1,
        "durability": {
          "current": 100,
          "max": 100
        }
      }
    ],
    "itemsRemoved": []
  },
  "codexEntities": {
    "recognizedEntities": [
      {
        "id": "item_ammo_9mm_box",
        "name": "Hộp đạn 9mm Parabellum",
        "type": "item",
        "description": "Đạn súng ngắn và súng tiểu liên MP5.",
        "relationships": [
          {
            "targetId": "player",
            "relationType": "carried_by",
            "description": "Nằm trong túi đồ dã chiến"
          }
        ]
      },
      {
        "id": "concept_t_virus_ooze",
        "name": "Dịch nhầy sinh học lạ",
        "type": "concept",
        "description": "Vết dịch nâu sẫm chứa mầm mống đột biến sinh học của T-Virus."
      }
    ]
  },
  "tacticalMap": {
    "gridWidth": 880,
    "gridHeight": 540,
    "playerPosition": { "x": 420, "y": 280 },
    "sectors": [
      {
        "id": "sector_train_b2",
        "name": "Khoang tàu ngầm",
        "code": "SEC-T01",
        "type": "train_compartment",
        "description": "Toa tàu nối liền biệt thự Spencer và phòng điều hành The Hive.",
        "isCurrentLocation": true
      }
    ],
    "entities": [
      {
        "id": "ent_truong_kiet",
        "name": "Trương Kiệt",
        "x": 455,
        "y": 265,
        "type": "friendly_squad",
        "isHostile": false
      },
      {
        "id": "ent_ammo_box",
        "name": "Hộp đạn 9mm",
        "x": 418,
        "y": 282,
        "type": "loot",
        "isHostile": false
      }
    ]
  },
  "skills": [
    {
      "id": "skill_basic_melee",
      "name": "Cận chiến cơ bản",
      "level": 1,
      "proficiency": 15,
      "unlocked": true,
      "description": "Thao tác sử dụng vũ khí lạnh tiêu chuẩn của người thường."
    }
  ],
  "missions": [
    {
      "id": "mission_main_hive_survival",
      "title": "Nhiệm vụ chính: Sống sót tại The Hive",
      "description": "Sinh tồn và vượt qua mọi hiểm họa trong căn cứ The Hive.",
      "goal": "Sống sót và rời khỏi The Hive cùng đội lính đánh thuê trước khi cửa ngục đóng.",
      "isMain": true,
      "type": "main",
      "status": "active",
      "reward": "1.000 điểm thưởng; 1 Chi tiết phụ tuyến cấp D",
      "rewardPoints": 1000,
      "sidePlotDetails": {
        "F": 0,
        "D": 1,
        "C": 0,
        "B": 0,
        "A": 0,
        "S": 0,
        "SS": 0,
        "SSS": 0
      },
      "failurePenalty": "Trừ 1.000 điểm thưởng (Xóa sổ nếu âm điểm)",
      "deadline": "02:58:00",
      "progressPercentage": 15
    }
  ],
  "status": {
    "turnCount": 2,
    "currentDangerLevel": "Tiêu chuẩn",
    "phase": "active"
  }
}
```

---

## 6. Error Handling & Malformed Packet Contract

The `AIResponseAdapter` service enforces fault-tolerant parsing with self-repair mechanics:

1. **Markdown Wrapping Protection**: Automatically strips leading ````json ```` and trailing ```` ```` fences.
2. **Trailing Comma Cleanup**: Normalizes invalid trailing commas (e.g., `[ "item1", ]` -> `[ "item1" ]`).
3. **Truncated Token Balancing**: If the stream cuts off before closing braces, `tryParseJsonString` balances open curly brackets to salvage partial turns.
4. **Fallback Envelope Generator**: If parsing fails completely, `AIResponseAdapter.createFallbackEnvelope(rawText)` creates a compliant safe-mode envelope with zero deltas, preventing game crashes.
5. **Strict vs Lenient Mode**:
   - `adapt(rawPayload)`: Lenient mode, returns an `EnvelopeValidationResult` with repair flags and warning arrays.
   - `parseAndValidate(rawPayload, true)`: Strict mode, throws `MalformedPacketError` if fundamental narrative fields are corrupted.

---

## 7. Developer Integration Checklist

- **Angular Client**: Inject `AIResponseAdapter` or call `AIResponseAdapter.adapt(...)` / `toAIRequest(...)`.
- **Server SSR**: Import `AIResponseAdapter` or `NarrativeTurnAdapterService` to sanitize raw LLM tokens before writing to client responses.
- **Test Suites**: Use `sampleValidResponseJson` fixtures matching `NarrativeTurnEnvelope` across all unit and e2e tests.
