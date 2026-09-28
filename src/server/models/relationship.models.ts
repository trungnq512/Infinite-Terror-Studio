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
  actionCategory?: 'combat_action' | 'tactical_decision' | 'life_saving' | 'resource_sharing' | 'conversation' | 'flirting' | 'cowardice' | 'routine';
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
  // Verification flags for enhanced dynamics
  respectActionDemonstrated?: boolean; // Concrete competence/courage/tactical action demonstrated
  mutualAttractionSignals?: {
    playerInitiated?: boolean;
    npcReciprocated?: boolean;
    mutualChemistryScore?: number; // 0.0 - 1.0
    reciprocityNotes?: string;
  };
}

export interface RelationshipSnapshot {
  id?: string; // Canonical ID (alias for relationshipId)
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

export interface SemanticDimensionStage {
  level: number;
  range: [number, number];
  label: string;
  description: string;
  colorClass: string;
  barClass: string;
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

  public static readonly TRUST_STAGES: SemanticDimensionStage[] = [
    { level: 0, range: [0, 19], label: 'Đề Phòng Tuyệt Đối', description: 'Đề phòng cao độ, luôn quan sát cử chỉ và đề phòng phản trắc sinh tồn.', colorClass: 'text-red-500', barClass: 'bg-red-600' },
    { level: 1, range: [20, 39], label: 'Cảnh Giác Thận Trọng', description: 'Giữ khoảng cách an toàn, hợp tác vì thế cục bắt buộc nhưng chưa tin cậy.', colorClass: 'text-amber-400', barClass: 'bg-amber-500' },
    { level: 2, range: [40, 59], label: 'Hợp Tác Cơ Bản', description: 'Có thể trao đổi và phối hợp thông thường, chưa dám phó thác lưng.', colorClass: 'text-sky-400', barClass: 'bg-sky-500' },
    { level: 3, range: [60, 79], label: 'Đồng Đội Đáng Tin', description: 'Đã qua thử lửa hoạn nạn, an tâm giao phó vị trí bọc lót trong hiểm cảnh.', colorClass: 'text-teal-400', barClass: 'bg-teal-500' },
    { level: 4, range: [80, 99], label: 'Phó Thác Tính Mạng', description: 'Tin tưởng vững như bàn thạch, sẵn sàng mạo hiểm vì đồng đội.', colorClass: 'text-emerald-400', barClass: 'bg-emerald-500' },
    { level: 5, range: [100, 100], label: 'Sinh Tử Chi Giao', description: 'Niềm tin tuyệt đối không thể lay chuyển trước bất kỳ nghịch cảnh nào.', colorClass: 'text-emerald-300', barClass: 'bg-emerald-400' },
  ];

  public static getTrustStage(trust: number): SemanticDimensionStage {
    const val = Math.max(0, Math.min(100, trust));
    for (const stage of this.TRUST_STAGES) {
      if (val >= stage.range[0] && val <= stage.range[1]) return stage;
    }
    return this.TRUST_STAGES[2];
  }

  public static readonly RESPECT_STAGES: SemanticDimensionStage[] = [
    { level: 0, range: [0, 19], label: 'Khinh Thị / Xem Thường', description: 'Bất mãn hoặc khinh thường hành vi hoảng loạn, hèn nhát hoặc bất tài.', colorClass: 'text-red-400', barClass: 'bg-red-500' },
    { level: 1, range: [20, 39], label: 'Chưa Thấy Bản Lĩnh', description: 'Xem thường lời nói suông, đòi hỏi phải thấy hành động thực tế trên chiến trường.', colorClass: 'text-stone-400', barClass: 'bg-stone-500' },
    { level: 2, range: [40, 59], label: 'Bình Đẳng Thực Tế', description: 'Thừa nhận là thành viên bình thường, chờ đợi cơ hội thể hiện năng lực.', colorClass: 'text-amber-400', barClass: 'bg-amber-500' },
    { level: 3, range: [60, 79], label: 'Nể Phục Bản Lĩnh', description: 'Tâm phục kỹ năng chiến đấu, óc phán đoán hoặc tinh thần quả cảm trước quái vật.', colorClass: 'text-sky-300', barClass: 'bg-sky-400' },
    { level: 4, range: [80, 99], label: 'Kính Trọng Sâu Sắc', description: 'Xem như trụ cột tinh thần hoặc chỉ huy xuất chúng, sẵn lòng tuân phục mệnh lệnh.', colorClass: 'text-amber-300', barClass: 'bg-amber-400' },
    { level: 5, range: [100, 100], label: 'Tâm Phục Khẩu Phục', description: 'Ngưỡng mộ tột bậc trước bản lĩnh phi thường và cốt cách lãnh tụ.', colorClass: 'text-yellow-300', barClass: 'bg-yellow-400' },
  ];

  public static getRespectStage(respect: number): SemanticDimensionStage {
    const val = Math.max(0, Math.min(100, respect));
    for (const stage of this.RESPECT_STAGES) {
      if (val >= stage.range[0] && val <= stage.range[1]) return stage;
    }
    return this.RESPECT_STAGES[2];
  }

  public static readonly FAMILIARITY_STAGES: SemanticDimensionStage[] = [
    { level: 0, range: [0, 19], label: 'Xa Lạ Sơ Ngộ', description: 'Chưa biết thói quen, cách ăn nói và phản xạ của đối phương.', colorClass: 'text-stone-400', barClass: 'bg-stone-500' },
    { level: 1, range: [20, 39], label: 'Quen Mặt Biết Tên', description: 'Bắt đầu quen nhịp di chuyển, giọng điệu và cử chỉ sinh hoạt cơ bản.', colorClass: 'text-blue-300', barClass: 'bg-blue-400' },
    { level: 2, range: [40, 59], label: 'Thân Thuộc Tự Nhiên', description: 'Đã cùng trải qua nhiều lượt sinh tồn, nói chuyện thoải mái không còn e ngại.', colorClass: 'text-sky-400', barClass: 'bg-sky-500' },
    { level: 3, range: [60, 79], label: 'Ăn Ý Không Lời', description: 'Chỉ cần một ánh mắt hay cử chỉ là hiểu ý đồ tác chiến của nhau.', colorClass: 'text-teal-400', barClass: 'bg-teal-500' },
    { level: 4, range: [80, 99], label: 'Gắn Bó Sâu Dày', description: 'Đã kề vai sát cánh qua vô số gian truân, thói quen của người này thành phản xạ của người kia.', colorClass: 'text-indigo-300', barClass: 'bg-indigo-400' },
    { level: 5, range: [100, 100], label: 'Tri Kỷ Cố Nhân', description: 'Sự gắn kết bền chặt qua năm tháng sinh tử, không khoảng cách xa xôi nào xóa nhòa.', colorClass: 'text-purple-300', barClass: 'bg-purple-400' },
  ];

  public static getFamiliarityStage(familiarity: number): SemanticDimensionStage {
    const val = Math.max(0, Math.min(100, familiarity));
    for (const stage of this.FAMILIARITY_STAGES) {
      if (val >= stage.range[0] && val <= stage.range[1]) return stage;
    }
    return this.FAMILIARITY_STAGES[2];
  }

  public static readonly ATTRACTION_STAGES: SemanticDimensionStage[] = [
    { level: 0, range: [0, 19], label: 'Thuần Lý Trí / Không Cảm Xúc', description: 'Hoàn toàn không có lực hút cá nhân hay tình cảm lãng mạn, chỉ nhìn nhận thuần thực tế.', colorClass: 'text-stone-400', barClass: 'bg-stone-500' },
    { level: 1, range: [20, 39], label: 'Ánh Mắt Mơ Hồ', description: 'Ấn tượng mơ hồ về ngoại hình hoặc khí chất nhưng chưa có ngọn lửa cảm xúc.', colorClass: 'text-rose-300', barClass: 'bg-rose-400' },
    { level: 2, range: [40, 59], label: 'Dao Động Ngầm / Có Lực Hút', description: 'Bắt đầu có sự rung động nhẹ khi ở gần, tò mò và để ý đến đối phương.', colorClass: 'text-pink-400', barClass: 'bg-pink-500' },
    { level: 3, range: [60, 79], label: 'Rung Động Song Phương', description: 'Cả hai phía cùng cảm nhận được sức hút mãnh liệt, ánh mắt và nhịp tim tương ứng.', colorClass: 'text-rose-400', barClass: 'bg-rose-500' },
    { level: 4, range: [80, 99], label: 'Khắc Cốt Tương Tư', description: 'Tình cảm sâu nặng xuất phát từ cả hai phía, luôn lo lắng và hướng về nhau.', colorClass: 'text-fuchsia-400', barClass: 'bg-fuchsia-500' },
    { level: 5, range: [100, 100], label: 'Nhất Dạ Khắc Cốt', description: 'Liên kết lãng mạn tuyệt đối, tâm hồn hòa quyện không thể tách rời.', colorClass: 'text-pink-300', barClass: 'bg-pink-400' },
  ];

  public static getAttractionStage(attraction: number): SemanticDimensionStage {
    const val = Math.max(0, Math.min(100, attraction));
    for (const stage of this.ATTRACTION_STAGES) {
      if (val >= stage.range[0] && val <= stage.range[1]) return stage;
    }
    return this.ATTRACTION_STAGES[2];
  }

  public static readonly RESENTMENT_STAGES: SemanticDimensionStage[] = [
    { level: 0, range: [0, 9], label: 'Không Có Oán Hận', description: 'Lòng dạ thanh thản, không có khúc mắc hay ác cảm ngầm.', colorClass: 'text-emerald-400', barClass: 'bg-emerald-500' },
    { level: 1, range: [10, 29], label: 'Bất Mãn Nhẹ', description: 'Có chút phật ý hoặc không hài lòng với lời nói/hành xử nhưng chưa để bụng.', colorClass: 'text-amber-400', barClass: 'bg-amber-500' },
    { level: 2, range: [30, 59], label: 'Bất Bình Dè Chừng', description: 'Cảm thấy bị đối xử bất công hoặc tổn thương, tích tụ sự lạnh nhạt.', colorClass: 'text-orange-400', barClass: 'bg-orange-500' },
    { level: 3, range: [60, 79], label: 'Oán Giận Sâu Sắc', description: 'Oán trách gay gắt vì bị bỏ rơi hoặc phản bội, sẵn sàng cự tuyệt hợp tác.', colorClass: 'text-rose-500', barClass: 'bg-rose-600' },
    { level: 4, range: [80, 100], label: 'Thù Hận Căm Phẫn', description: 'Thù hận cực độ, xem như kẻ thù không đội trời chung, có thể trả thù khi có cơ hội.', colorClass: 'text-red-600', barClass: 'bg-red-700' },
  ];

  public static getResentmentStage(resentment: number): SemanticDimensionStage {
    const val = Math.max(0, Math.min(100, resentment));
    for (const stage of this.RESENTMENT_STAGES) {
      if (val >= stage.range[0] && val <= stage.range[1]) return stage;
    }
    return this.RESENTMENT_STAGES[0];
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
