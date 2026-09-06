export interface RelationshipState {
  affection: number;   // 0.0 - 100.0 (Continuous affection value)
  trust: number;       // 0.0 - 100.0 (Continuous trust/loyalty value)
  respect: number;     // 0.0 - 100.0 (Admiration and professional esteem)
  attraction: number;  // 0.0 - 100.0 (Emotional/personal magnetism or romantic appeal)
  familiarity: number; // 0.0 - 100.0 (Comfort, shared history, ease of interaction)
  resentment: number;  // 0.0 - 100.0 (Accumulated grudge, bitterness, or feeling wronged)
}

export interface CharacterPersonality {
  kindness: number;      // 0 - 100 (Lòng tốt / nhân hậu)
  patience: number;      // 0 - 100 (Kiên nhẫn / chịu đựng)
  pride: number;         // 0 - 100 (Lòng tự trọng / kiêu hãnh)
  trustfulness: number;  // 0 - 100 (Độ dễ tin người / cả tin)
  suspicion: number;     // 0 - 100 (Đa nghi / cảnh giác)
  empathy: number;       // 0 - 100 (Đồng cảm / thấu hiểu)
  sociability: number;   // 0 - 100 (Hòa đồng / cởi mở)
  romanticism: number;   // 0 - 100 (Lãng mạn / cảm tính)
  jealousy: number;      // 0 - 100 (Ghen tuông / đố kỵ)
  independence: number;  // 0 - 100 (Độc lập / tự chủ)
  generosity: number;    // 0 - 100 (Hào phóng / độ lượng)
  honesty: number;       // 0 - 100 (Chân thành / thẳng thắn)
  forgiveness: number;   // 0 - 100 (Tha thứ / bao dung)
}

export interface RelationshipEvent {
  timestamp: number;     // Event sequence number or epoch timestamp
  actorId: string;       // e.g. "player" or NPC ID
  targetId: string;      // NPC ID
  action: string;        // Specific player/actor action
  context: string;       // Context in which action took place
  perceivedIntent?: string; // How the character interpreted the motive
  affectionDelta: number;
  trustDelta: number;
  respectDelta: number;
  attractionDelta: number;
  familiarityDelta: number;
  resentmentDelta: number;
  significance: number;      // 0.0 - 1.0 (How big of a deal this event was)
  memoryImportance: number;  // 0.0 - 1.0 (Threshold >= 0.7 enters long-term memory)
  reasoningSummary?: string; // Natural human interpretation
}

export interface ActionRelationshipInterpretation {
  npcId: string;
  action?: string;
  perceivedIntent?: string;
  emotionalImpact: {
    positive: number; // 0.0 - 1.0
    negative: number; // 0.0 - 1.0
  };
  personalityCompatibility?: number; // 0.0 - 1.0
  significance: number; // 0.0 - 1.0
  memoryImportance: number; // 0.0 - 1.0
  reasoningSummary?: string;
  suggestedDeltas?: Partial<RelationshipState>;
}

export interface RelationshipSnapshot {
  relationshipId: string;
  actorId: string;
  targetId: string;
  state: RelationshipState;
  baselineAffection: number;
  lastInteractionSeq: number;
  importantMemories: string[];
  recentEvents: RelationshipEvent[];
}

export interface SemanticAffectionStage {
  level: number;      // 0 to 10
  range: [number, number]; // e.g. [0, 9], [10, 19]
  meaning: string;    // English key
  label: string;      // Vietnamese display label
  description: string;// Contextual psychological description
  colorClass: string; // Tailwind text color
  barClass: string;   // Tailwind bar background
}

export class RelationshipUtil {
  public static readonly STAGES: SemanticAffectionStage[] = [
    {
      level: 0,
      range: [0, 9],
      meaning: 'Hostile / Reject',
      label: 'Ách Cảm / Địch Ý (Cấp 0)',
      description: 'Cực kỳ bài xích, chủ động lảng tránh hoặc phòng bị nghiêm ngặt.',
      colorClass: 'text-red-500',
      barClass: 'bg-red-600',
    },
    {
      level: 1,
      range: [10, 19],
      meaning: 'Strong Dislike',
      label: 'Ghét Bỏ / Lạnh Nhạt (Cấp 1)',
      description: 'Có định kiến tiêu cực, không muốn tương tác trừ khi bị ép buộc.',
      colorClass: 'text-rose-400',
      barClass: 'bg-rose-500',
    },
    {
      level: 2,
      range: [20, 29],
      meaning: 'Distrust',
      label: 'Nghi Ngờ / Đề Phòng (Cấp 2)',
      description: 'Dè chừng từng lời nói và hành vi, luôn giữ khoảng cách an toàn.',
      colorClass: 'text-amber-500',
      barClass: 'bg-amber-500',
    },
    {
      level: 3,
      range: [30, 39],
      meaning: 'Neutral',
      label: 'Bình Thường / Lãnh Đạm (Cấp 3)',
      description: 'Chưa có ấn tượng đặc biệt, xem như người qua đường hoặc cộng sự tạm thời.',
      colorClass: 'text-stone-400',
      barClass: 'bg-stone-500',
    },
    {
      level: 4,
      range: [40, 49],
      meaning: 'Acquaintance',
      label: 'Quen Biết Sơ Giao (Cấp 4)',
      description: 'Đủ thoải mái để trao đổi thông thường, có thiện chí hợp tác cơ bản.',
      colorClass: 'text-blue-300',
      barClass: 'bg-blue-400',
    },
    {
      level: 5,
      range: [50, 59],
      meaning: 'Friendly',
      label: 'Thân Thiện / Hòa Hợp (Cấp 5)',
      description: 'Xem đối phương là bạn bè hoặc đồng đội đáng tin trong sinh tồn.',
      colorClass: 'text-sky-400',
      barClass: 'bg-sky-500',
    },
    {
      level: 6,
      range: [60, 69],
      meaning: 'Close',
      label: 'Thân Thiết / Tin Cậy (Cấp 6)',
      description: 'Bắt đầu chủ động tìm kiếm tương tác, sẵn sàng chia sẻ tâm tư và phối hợp.',
      colorClass: 'text-teal-400',
      barClass: 'bg-teal-500',
    },
    {
      level: 7,
      range: [70, 79],
      meaning: 'Attached',
      label: 'Gắn Bó / Dựa Dẫm (Cấp 7)',
      description: 'Có liên kết cảm xúc sâu đậm, lo lắng cho an nguy của đối phương.',
      colorClass: 'text-emerald-400',
      barClass: 'bg-emerald-500',
    },
    {
      level: 8,
      range: [80, 89],
      meaning: 'Deep Bond',
      label: 'Tri Kỷ / Khăng Khít (Cấp 8)',
      description: 'Rất coi trọng sự hiện diện của đối phương, đặt mối quan hệ lên ưu tiên cao.',
      colorClass: 'text-indigo-300',
      barClass: 'bg-indigo-500',
    },
    {
      level: 9,
      range: [90, 99],
      meaning: 'Devoted',
      label: 'Tận Tụy / Sinh Tử Chi Giao (Cấp 9)',
      description: 'Sẵn sàng hy sinh hoặc đồng hành qua mọi nghịch cảnh sinh tử.',
      colorClass: 'text-purple-300',
      barClass: 'bg-purple-500',
    },
    {
      level: 10,
      range: [100, 100],
      meaning: 'Exceptional Bond',
      label: 'Liên Kết Tuyệt Đối (Cấp 10)',
      description: 'Mối liên kết tâm hồn ngoại lệ, bất khả lay chuyển trước mọi biến cố.',
      colorClass: 'text-fuchsia-300',
      barClass: 'bg-fuchsia-500',
    },
  ];

  /**
   * Resolves the 10-stage semantic affection representation for any continuous value.
   */
  public static getAffectionStage(affection: number): SemanticAffectionStage {
    const val = Math.max(0, Math.min(100, affection));
    const rounded = Math.floor(val);

    if (rounded >= 100) return this.STAGES[10];
    const index = Math.floor(rounded / 10);
    return this.STAGES[index] || this.STAGES[5];
  }

  /**
   * Creates a default balanced personality baseline for characters.
   * Specific personality traits are dynamically generated by the AI model during generation.
   */
  public static createDefaultPersonality(archetype?: string, npcType?: string): CharacterPersonality {
    return {
      kindness: 50,
      patience: 50,
      pride: 50,
      trustfulness: 50,
      suspicion: 50,
      empathy: 50,
      sociability: 50,
      romanticism: 40,
      jealousy: 30,
      independence: 50,
      generosity: 50,
      honesty: 60,
      forgiveness: 50,
    };
  }

  /**
   * Initializes a balanced default RelationshipState.
   */
  public static createDefaultRelationshipState(trust = 50, affection = 50): RelationshipState {
    return {
      affection: Math.max(0, Math.min(100, Number(affection) || 50)),
      trust: Math.max(0, Math.min(100, Number(trust) || 50)),
      respect: 50.0,
      attraction: 20.0,
      familiarity: 20.0,
      resentment: 0.0,
    };
  }

  /**
   * Clamps and rounds a continuous value to 2 decimal places.
   */
  public static clamp(val: number, min = 0, max = 100): number {
    const num = isNaN(Number(val)) ? min : Number(val);
    const clamped = Math.max(min, Math.min(max, num));
    return Math.round(clamped * 100) / 100;
  }
}
