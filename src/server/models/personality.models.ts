/**
 * Lightweight NPC Personality Engine V1 Models
 * 
 * Complies with SOLID + KISS principles.
 * Defines the 13 core behavioral traits, personality profiles,
 * emotional states, evaluation contexts, and structured results.
 */

export interface PersonalityTraits {
  kindness: number;      // 0 - 100 (Tendency to treat others with care, consideration, and goodwill)
  patience: number;      // 0 - 100 (Tolerance for delays, frustration, repetition, slow progress)
  pride: number;         // 0 - 100 (Sensitivity to disrespect, humiliation, insults, status, personal dignity)
  trustfulness: number;  // 0 - 100 (Readiness to accept claims, intentions, promises, explanations)
  suspicion: number;     // 0 - 100 (Tendency to question motives, notice inconsistencies, be cautious)
  empathy: number;       // 0 - 100 (Ability and tendency to recognize and respond to others' pain/needs)
  sociability: number;   // 0 - 100 (Comfort with conversation, groups, meeting strangers)
  romanticism: number;   // 0 - 100 (Tendency to interpret relationships and connection idealistically)
  jealousy: number;      // 0 - 100 (Sensitivity to perceived threats involving relationships/status)
  independence: number;  // 0 - 100 (Preference for autonomy, self-reliance, personal decisions)
  generosity: number;    // 0 - 100 (Willingness to share items, resources, time, assistance)
  honesty: number;       // 0 - 100 (Tendency toward truthful communication and transparency)
  forgiveness: number;   // 0 - 100 (Willingness to accept apologies, reduce resentment, reconcile)
}

export const PERSONALITY_TRAIT_KEYS: (keyof PersonalityTraits)[] = [
  'kindness',
  'patience',
  'pride',
  'trustfulness',
  'suspicion',
  'empathy',
  'sociability',
  'romanticism',
  'jealousy',
  'independence',
  'generosity',
  'honesty',
  'forgiveness',
];

export type OceanDimensionKey = 'O' | 'C' | 'E' | 'A' | 'N';

export interface OceanTraitDefinition {
  key: OceanDimensionKey;
  code: 'Openness' | 'Conscientiousness' | 'Extraversion' | 'Agreeableness' | 'Neuroticism';
  labelVi: string;
  shortDescVi: string;
  narrativeGuidance: string;
}

export const OCEAN_TRAIT_MAP: Record<OceanDimensionKey, OceanTraitDefinition> = {
  O: {
    key: 'O',
    code: 'Openness',
    labelVi: 'Cởi Mở & Hiếu Kỳ (Openness)',
    shortDescVi: 'Thích khám phá, tò mò về bối cảnh, dễ tiếp thu tri thức siêu nhiên.',
    narrativeGuidance: 'Chủ động khám phá bí ẩn, tìm hiểu cơ chế môi trường, linh hoạt thử nghiệm phương pháp mới.',
  },
  C: {
    key: 'C',
    code: 'Conscientiousness',
    labelVi: 'Tận Tụy & Kỷ Luật (Conscientiousness)',
    shortDescVi: 'Tuân thủ kế hoạch, nguyên tắc dã chiến, cẩn trọng trong từng bước di chuyển.',
    narrativeGuidance: 'Hành động có tính toán, tuân thủ kỷ luật đội hình, kiểm tra đạn dược/vật tư kỹ lưỡng.',
  },
  E: {
    key: 'E',
    code: 'Extraversion',
    labelVi: 'Hướng Ngoại & Quả Cảm (Extraversion)',
    shortDescVi: 'Xung phong dẫn đầu, bộc phát cảm xúc rõ nét, chủ động giao tiếp cổ vũ tinh thần.',
    narrativeGuidance: 'Tiên phong dấn thân, lên tiếng trấn an hoặc lãnh đạo, giao tiếp thẳng thắn bộc trực.',
  },
  A: {
    key: 'A',
    code: 'Agreeableness',
    labelVi: 'Thấu Hiểu & Dễ Gần (Agreeableness)',
    shortDescVi: 'Đặt tinh thần đồng đội lên trên, sẵn sàng nhường nhịn và hỗ trợ người khác.',
    narrativeGuidance: 'Chia sẻ nhu yếu phẩm, sẵn lòng lắng nghe, ưu tiên hòa giải xung đột và bọc lót đồng đội.',
  },
  N: {
    key: 'N',
    code: 'Neuroticism',
    labelVi: 'Nhạy Cảm & Bất An (Neuroticism)',
    shortDescVi: 'Dễ bị hoảng loạn, phản ứng dữ dội trước sát khí và hiểm họa bóng tối.',
    narrativeGuidance: 'Đề phòng cực độ, phản ứng giật mình trước biến cố, nghi ngờ dấu hiệu nguy hiểm xung quanh.',
  },
};

export interface PersonalityProfile {
  traits: PersonalityTraits;
  oceanTrait?: OceanDimensionKey;
  values?: string[];
  motivations?: string[];
  fears?: string[];
  weaknesses?: string[];
  behavioralTendencies?: string[];
  shiftHistory?: PersonalityShiftLog[];
  traumaMarks?: string[];
}

export type InterNpcActionType = 
  | 'gift_or_favor'        // Actor tặng quà, nhường đồ, biệt đãi Target
  | 'praise_or_favoritism' // Actor khen ngợi, thiên vị Target
  | 'rescue_or_comfort'    // Actor cứu nguy, an ủi, chăm sóc Target
  | 'conflict_or_harm'     // Actor công kích, đe dọa, làm hại Target
  | 'intimacy_or_flirt'    // Actor tán tỉnh, thân mật với Target
  | 'neglect_or_exclusion' // Actor cô lập, phớt lờ Target hoặc Observer
  | 'secret_exchange';     // Actor và Target thì thầm bí mật

export interface InterNpcObservationContext {
  observerId: string;
  observerName?: string;
  actorId: string;
  actorName?: string;
  targetId: string;
  targetName?: string;
  actionType: InterNpcActionType;
  actionDescription: string;
  actorRelationship?: RelationshipContext;  // Mối quan hệ của Observer với Actor
  targetRelationship?: RelationshipContext; // Mối quan hệ của Observer với Target
  emotionalState?: EmotionalState;
  knownFacts?: string[];
}

export interface InterNpcReactionResult {
  observerId: string;
  observerName?: string;
  behavioralTendencies: string[];
  preferredReaction: string;
  internalConflict?: string;
  emotionalChanges?: Partial<EmotionalState>;
  relationshipDeltas?: {
    actorDelta?: { trust?: number; affection?: number; respect?: number };
    targetDelta?: { trust?: number; affection?: number; respect?: number };
  };
  narrativeGuidance: string;
}

export type PersonalityShiftEventType =
  | 'betrayal'                 // Bị phản bội bởi đồng đội/người tin tưởng
  | 'near_death_experience'    // Suýt chết trong gang tấc
  | 'horror_sanity_break'      // Chứng kiến quái vật kinh hoàng / sụp đổ tinh thần (Sanity Loss)
  | 'loss_of_comrade'          // Mất đi người thân thiết/đồng đội kề vai
  | 'heroic_salvation'         // Được cứu mạng trong tuyệt vọng bởi người khác
  | 'moral_compromise'         // Phải làm việc tàn nhẫn để sinh tồn
  | 'prolonged_isolation';     // Bị giam cầm, cô độc kéo dài

export type ShiftSeverity = 'minor' | 'moderate' | 'major' | 'severe' | 'catastrophic';

export interface PersonalityShiftEvent {
  eventType: PersonalityShiftEventType;
  severity: ShiftSeverity;
  description: string;
  perpetratorId?: string;
  saviorId?: string;
  victimId?: string;
  sanityLost?: number; // Điểm Sanity/Lý trí sụt giảm nếu có
}

export interface PersonalityShiftLog {
  timestamp: string;
  eventType: PersonalityShiftEventType;
  severity: ShiftSeverity;
  description: string;
  traitDeltas: Partial<Record<keyof PersonalityTraits, number>>;
  reasoning: string;
}

export interface PersonalityShiftResult {
  previousTraits: PersonalityTraits;
  updatedTraits: PersonalityTraits;
  traitDeltas: Partial<Record<keyof PersonalityTraits, number>>;
  shiftSummary: string;
  psychologicalAftermath: string;
}

export interface EmotionalState {
  mood?: string;
  fear?: number;   // 0 - 100
  anger?: number;  // 0 - 100
  stress?: number; // 0 - 100
  trust?: number;  // 0 - 100
}

export interface RelationshipContext {
  targetId: string;
  trust?: number;      // 0 - 100
  affection?: number;  // 0 - 100
  respect?: number;    // 0 - 100
  fear?: number;       // 0 - 100
}

export interface PersonalityContext {
  situation: string;
  recentEvent?: string;
  actorId?: string;
  actorAction?: string;
  emotionalState?: EmotionalState;
  relationship?: RelationshipContext;
  knownFacts?: string[];
  availableActions?: string[];
  currentGoals?: string[];
}

export interface PersonalityResult {
  emotionalChanges?: Partial<EmotionalState>;
  behavioralTendencies: string[];
  possibleActions: string[];
  preferredAction?: string;
  internalConflict?: string;
  constraints: string[];
}

export interface PersonalityValidationResult {
  isValid: boolean;
  errors: string[];
}
