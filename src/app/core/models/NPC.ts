import { PersonalityProfile } from './personality.models.js';

export type NpcCategory = 'SamsaraTeamNPC' | 'ScenarioNPC';
export type NpcType = NpcCategory | 'squad_teammate' | 'native_npc';

export function isSamsaraTeamNPC(typeOrNpc?: string | { npcType?: string; category?: string } | null): boolean {
  if (!typeOrNpc) return false;
  const val = typeof typeOrNpc === 'string' ? typeOrNpc : (typeOrNpc.category || typeOrNpc.npcType || '');
  return val === 'SamsaraTeamNPC' || val === 'squad_teammate';
}

export function isScenarioNPC(typeOrNpc?: string | { npcType?: string; category?: string } | null): boolean {
  if (!typeOrNpc) return false;
  const val = typeof typeOrNpc === 'string' ? typeOrNpc : (typeOrNpc.category || typeOrNpc.npcType || '');
  return val === 'ScenarioNPC' || val === 'native_npc';
}

export function normalizeNpcCategory(typeOrNpc?: string | { npcType?: string; category?: string } | null): NpcCategory {
  return isSamsaraTeamNPC(typeOrNpc) ? 'SamsaraTeamNPC' : 'ScenarioNPC';
}

export type NpcStatus = 'active' | 'injured' | 'separated' | 'deceased' | 'inactive' | 'archived';

export function isNpcDeceased(status?: string | null): boolean {
  if (!status) return false;
  const s = String(status).toLowerCase().trim();
  return ['deceased', 'dead', 'tử vong', 'hy sinh', 'hi sinh', 'chết', 'killed', 'đã chết'].includes(s);
}

export function isNpcArchived(statusOrNpc?: string | { status?: string } | null): boolean {
  if (!statusOrNpc) return false;
  const s = typeof statusOrNpc === 'string'
    ? statusOrNpc.toLowerCase().trim()
    : String(statusOrNpc.status || '').toLowerCase().trim();
  return ['archived', 'inactive', 'đã lưu trữ', 'lưu trữ', 'archive', 'quá khứ', 'bỏ lại', 'không hoạt động'].includes(s);
}

export function normalizeNpcStatus(rawStatus?: string | null): NpcStatus {
  if (!rawStatus) return 'active';
  const s = String(rawStatus).toLowerCase().trim();
  if (['deceased', 'dead', 'tử vong', 'hy sinh', 'hi sinh', 'chết', 'killed', 'đã chết'].includes(s)) {
    return 'deceased';
  }
  if (['injured', 'thương', 'bị thương', 'trọng thương'].includes(s)) {
    return 'injured';
  }
  if (['separated', 'thất lạc', 'ly khai'].includes(s)) {
    return 'separated';
  }
  if (['archived', 'inactive', 'đã lưu trữ', 'lưu trữ', 'archive', 'quá khứ', 'bỏ lại', 'không hoạt động'].includes(s)) {
    return 'archived';
  }
  return 'active';
}

export interface RelationshipState {
  affection: number;   // 0.0 - 100.0 (Continuous affection value)
  trust: number;       // 0.0 - 100.0 (Continuous trust/loyalty value)
  respect: number;     // 0.0 - 100.0 (Admiration and professional esteem)
  attraction: number;  // 0.0 - 100.0 (Emotional/personal magnetism or romantic appeal)
  familiarity: number; // 0.0 - 100.0 (Comfort, shared history, ease of interaction)
  resentment: number;  // 0.0 - 100.0 (Accumulated grudge, bitterness, or feeling wronged)
}

export interface CharacterPersonality {
  kindness: number;      // 0 - 100
  patience: number;      // 0 - 100
  pride: number;         // 0 - 100
  trustfulness: number;  // 0 - 100
  suspicion: number;     // 0 - 100
  empathy: number;       // 0 - 100
  sociability: number;   // 0 - 100
  romanticism: number;   // 0 - 100
  jealousy: number;      // 0 - 100
  independence: number;  // 0 - 100
  generosity: number;    // 0 - 100
  honesty: number;       // 0 - 100
  forgiveness: number;   // 0 - 100
}

export interface RelationshipEvent {
  timestamp: number;
  actorId: string;
  targetId: string;
  action: string;
  context: string;
  perceivedIntent?: string;
  affectionDelta: number;
  trustDelta: number;
  respectDelta: number;
  attractionDelta: number;
  familiarityDelta: number;
  resentmentDelta: number;
  significance: number;
  memoryImportance: number;
  reasoningSummary?: string;
}

export interface SemanticAffectionStage {
  level: number;
  range: [number, number];
  meaning: string;
  label: string;
  description: string;
  colorClass: string;
  barClass: string;
}

export interface SemanticDimensionStage {
  level: number;
  range: [number, number];
  label: string;
  description: string;
  colorClass: string;
  barClass: string;
}

export type NpcBehaviorState =
  | 'IDLE_OBSERVING'
  | 'EXPLORING_SCAVENGING'
  | 'TACTICAL_COMBAT'
  | 'SUPPORTING_COVERING'
  | 'EVADING_DEFENSIVE'
  | 'AUTONOMOUS_AGENDA'
  | 'PANICKED_BREAKDOWN'
  | 'INCAPACITATED';

export interface NpcBehaviorStateMetadata {
  state: NpcBehaviorState;
  label: string;
  defaultActionSummary: string;
  defaultPsychologicalState: string;
}

export type EquippedItemThreatTier =
  | 'MUNDANE'
  | 'TACTICAL'
  | 'SUPERNATURAL_HIGH'
  | 'APEX_ANOMALY';

export type NpcShopSentimentStance =
  | 'NEUTRAL_PRAGMATIC'
  | 'TACTICAL_REASSURANCE'
  | 'AWE_AND_RELIANCE'
  | 'GUARDED_SUSPICION'
  | 'ALARMED_FEAR'
  | 'ENVY_CONTENTION';

export interface GodShopSentimentAnalysis {
  observedShopActivity: 'NONE' | 'CATALOG_INQUIRY' | 'RECENT_EXCHANGE' | 'ACTIVE_DEPLOYMENT';
  perceivedThreatTier: EquippedItemThreatTier;
  perceivedThreatScore: number; // 0 - 100
  dominantEquippedItem: string;
  sentimentStance: NpcShopSentimentStance;
  sentimentLabel: string;
  dialogueToneShift: string;
  specificDialogueReaction: string;
}

export interface NpcStateMachineSnapshot {
  currentState: NpcBehaviorState;
  previousState?: NpcBehaviorState;
  stateLabel: string;
  autonomousGoal: string;
  combatStance: 'vanguard' | 'support' | 'decoy' | 'defensive' | 'autonomous';
  presentInScene: boolean;
  lastTransitionSeq: number;
  transitionReason: string;
}

export interface NPCModel {
  id?: string; // Canonical Entity ID (alias for npcId)
  npcId: string;
  npcName: string;
  npcType: NpcType;
  category?: NpcCategory;
  trust: number; // 0 - 100, used for squad teammates (Loyalty/Trust Meter)
  affection: number; // 0 - 100, used for native NPCs (Affection/Relationship Meter)
  relationship?: RelationshipState; // Comprehensive multi-dimensional relationship state
  personality?: CharacterPersonality; // Underlying persistent personality dimensions
  personalityProfile?: PersonalityProfile; // Lightweight Personality Engine Profile V1
  relationshipHistory?: RelationshipEvent[]; // History of interactive milestones
  relationshipMemories?: string[]; // Persistent narrative relationship memories
  baselineAffection?: number; // Resting baseline affection value (0-100)
  description: string;
  skills: string[]; // List of skills or specialized abilities
  archetype?: string; // e.g. "Chuyên gia kỹ thuật", "Tân binh hoảng loạn", "Chỉ huy bản địa", "Bác sĩ chiến trường"
  psychologicalState?: string; // e.g. "Tỉnh táo", "Căng thẳng", "Cảnh giác", "Hoảng loạn", "Tin cậy"
  status: NpcStatus;
  worldId?: string; // Canonical Movie World ID (e.g. "world_the_hive", "world_alien_1")
  worldName?: string; // Human-readable Movie World Name (e.g. "The Hive - Resident Evil 1")
  originWorld?: string; // Origin Movie World where this native NPC was encountered
  equipment?: string[]; // Gear carried
  role?: string; // Role or occupation
  age?: number;
  lastActionSummary?: string;
  actionSummary?: string;
  behaviorState?: NpcBehaviorState;
  behaviorStateMachine?: NpcStateMachineSnapshot;
  shopSentimentAnalysis?: GodShopSentimentAnalysis;
  presentInScene?: boolean;
  geneLockTier?: number; // 0 - 5 (Default 0)
  geneLockDetails?: {
    tier: number;
    label: string;
    manifestation: string;
    backlash: string;
  };
  progressionAlignment?: {
    humanMasteryScore: number;
    inhumanBloodlineScore: number;
    currentPathTitle: string;
  };
  livingMotivation?: string;
  mentalStability?: number; // 0 - 100
  publicProfile?: {
    appearance?: string;
    status?: string;
  };
  privateProfile?: {
    name?: string;
    occupation?: string;
    background?: string;
    talent?: string;
  };
  attributes?: any;
  powerSystem?: any;
}

export class NPCUtil {
  public static readonly AFFECTION_STAGES: SemanticAffectionStage[] = [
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

  public static readonly BEHAVIOR_STATES: Record<NpcBehaviorState, NpcBehaviorStateMetadata> = {
    IDLE_OBSERVING: {
      state: 'IDLE_OBSERVING',
      label: 'Cảnh Giới & Quan Sát',
      defaultActionSummary: 'Chủ động quan sát bối cảnh xung quanh và giữ vị trí cảnh giới độc lập.',
      defaultPsychologicalState: 'Cảnh giác / Quan sát',
    },
    EXPLORING_SCAVENGING: {
      state: 'EXPLORING_SCAVENGING',
      label: 'Do Thám & Tìm Vật Tư',
      defaultActionSummary: 'Độc lập rà soát khu vực, kiểm tra thiết bị và tìm kiếm manh mối hoặc nhu yếu phẩm.',
      defaultPsychologicalState: 'Tập trung do thám',
    },
    TACTICAL_COMBAT: {
      state: 'TACTICAL_COMBAT',
      label: 'Tác Chiến Chủ Động',
      defaultActionSummary: 'Chủ động khóa mục tiêu, khai hỏa hoặc giao chiến trực diện theo phán đoán chiến thuật riêng.',
      defaultPsychologicalState: 'Quyết liệt / Tác chiến',
    },
    SUPPORTING_COVERING: {
      state: 'SUPPORTING_COVERING',
      label: 'Yểm Trợ & Bọc Lót',
      defaultActionSummary: 'Bọc lót điểm mù, nạp đạn yểm trợ sườn hoặc sơ cứu thương tích cho đồng đội.',
      defaultPsychologicalState: 'Phối hợp / Yểm trợ',
    },
    EVADING_DEFENSIVE: {
      state: 'EVADING_DEFENSIVE',
      label: 'Phòng Ngự & Bảo Toàn',
      defaultActionSummary: 'Tìm góc ẩn nấp an toàn, giữ khoảng cách phòng thủ và ưu tiên bảo toàn sinh mạng.',
      defaultPsychologicalState: 'Thận trọng / Phòng thủ',
    },
    AUTONOMOUS_AGENDA: {
      state: 'AUTONOMOUS_AGENDA',
      label: 'Hành Động Tự Chủ Riêng',
      defaultActionSummary: 'Thực hiện kế hoạch cá nhân độc lập theo mục tiêu sinh tồn và nhận định riêng.',
      defaultPsychologicalState: 'Độc lập / Tự chủ',
    },
    PANICKED_BREAKDOWN: {
      state: 'PANICKED_BREAKDOWN',
      label: 'Hoảng Loạn Tâm Lý',
      defaultActionSummary: 'Căng thẳng tột độ trước hiểm họa, phản xạ co cụm và tìm chỗ nấp theo bản năng.',
      defaultPsychologicalState: 'Hoảng loạn / Căng thẳng',
    },
    INCAPACITATED: {
      state: 'INCAPACITATED',
      label: 'Mất Khả Năng Hành Động',
      defaultActionSummary: 'Không còn khả năng tham gia tác chiến trong phân cảnh hiện tại.',
      defaultPsychologicalState: 'Mất sức chiến đấu',
    },
  };

  public static resolveBehaviorStateMachine(
    rawNpc: any,
    context?: {
      narrativeText?: string;
      chosenAction?: string;
      motivation?: string;
      combatStrategy?: string;
      eventSeq?: number;
      presentInScene?: boolean;
    }
  ): NpcStateMachineSnapshot {
    const status = normalizeNpcStatus(rawNpc?.status);
    const prevSnapshot: NpcStateMachineSnapshot | undefined = rawNpc?.behaviorStateMachine;
    const aiState: NpcBehaviorState | undefined = rawNpc?.behaviorState || prevSnapshot?.currentState;
    const seq = context?.eventSeq ?? prevSnapshot?.lastTransitionSeq ?? 1;

    if (status === 'deceased' || status === 'inactive') {
      return {
        currentState: 'INCAPACITATED',
        previousState: prevSnapshot?.currentState,
        stateLabel: NPCUtil.BEHAVIOR_STATES.INCAPACITATED.label,
        autonomousGoal: context?.motivation || prevSnapshot?.autonomousGoal || '',
        combatStance: 'defensive',
        presentInScene: false,
        lastTransitionSeq: seq,
        transitionReason: prevSnapshot?.transitionReason || '',
      };
    }

    const nextState: NpcBehaviorState = (aiState && NPCUtil.BEHAVIOR_STATES[aiState])
      ? aiState
      : 'IDLE_OBSERVING';
    const meta = NPCUtil.BEHAVIOR_STATES[nextState];

    return {
      currentState: nextState,
      previousState: prevSnapshot?.currentState,
      stateLabel: prevSnapshot?.stateLabel || meta.label,
      autonomousGoal: context?.motivation || rawNpc?.autonomousGoal || prevSnapshot?.autonomousGoal || '',
      combatStance: (rawNpc?.combatStance || prevSnapshot?.combatStance || 'autonomous') as NpcStateMachineSnapshot['combatStance'],
      presentInScene: context?.presentInScene ?? rawNpc?.presentInScene ?? prevSnapshot?.presentInScene ?? true,
      lastTransitionSeq: seq,
      transitionReason: rawNpc?.transitionReason || prevSnapshot?.transitionReason || '',
    };
  }

  public static normalizeNPC(raw: any, defaultType?: NpcType): NPCModel {
    if (!raw || typeof raw !== 'object') {
      return {} as NPCModel;
    }

    const privateName = raw.privateProfile?.name ? String(raw.privateProfile.name).trim() : '';
    const publicAppearance = raw.publicProfile?.appearance ? String(raw.publicProfile.appearance).trim() : '';
    const rawNpcName = String(raw.npcName || raw.name || privateName || publicAppearance || raw.appearance || raw.description || '').trim();
    const roleVal = String(raw.role || raw.occupation || raw.privateProfile?.occupation || '').trim();

    const type: NpcType = (raw.npcType === 'native_npc' || raw.type === 'native' || raw.kind === 'native_npc' || raw.category === 'ScenarioNPC')
      ? 'native_npc'
      : (raw.npcType === 'squad_teammate' || raw.type === 'teammate' || raw.category === 'SamsaraTeamNPC')
        ? 'squad_teammate'
        : (defaultType || 'squad_teammate');

    const parseNum = (val: any): number => {
      const n = Number(val);
      if (isNaN(n)) return 0;
      return Math.round(Math.max(0, Math.min(100, n)) * 100) / 100;
    };

    const parsedTrust = parseNum(raw.relationship?.trust ?? raw.trust ?? raw.NPC_Trust);
    const parsedAffection = parseNum(raw.relationship?.affection ?? raw.affection ?? raw.NPC_Affection);

    const fullRelationship: RelationshipState = {
      affection: parsedAffection,
      trust: parsedTrust,
      respect: parseNum(raw.relationship?.respect ?? raw.respect),
      attraction: parseNum(raw.relationship?.attraction ?? raw.attraction),
      familiarity: parseNum(raw.relationship?.familiarity ?? raw.familiarity),
      resentment: parseNum(raw.relationship?.resentment ?? raw.resentment),
    };

    let parsedSkills: string[] = [];
    if (Array.isArray(raw.skills)) {
      parsedSkills = raw.skills.map((s: any) => typeof s === 'string' ? s : s?.name || '').filter(Boolean);
    } else if (typeof raw.skills === 'string') {
      parsedSkills = raw.skills.split(',').map((s: string) => s.trim()).filter(Boolean);
    } else if (raw.talent || raw.privateProfile?.talent) {
      parsedSkills = [String(raw.talent || raw.privateProfile?.talent)];
    }

    let parsedEquipment: string[] = [];
    if (Array.isArray(raw.equipment)) {
      parsedEquipment = raw.equipment.map((e: any) => typeof e === 'string' ? e : e?.name || '').filter(Boolean);
    } else if (typeof raw.equipment === 'string') {
      parsedEquipment = raw.equipment.split(',').map((e: string) => e.trim()).filter(Boolean);
    }

    const rawId = String(raw.npcId || raw.id || raw.entityId || '').trim();
    const personality: CharacterPersonality = raw.personality && typeof raw.personality === 'object'
      ? raw.personality
      : NPCUtil.createDefaultPersonality(raw.archetype, type, rawNpcName, rawId);

    const relationshipHistory: RelationshipEvent[] = Array.isArray(raw.relationshipHistory)
      ? raw.relationshipHistory
      : [];

    const relationshipMemories: string[] = Array.isArray(raw.relationshipMemories)
      ? raw.relationshipMemories
      : (Array.isArray(raw.importantMemories) ? raw.importantMemories : []);

    const normalizedCategory = normalizeNpcCategory(raw.category || type);
    const normalizedStatus = normalizeNpcStatus(raw.status);
    const normalizedId = rawId || NPCUtil.normalizeNpcId(rawId, type, 1, rawNpcName);

    const stateMachine = NPCUtil.resolveBehaviorStateMachine({
      ...raw,
      status: normalizedStatus,
      personality,
      relationship: fullRelationship,
    });

    const resolvedActionSummary = String(raw.lastActionSummary || raw.actionSummary || '').trim();
    const resolvedPsychState = String(raw.psychologicalState || '').trim();

    return {
      id: normalizedId,
      npcId: normalizedId,
      npcName: rawNpcName,
      npcType: type,
      category: normalizedCategory,
      trust: parsedTrust,
      affection: parsedAffection,
      relationship: fullRelationship,
      personality,
      personalityProfile: raw.personalityProfile,
      relationshipHistory,
      relationshipMemories,
      baselineAffection: typeof raw.baselineAffection === 'number' ? raw.baselineAffection : parsedAffection,
      description: String(raw.description || raw.background || raw.privateProfile?.background || raw.publicProfile?.appearance || raw.appearance || '').trim(),
      skills: parsedSkills,
      archetype: String(raw.archetype || raw.occupation || raw.privateProfile?.occupation || roleVal || '').trim(),
      psychologicalState: resolvedPsychState,
      status: normalizedStatus,
      worldId: raw.worldId ? String(raw.worldId).trim() : undefined,
      worldName: raw.worldName ? String(raw.worldName).trim() : undefined,
      originWorld: raw.originWorld ? String(raw.originWorld).trim() : (raw.worldName ? String(raw.worldName).trim() : undefined),
      equipment: parsedEquipment,
      role: roleVal || undefined,
      age: typeof raw.age === 'number' ? raw.age : (typeof raw.privateProfile?.age === 'number' ? raw.privateProfile.age : undefined),
      lastActionSummary: resolvedActionSummary,
      actionSummary: resolvedActionSummary,
      behaviorState: stateMachine.currentState,
      behaviorStateMachine: stateMachine,
      shopSentimentAnalysis: raw.shopSentimentAnalysis,
      presentInScene: stateMachine.presentInScene,
      publicProfile: raw.publicProfile,
      privateProfile: raw.privateProfile,
      attributes: raw.attributes || raw.powerSystem?.attributes,
      powerSystem: raw.powerSystem,
    };
  }

  public static createDefaultPersonality(archetype?: string, npcType?: string, name?: string, seedStr?: string): CharacterPersonality {
    const text = `${archetype || ''} ${npcType || ''} ${name || ''} ${seedStr || ''}`.toLowerCase();
    let hash = 0;
    for (let i = 0; i < text.length; i++) {
      hash = (hash * 31 + text.charCodeAt(i)) | 0;
    }
    const pseudoRand = (offset: number) => {
      const x = Math.sin(hash + offset * 13.37) * 10000;
      return x - Math.floor(x);
    };
    const clamp = (val: number) => Math.max(15, Math.min(90, Math.round(val)));
    return {
      kindness: clamp(50 + (pseudoRand(1) * 24 - 12)),
      patience: clamp(50 + (pseudoRand(2) * 24 - 12)),
      pride: clamp(50 + (pseudoRand(3) * 24 - 12)),
      trustfulness: clamp(50 + (pseudoRand(4) * 24 - 12)),
      suspicion: clamp(50 + (pseudoRand(5) * 24 - 12)),
      empathy: clamp(50 + (pseudoRand(6) * 24 - 12)),
      sociability: clamp(50 + (pseudoRand(7) * 24 - 12)),
      romanticism: clamp(40 + (pseudoRand(8) * 24 - 12)),
      jealousy: clamp(30 + (pseudoRand(9) * 24 - 12)),
      independence: clamp(50 + (pseudoRand(10) * 24 - 12)),
      generosity: clamp(50 + (pseudoRand(11) * 24 - 12)),
      honesty: clamp(60 + (pseudoRand(12) * 24 - 12)),
      forgiveness: clamp(50 + (pseudoRand(13) * 24 - 12)),
    };
  }

  public static normalizeNpcId(rawId: string, type: NpcType, worldIndex: number = 1, fallbackName?: string): string {
    const slugify = (str: string): string =>
      str
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');

    if (rawId && String(rawId).trim()) {
      return String(rawId).trim();
    }
    if (fallbackName) {
      const nameSlug = slugify(fallbackName);
      if (nameSlug) {
        return type === 'squad_teammate' ? `squad_${nameSlug}` : `world_${worldIndex}_${nameSlug}`;
      }
    }
    return '';
  }

  public static isGenericCrowd(name: any): boolean {
    const n = String(name || '').trim().toLowerCase();
    if (!n) return true;

    const exactGenericNames = [
      'đám đông', 'quần chúng', 'quần chúng vô danh', 'người qua đường', 'người đi đường',
      'người lạ', 'người bản địa', 'người địa phương', 'đám đông quần chúng', 'dân thường',
      'crowd', 'civilians', 'unnamed civilian', 'anonymous', 'anonymous citizen', 'người dân'
    ];

    if (exactGenericNames.includes(n)) {
      return true;
    }

    if (n.startsWith('đám đông') || n.startsWith('quần chúng') || n === 'người dân vô danh') {
      return true;
    }

    return false;
  }

  public static getTrustStatus(trust: number): { label: string; colorClass: string; barClass: string } {
    const val = Math.max(0, Math.min(100, trust));
    if (val < 25) {
      return { label: 'Bất An / Nghi Ngờ', colorClass: 'text-red-400', barClass: 'bg-red-500' };
    }
    if (val < 50) {
      return { label: 'Thận Trọng / Dè Chừng', colorClass: 'text-amber-400', barClass: 'bg-amber-500' };
    }
    if (val < 75) {
      return { label: 'Hợp Tác / Tin Tưởng', colorClass: 'text-sky-400', barClass: 'bg-sky-500' };
    }
    return { label: 'Tuyệt Đối Trung Thành', colorClass: 'text-emerald-400', barClass: 'bg-emerald-500' };
  }

  public static getAffectionStatus(affection: number): { label: string; colorClass: string; barClass: string; stage: SemanticAffectionStage } {
    const val = Math.max(0, Math.min(100, affection));
    const stage = NPCUtil.getAffectionStage(val);
    return {
      label: stage.label,
      colorClass: stage.colorClass,
      barClass: stage.barClass,
      stage,
    };
  }

  public static getAffectionStage(affection: number): SemanticAffectionStage {
    const val = Math.max(0, Math.min(100, affection));
    const rounded = Math.floor(val);

    if (rounded >= 100) return NPCUtil.AFFECTION_STAGES[10];
    const index = Math.floor(rounded / 10);
    return NPCUtil.AFFECTION_STAGES[index] || NPCUtil.AFFECTION_STAGES[5];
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
   * Helper to derive talent archetype badge supporting both fantasy bloodlines/inhuman abilities and specialized human masteries.
   */
  public static getTalentArchetypeBadge(npc?: NPCModel | null): { label: string; icon: string; colorClass: string; description: string } {
    if (!npc) {
      return {
        label: 'Năng Lực & Kỹ Thuật',
        icon: '⚡',
        colorClass: 'text-sky-300 border-sky-500/30 bg-sky-950/30',
        description: 'Phát triển dựa trên huyết thống dị giới hoặc kỹ thuật sinh tồn.'
      };
    }

    const arch = String(npc.archetype || npc.role || '').toLowerCase();
    const skillsStr = (npc.skills || []).join(' ').toLowerCase();
    const desc = String(npc.description || '').toLowerCase();
    const combined = `${arch} ${skillsStr} ${desc}`;

    // 1. Check for highly effective Human Masteries (Firearms, Martial Arts, Engineering, Mental Resilience)
    if (combined.includes('bắn súng') || combined.includes('xạ thủ') || combined.includes('súng') || combined.includes('đặc nhiệm') || combined.includes('lính')) {
      return {
        label: 'Tác Chiến & Bắn Súng',
        icon: '🎯',
        colorClass: 'text-amber-300 border-amber-500/30 bg-amber-950/30',
        description: 'Kỹ năng bắn súng tác chiến và hỏa lực thực chiến đạt hiệu quả vượt trội.'
      };
    }
    if (combined.includes('võ') || combined.includes('cận chiến') || combined.includes('quyền') || combined.includes('đao') || combined.includes('kiếm')) {
      return {
        label: 'Võ Thuật & Cận Chiến',
        icon: '🥋',
        colorClass: 'text-emerald-300 border-emerald-500/30 bg-emerald-950/30',
        description: 'Tinh thông võ thuật và phản xạ cận chiến nhân loại đột phá hiệu quả.'
      };
    }
    if (combined.includes('kỹ thuật') || combined.includes('cơ khí') || combined.includes('bác sĩ') || combined.includes('y tế') || combined.includes('máy tính')) {
      return {
        label: 'Kỹ Thuật & Chuyên Môn',
        icon: '🛠️',
        colorClass: 'text-teal-300 border-teal-500/30 bg-teal-950/30',
        description: 'Sở hữu tri thức chuyên môn, khả năng cơ khí và ứng biến công nghệ vượt trội.'
      };
    }
    if (combined.includes('tinh thần') || combined.includes('ý thức') || combined.includes('suy luận') || combined.includes('trinh sát')) {
      return {
        label: 'Trinh Sát & Tinh Thần',
        icon: '🧠',
        colorClass: 'text-purple-300 border-purple-500/30 bg-purple-950/30',
        description: 'Nhanh nhạy quan sát, nhẫn nại và có ý thức sinh tồn cực cao.'
      };
    }

    // 2. Check for Fantasy / Inhuman Bloodlines or Supernatural Powers
    if (combined.includes('huyết thống') || combined.includes('vampire') || combined.includes('ma pháp') || combined.includes('biến dị') || combined.includes('thiên thần') || combined.includes('ác quỷ') || combined.includes('siêu năng')) {
      return {
        label: 'Huyết Thống Dị Giới',
        icon: '🧬',
        colorClass: 'text-fuchsia-300 border-fuchsia-500/30 bg-fuchsia-950/30',
        description: 'Ưu tiên cường hóa huyết thống dị giới và năng lực siêu nhiên từ Chủ Thần.'
      };
    }

    // Default Fallback Value
    return {
      label: 'Huyết Thống & Kỹ Thuật',
      icon: '⚡',
      colorClass: 'text-sky-300 border-sky-500/30 bg-sky-950/30',
      description: 'Kết hợp hài hòa giữa huyết thống dị giới và kỹ năng tác chiến thực tế.'
    };
  }

  /**
   * Helper to derive desperation and psychological survival status with default fallback.
   */
  public static getDesperationBadge(npc?: NPCModel | null): { label: string; icon: string; colorClass: string; isDesperate: boolean; description: string } {
    if (!npc) {
      return {
        label: 'Tâm Lý Ổn Định',
        icon: '🛡️',
        colorClass: 'text-emerald-400 border-emerald-500/30 bg-emerald-950/30',
        isDesperate: false,
        description: 'Tâm lý tỉnh táo, duy trì kỷ luật và phối hợp sinh tồn.'
      };
    }

    const trust = npc.relationship?.trust ?? npc.trust ?? 50;
    const resentment = npc.relationship?.resentment ?? 0;
    const psych = String(npc.psychologicalState || '').toLowerCase();

    const isPanicked = psych.includes('hoảng loạn') || psych.includes('tuyệt vọng') || psych.includes('kiệt quệ') || psych.includes('bất an');
    const isLowTrustOrResentful = trust < 25 || resentment > 60;

    if (isLowTrustOrResentful || isPanicked) {
      return {
        label: 'Tuyệt Vọng Sinh Tồn',
        icon: '⚠️',
        colorClass: 'text-rose-400 border-rose-500/40 bg-rose-950/40 shadow-[0_0_10px_rgba(244,63,94,0.15)]',
        isDesperate: true,
        description: 'Đang chịu áp lực sinh tồn tột độ hoặc hoài nghi đồng đội. Sẵn sàng ưu tiên bản thân hoặc cự tuyệt mạo hiểm.'
      };
    }

    // Default Fallback Value
    return {
      label: 'Tâm Lý Ổn Định',
      icon: '🛡️',
      colorClass: 'text-emerald-400 border-emerald-500/30 bg-emerald-950/30',
      isDesperate: false,
      description: 'Hành động theo logic sinh tồn, tự chủ quan sát và phối hợp tác chiến.'
    };
  }

  /**
   * Computes progression alignment scores between Human Tactical Mastery and Inhuman Bloodline path.
   */
  public static calculateProgressionAlignment(npc?: NPCModel | null): {
    humanMasteryPercent: number;
    inhumanBloodlinePercent: number;
    currentPathTitle: string;
    pathBadgeClass: string;
    description: string;
  } {
    if (!npc) {
      return {
        humanMasteryPercent: 75,
        inhumanBloodlinePercent: 25,
        currentPathTitle: 'Human Tactical Expert',
        pathBadgeClass: 'bg-sky-950/40 text-sky-300 border-sky-500/30',
        description: 'Tập trung phát triển kỹ năng tác chiến, hỏa lực và võ thuật nhân loại.'
      };
    }

    if (npc.progressionAlignment && typeof npc.progressionAlignment.humanMasteryScore === 'number') {
      const h = Math.max(0, Math.min(100, npc.progressionAlignment.humanMasteryScore));
      const i = Math.max(0, Math.min(100, npc.progressionAlignment.inhumanBloodlineScore ?? (100 - h)));
      const total = Math.max(1, h + i);
      const hPct = Math.round((h / total) * 100);
      const iPct = 100 - hPct;
      const title = npc.progressionAlignment.currentPathTitle || (hPct >= 65 ? 'Human Tactical Expert' : (iPct >= 65 ? 'Inhuman Bloodline Ascendant' : 'Balanced Survivalist'));
      return {
        humanMasteryPercent: hPct,
        inhumanBloodlinePercent: iPct,
        currentPathTitle: title,
        pathBadgeClass: hPct >= 65 ? 'bg-sky-950/40 text-sky-300 border-sky-500/30' : (iPct >= 65 ? 'bg-fuchsia-950/40 text-fuchsia-300 border-fuchsia-500/30' : 'bg-emerald-950/40 text-emerald-300 border-emerald-500/30'),
        description: hPct >= 65 ? 'Thiên hướng đột phá kỹ năng thực chiến, bắn súng và võ thuật con người.' : (iPct >= 65 ? 'Cường hóa cấu trúc gen, năng lực dị giới và thể chất siêu nhiên.' : 'Kết hợp song song giữa kỹ thuật tác chiến con người và cường hóa siêu nhiên.')
      };
    }

    // Dynamic computation based on skills and equipment
    const skillsList = (npc.skills || []).map(s => (typeof s === 'string' ? s : (s as any).name || '').toLowerCase());
    const equipList = (npc.equipment || []).map(e => (typeof e === 'string' ? e : (e as any).name || '').toLowerCase());
    const combined = [...skillsList, ...equipList, String(npc.archetype || '').toLowerCase(), String(npc.description || '').toLowerCase()].join(' ');

    let humanScore = 50;
    let inhumanScore = 20;

    const humanKeywords = ['bắn súng', 'võ', 'cận chiến', 'kỹ thuật', 'y tế', 'bác sĩ', 'đặc nhiệm', 'súng', 'dao', 'giáp', 'cơ khí', 'trinh sát', 'tinh thần'];
    const inhumanKeywords = ['huyết thống', 'vampire', 'ma pháp', 'biến dị', 'thiên thần', 'ác quỷ', 'siêu năng', 'gen', 'cải tạo', 'phép'];

    humanKeywords.forEach(kw => { if (combined.includes(kw)) humanScore += 15; });
    inhumanKeywords.forEach(kw => { if (combined.includes(kw)) inhumanScore += 20; });

    const total = Math.max(1, humanScore + inhumanScore);
    const hPct = Math.round((humanScore / total) * 100);
    const iPct = 100 - hPct;

    let pathTitle = 'Balanced Survivalist';
    let badgeClass = 'bg-emerald-950/40 text-emerald-300 border-emerald-500/30';
    let desc = 'Kết hợp song song giữa kỹ thuật tác chiến con người và năng lực bổ trợ.';

    if (hPct >= 65) {
      pathTitle = 'Human Tactical Expert';
      badgeClass = 'bg-sky-950/40 text-sky-300 border-sky-500/30';
      desc = 'Ưu tiên làm chủ võ thuật, bắn súng tác chiến, tư duy chiến thuật và chuyên môn con người.';
    } else if (iPct >= 65) {
      pathTitle = 'Inhuman Bloodline Ascendant';
      badgeClass = 'bg-fuchsia-950/40 text-fuchsia-300 border-fuchsia-500/30';
      desc = 'Ưu tiên cường hóa huyết thống dị giới, biến đổi gen và năng lực siêu nhiên.';
    }

    return {
      humanMasteryPercent: hPct,
      inhumanBloodlinePercent: iPct,
      currentPathTitle: pathTitle,
      pathBadgeClass: badgeClass,
      description: desc
    };
  }

  /**
   * Computes progression tracker details across 3 canonical sections:
   * 1. Thiên Phú Bẩm Sinh (Innate Talents)
   * 2. Kỹ Năng & Năng Lực Đã Mua / Khai Mở (Purchased & Unlocked Abilities)
   * 3. Mức Độ Khai Mở Cơ Nhân Tỏa (Gene Lock Status - Tiers 0 to 4+)
   */
  public static getProgressionTrackerData(npc?: NPCModel | null): {
    innateTalents: Array<{ name: string; stage: string; source: string; status: string; statusClass: string }>;
    purchasedAbilities: Array<{ name: string; stage: string; source: string; status: string; statusClass: string }>;
    geneLock: {
      tier: number;
      label: string;
      badgeClass: string;
      manifestation: string;
      backlash: string;
      isLocked: boolean;
    };
  } {
    if (!npc) {
      return {
        innateTalents: [
          {
            name: 'Phản Xạ Sinh Tồn / Giác Quan Nhạy Bén',
            stage: 'Thành Thục',
            source: 'Bẩm Sinh (Innate)',
            status: 'Khai Thác 75%',
            statusClass: 'text-emerald-400 bg-emerald-950/40 border-emerald-500/30'
          }
        ],
        purchasedAbilities: [
          {
            name: 'Kỹ Thuật Tác Chiến Dã Chiến',
            stage: 'Sơ Cấp',
            source: 'Trao Đổi Chủ Thần',
            status: 'Sẵn Sàng',
            statusClass: 'text-sky-300 bg-sky-950/40 border-sky-500/30'
          }
        ],
        geneLock: {
          tier: 0,
          label: 'Chưa Khai Mở (Tier 0)',
          badgeClass: 'bg-zinc-800/60 text-zinc-400 border-zinc-700/50',
          manifestation: 'Cơ thể duy trì phản xạ sinh học bình thường, chưa bộc phát tiềm năng giải phóng tế bào.',
          backlash: 'Không có tác dụng phụ.',
          isLocked: true
        }
      };
    }

    // 1. Innate Talents
    const innateList: Array<{ name: string; stage: string; source: string; status: string; statusClass: string }> = [];
    if (npc.privateProfile?.talent) {
      innateList.push({
        name: String(npc.privateProfile.talent),
        stage: 'Thiên Phú Cốt Lõi',
        source: 'Bẩm Sinh (Innate Profile)',
        status: 'Khai Thác 80%',
        statusClass: 'text-emerald-400 bg-emerald-950/40 border-emerald-500/30'
      });
    }

    const skills = npc.skills || [];
    skills.forEach((sk: any) => {
      const name = typeof sk === 'string' ? sk : sk?.name || '';
      const nameLower = name.toLowerCase();
      if (
        nameLower.includes('bẩm sinh') ||
        nameLower.includes('thiên phú') ||
        nameLower.includes('giác quan') ||
        nameLower.includes('thể chất') ||
        nameLower.includes('ý chí') ||
        nameLower.includes('dòng máu')
      ) {
        innateList.push({
          name: name,
          stage: typeof sk === 'object' && sk.level ? `Cấp ${sk.level}` : 'Tự Nhiên',
          source: 'Bẩm Sinh',
          status: 'Hoàn Hoạt',
          statusClass: 'text-emerald-400 bg-emerald-950/40 border-emerald-500/30'
        });
      }
    });

    if (innateList.length === 0) {
      const arch = npc.archetype || npc.role || 'Cư dân Luân Hồi';
      innateList.push({
        name: `Tư Duy & Thể Chất ${arch}`,
        stage: 'Thành Thục',
        source: 'Thiên Phú Bản Thân',
        status: 'Khai Thác 65%',
        statusClass: 'text-emerald-400 bg-emerald-950/40 border-emerald-500/30'
      });
    }

    // 2. Purchased & Unlocked Abilities
    const purchasedList: Array<{ name: string; stage: string; source: string; status: string; statusClass: string }> = [];
    skills.forEach((sk: any) => {
      const name = typeof sk === 'string' ? sk : sk?.name || '';
      const nameLower = name.toLowerCase();
      if (
        !nameLower.includes('bẩm sinh') &&
        !nameLower.includes('thiên phú')
      ) {
        purchasedList.push({
          name: name,
          stage: typeof sk === 'object' && sk.level ? `Cấp ${sk.level}` : 'Thành Thục',
          source: 'Chủ Thần / Rèn Luyện',
          status: 'Khả Dụng',
          statusClass: 'text-sky-300 bg-sky-950/40 border-sky-500/30'
        });
      }
    });

    if (purchasedList.length === 0) {
      if (npc.equipment && npc.equipment.length > 0) {
        const eqName = typeof npc.equipment[0] === 'string' ? npc.equipment[0] : (npc.equipment[0] as any)?.name || 'Trang bị dã chiến';
        purchasedList.push({
          name: `Kỹ Thuật Sử Dụng ${eqName}`,
          stage: 'Sơ Cấp',
          source: 'Trang Bị Thực Chiến',
          status: 'Sẵn Sàng',
          statusClass: 'text-sky-300 bg-sky-950/40 border-sky-500/30'
        });
      } else {
        purchasedList.push({
          name: 'Kỹ Thuật Sinh Tồn Dã Chiến Cơ Bản',
          stage: 'Sơ Cấp',
          source: 'Rèn Luyện Thực Chiến',
          status: 'Sẵn Sàng',
          statusClass: 'text-sky-300 bg-sky-950/40 border-sky-500/30'
        });
      }
    }

    // 3. Gene Lock (Cơ Nhân Tỏa)
    let tier = typeof npc.geneLockTier === 'number' ? npc.geneLockTier : 0;
    
    if (npc.geneLockTier === undefined) {
      const fullText = `${(npc.skills || []).join(' ')} ${npc.description || ''} ${npc.psychologicalState || ''}`.toLowerCase();
      if (fullText.includes('cơ nhân tỏa 4') || fullText.includes('gene lock tier 4') || fullText.includes('ánh sáng tâm linh')) {
        tier = 4;
      } else if (fullText.includes('cơ nhân tỏa 3') || fullText.includes('gene lock tier 3') || fullText.includes('mô phỏng tư duy')) {
        tier = 3;
      } else if (fullText.includes('cơ nhân tỏa 2') || fullText.includes('gene lock tier 2') || fullText.includes('cường hóa cục bộ')) {
        tier = 2;
      } else if (fullText.includes('cơ nhân tỏa 1') || fullText.includes('gene lock tier 1') || fullText.includes('cực hạn sinh tồn') || fullText.includes('khai mở cơ nhân tỏa')) {
        tier = 1;
      }
    }

    const geneLockConfigs: Record<number, { label: string; badgeClass: string; manifestation: string; backlash: string }> = {
      0: {
        label: 'Chưa Khai Mở (Tier 0)',
        badgeClass: 'bg-zinc-800/60 text-zinc-400 border-zinc-700/50',
        manifestation: 'Cơ thể duy trì phản xạ sinh học bình thường, chưa bộc phát tiềm năng giải phóng tế bào.',
        backlash: 'Không có tác dụng phụ.',
      },
      1: {
        label: 'Tầng 1: Cực Hạn Sinh Tồn (Tier 1)',
        badgeClass: 'bg-emerald-950/60 text-emerald-300 border-emerald-500/50 shadow-[0_0_10px_rgba(16,185,129,0.2)]',
        manifestation: 'Giải phóng tiềm năng sinh tồn bản năng; tối ưu hóa phản xạ, sức mạnh cơ bắp và tốc độ thần kinh tức thì.',
        backlash: 'Tổn thương vi mô mô cơ, xuất huyết vi mạch nội tạng và kiệt quệ thể lực sau khi kết thúc bộc phát.',
      },
      2: {
        label: 'Tầng 2: Cường Hóa Cục Bộ (Tier 2)',
        badgeClass: 'bg-sky-950/60 text-sky-300 border-sky-500/50 shadow-[0_0_10px_rgba(14,165,233,0.2)]',
        manifestation: 'Khống chế và tăng cường sinh lực cục bộ cho tim, phổi, hệ thống tuần hoàn và thị giác tác chiến.',
        backlash: 'Gây áp lực quá tải lớn lên tim phổi, cơ quan nội tạng và nguy cơ rạn nứt xương nhẹ.',
      },
      3: {
        label: 'Tầng 3: Mô Phỏng Tư Duy (Tier 3)',
        badgeClass: 'bg-purple-950/60 text-purple-300 border-purple-500/50 shadow-[0_0_10px_rgba(168,85,247,0.2)]',
        manifestation: 'Khai mở vùng não bộ; mô phỏng tư duy, phán đoán chiến thuật và đọc vị kỹ năng đối thủ trong khoảnh khắc.',
        backlash: 'Gây nhiễu loạn giác quan, đau đầu dữ dội và nguy cơ quá tải hệ thần kinh trung ương.',
      },
      4: {
        label: 'Tầng 4: Khống Chế Vi Cấp & Ánh Sáng Tâm Linh (Tier 4)',
        badgeClass: 'bg-fuchsia-950/60 text-fuchsia-300 border-fuchsia-500/50 shadow-[0_0_12px_rgba(217,70,239,0.25)]',
        manifestation: 'Khống chế vi mô cấp độ gen/tế bào và ngưng tụ Ánh Sáng Tâm Linh (Spiritual Light) bảo hộ sinh mệnh.',
        backlash: 'Mất ổn định cấu trúc gen và năng lực sinh mệnh nếu cưỡng ép duy trì trạng thái quá ngưỡng.',
      },
      5: {
        label: 'Tầng 5: Tái Thiết Quy Luật (Tier 5)',
        badgeClass: 'bg-amber-950/60 text-amber-300 border-amber-500/50 shadow-[0_0_15px_rgba(245,158,11,0.3)]',
        manifestation: 'Thánh Vị / Thần Cấp; làm chủ quy luật linh hồn và cấu trúc sinh vật quy mô vĩ mô.',
        backlash: 'Đòi hỏi sự đồng hóa với quy luật vũ trụ.',
      }
    };

    const cfg = geneLockConfigs[tier] || geneLockConfigs[0];

    return {
      innateTalents: innateList,
      purchasedAbilities: purchasedList,
      geneLock: {
        tier,
        label: cfg.label,
        badgeClass: cfg.badgeClass,
        manifestation: cfg.manifestation,
        backlash: cfg.backlash,
        isLocked: tier === 0
      }
    };
  }

  /**
   * Computes Mental Stability status, gauge color, stage label, and personality behavioral trigger warnings.
   */
  public static getMentalStabilityStatus(npc?: NPCModel | null): {
    val: number; // 0 - 100
    label: string;
    colorClass: string;
    barClass: string;
    livingMotivation: string;
    behavioralTriggerNote: string;
    isCritical: boolean;
  } {
    if (!npc) {
      return {
        val: 80,
        label: 'Tỉnh Táo & Kiên Định',
        colorClass: 'text-emerald-400',
        barClass: 'bg-emerald-500',
        livingMotivation: 'Sống sót qua thế giới phim và tích lũy điểm thưởng trở về thực tại.',
        behavioralTriggerNote: 'Tâm lý ổn định: Tuân thủ kỷ luật dã chiến và duy trì quan sát tĩnh.',
        isCritical: false
      };
    }

    const rawStability = typeof npc.mentalStability === 'number'
      ? npc.mentalStability
      : (npc.psychologicalState?.toLowerCase().includes('hoảng loạn') ? 20
        : (npc.psychologicalState?.toLowerCase().includes('căng thẳng') ? 45 : 80));

    const val = Math.max(0, Math.min(100, rawStability));
    const motivation = npc.livingMotivation || (npc.privateProfile?.background
      ? `Động lực: ${npc.privateProfile.background.slice(0, 80)}...`
      : 'Động lực: Khát khao sống sót, tìm lại gia đình hoặc tích đủ điểm thưởng trở về thực tại.');

    // Personality analysis for behavioral trigger note
    const p = npc.personality || {
      kindness: 50, suspicion: 40, pride: 50, empathy: 50, honesty: 50, forgiveness: 50, trustfulness: 50, patience: 50, sociability: 50, romanticism: 20, jealousy: 20, independence: 50, generosity: 50
    };

    const isRuthlessNature = p.kindness < 30 || p.suspicion > 70 || (npc.relationship?.resentment ?? 0) > 50;
    const isColdBloodedType = p.empathy < 25 && p.suspicion > 60;

    let label = 'Tỉnh Táo & Kiên Định';
    let colorClass = 'text-emerald-400';
    let barClass = 'bg-emerald-500';
    let triggerNote = 'Tâm lý ổn định: Duy trì kỷ luật dã chiến, tự chủ tác chiến và hỗ trợ đồng đội.';
    let isCritical = false;

    if (val < 30) {
      label = 'Sụp Đổ & Hoảng Loạn';
      colorClass = 'text-rose-400 font-bold animate-pulse';
      barClass = 'bg-rose-600';
      isCritical = true;

      if (isColdBloodedType || isRuthlessNature) {
        triggerNote = '⚠️ CẢNH BÁO MÁU LẠNH: Tâm lý tụt xuống mức nguy cấp! Bản tính hoài nghi/tàn nhẫn trỗi dậy: Có nguy cơ chủ động bỏ rơi, hy sinh đồng đội làm mồi nhử hoặc ra tay triệt hạ để mở đường sống.';
      } else {
        triggerNote = '⚠️ CẢNH BÁO HOẢNG LOẠN: Tinh thần sụp đổ! Dễ mất kiểm soát hành vi, tháo chạy hỗn loạn hoặc cự tuyệt mệnh lệnh mạo hiểm.';
      }
    } else if (val < 60) {
      label = 'Căng Thẳng Dao Động';
      colorClass = 'text-amber-400 font-semibold';
      barClass = 'bg-amber-500';

      if (isRuthlessNature) {
        triggerNote = '⚡ Dao động tâm lý: Tính toán thiệt hơn khắt khe, đề phòng cao độ và ưu tiên tuyệt đối sự an toàn cá nhân.';
      } else {
        triggerNote = '⚡ Căng thẳng dâng cao: Phản xạ chậm lại, cần khoảng nghỉ ngơi hoặc lời động viên để lấy lại bình tĩnh.';
      }
    } else {
      if (isColdBloodedType) {
        triggerNote = '🛡️ Tỉnh táo thực dụng: Hành xử lạnh lùng, luôn tính toán tỉ lệ sống sót rạch ròi trước mọi quyết định tác chiến.';
      }
    }

    return {
      val,
      label,
      colorClass,
      barClass,
      livingMotivation: motivation,
      behavioralTriggerNote: triggerNote,
      isCritical
    };
  }
}
