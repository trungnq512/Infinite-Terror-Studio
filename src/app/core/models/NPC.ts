import { PersonalityProfile, PersonalityTraits } from './personality.models.js';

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

export type NpcStatus = 'active' | 'injured' | 'separated' | 'deceased' | 'inactive';

export function isNpcDeceased(status?: string | null): boolean {
  if (!status) return false;
  const s = String(status).toLowerCase().trim();
  return ['deceased', 'dead', 'tử vong', 'hy sinh', 'hi sinh', 'chết', 'killed', 'đã chết'].includes(s);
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
  if (['inactive', 'không hoạt động', 'lưu trữ', 'quá khứ', 'bỏ lại'].includes(s)) {
    return 'inactive';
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
  equipment?: string[]; // Gear carried
  role?: string; // Role or occupation
  age?: number;
  lastActionSummary?: string;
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

  public static normalizeNPC(raw: any, defaultType: NpcType = 'squad_teammate'): NPCModel {
    if (!raw || typeof raw !== 'object') {
      return {
        npcId: `npc_${Math.random().toString(36).substring(2, 9)}`,
        npcName: 'Người lạ',
        npcType: defaultType,
        trust: 50,
        affection: 50,
        relationship: {
          affection: 50,
          trust: 50,
          respect: 50,
          attraction: 20,
          familiarity: 20,
          resentment: 0,
        },
        personality: NPCUtil.createDefaultPersonality(),
        relationshipHistory: [],
        relationshipMemories: [],
        baselineAffection: 50,
        description: 'Chưa có thông tin chi tiết.',
        skills: [],
        archetype: defaultType === 'squad_teammate' ? 'Tân binh' : 'Người địa phương',
        psychologicalState: 'Tỉnh táo',
        status: 'active',
        equipment: [],
      };
    }

    const nameVal = String(raw.npcName || raw.name || raw.appearance || 'Người lạ');
    const roleVal = String(raw.role || raw.occupation || '');
    const archVal = String(raw.archetype || '');
    const nameLower = nameVal.toLowerCase();
    const roleLower = roleVal.toLowerCase();
    const archLower = archVal.toLowerCase();

    let type: NpcType = (raw.npcType === 'native_npc' || raw.type === 'native' || raw.kind === 'native_npc')
      ? 'native_npc'
      : (raw.npcType === 'squad_teammate' || raw.type === 'teammate' || defaultType === 'squad_teammate')
        ? 'squad_teammate'
        : defaultType;

    // Force "Người dẫn nhập" or "Guide" as a squad teammate (official teammate)
    if (
      nameLower.includes('dẫn nhập') ||
      nameLower.includes('guide') ||
      roleLower.includes('dẫn nhập') ||
      roleLower.includes('guide') ||
      archLower.includes('dẫn nhập') ||
      archLower.includes('guide')
    ) {
      type = 'squad_teammate';
    }

    const parseNum = (val: any, fallback: number): number => {
      const n = Number(val);
      if (isNaN(n)) return fallback;
      return Math.round(Math.max(0, Math.min(100, n)) * 100) / 100;
    };

    const parsedTrust = parseNum(raw.relationship?.trust ?? raw.trust ?? raw.NPC_Trust, 50);
    const parsedAffection = parseNum(raw.relationship?.affection ?? raw.affection ?? raw.NPC_Affection, 50);

    const fullRelationship: RelationshipState = {
      affection: parsedAffection,
      trust: parsedTrust,
      respect: parseNum(raw.relationship?.respect ?? raw.respect, 50),
      attraction: parseNum(raw.relationship?.attraction ?? raw.attraction, 20),
      familiarity: parseNum(raw.relationship?.familiarity ?? raw.familiarity, 20),
      resentment: parseNum(raw.relationship?.resentment ?? raw.resentment, 0),
    };

    let parsedSkills: string[] = [];
    if (Array.isArray(raw.skills)) {
      parsedSkills = raw.skills.map((s: any) => typeof s === 'string' ? s : s?.name || JSON.stringify(s));
    } else if (typeof raw.skills === 'string') {
      parsedSkills = raw.skills.split(',').map(s => s.trim()).filter(Boolean);
    } else if (raw.talent) {
      parsedSkills = [String(raw.talent)];
    }

    let parsedEquipment: string[] = [];
    if (Array.isArray(raw.equipment)) {
      parsedEquipment = raw.equipment.map((e: any) => typeof e === 'string' ? e : e?.name || String(e));
    } else if (typeof raw.equipment === 'string') {
      parsedEquipment = raw.equipment.split(',').map(e => e.trim()).filter(Boolean);
    }

    const rawId = String(raw.npcId || raw.id || raw.entityId || '');
    const personality = raw.personality && typeof raw.personality === 'object'
      ? { ...NPCUtil.createDefaultPersonality(raw.archetype, type, nameVal, rawId), ...raw.personality }
      : NPCUtil.createDefaultPersonality(raw.archetype, type, nameVal, rawId);

    const relationshipHistory: RelationshipEvent[] = Array.isArray(raw.relationshipHistory)
      ? raw.relationshipHistory
      : [];

    const relationshipMemories: string[] = Array.isArray(raw.relationshipMemories)
      ? raw.relationshipMemories
      : (Array.isArray(raw.importantMemories) ? raw.importantMemories : []);

    const normalizedCategory = normalizeNpcCategory(raw.category || type);

    return {
      npcId: NPCUtil.normalizeNpcId(rawId, type),
      npcName: nameVal,
      npcType: type,
      category: normalizedCategory,
      trust: parsedTrust,
      affection: parsedAffection,
      relationship: fullRelationship,
      personality,
      relationshipHistory,
      relationshipMemories,
      baselineAffection: typeof raw.baselineAffection === 'number' ? raw.baselineAffection : 50,
      description: String(raw.description || raw.background || raw.appearance || 'Đồng đội sinh tồn.'),
      skills: parsedSkills,
      archetype: String(raw.archetype || raw.occupation || (type === 'squad_teammate' ? 'Tân binh sinh tồn' : 'Cư dân bản địa')),
      psychologicalState: String(raw.psychologicalState || 'Tỉnh táo'),
      status: normalizeNpcStatus(raw.status),
      equipment: parsedEquipment,
      role: roleVal,
      age: typeof raw.age === 'number' ? raw.age : undefined,
      lastActionSummary: raw.lastActionSummary ? String(raw.lastActionSummary) : undefined,
    };
  }

  public static createDefaultPersonality(archetype?: string, npcType?: string, name?: string, seedStr?: string): CharacterPersonality {
    const text = `${archetype || ''} ${npcType || ''} ${name || ''} ${seedStr || ''}`.toLowerCase();
    
    // Deterministic hash to generate consistent yet unique trait distribution per NPC
    let hash = 0;
    for (let i = 0; i < text.length; i++) {
      hash = (hash * 31 + text.charCodeAt(i)) | 0;
    }
    const pseudoRand = (offset: number) => {
      const x = Math.sin(hash + offset * 13.37) * 10000;
      return x - Math.floor(x);
    };

    const isVeteran = text.includes('cựu binh') || text.includes('veteran') || text.includes('kinh nghiệm') || text.includes('squad_1') || text.includes('dẫn nhập');
    const isDoctor = text.includes('bác sĩ') || text.includes('y tế') || text.includes('doctor') || text.includes('nurse') || text.includes('y sĩ');
    const isPoliceOrSoldier = text.includes('công an') || text.includes('cảnh sát') || text.includes('lính') || text.includes('soldier') || text.includes('đặc nhiệm') || text.includes('bảo vệ');
    const isStudent = text.includes('học sinh') || text.includes('sinh viên') || text.includes('student') || text.includes('trẻ');
    const isTech = text.includes('lập trình') || text.includes('kỹ sư') || text.includes('hacker') || text.includes('it') || text.includes('công nghệ');
    const isRebelOrMerc = text.includes('sát thủ') || text.includes('tội phạm') || text.includes('xã hội đen') || text.includes('nổi loạn') || text.includes('lính đánh thuê');

    let baseKindness = 50, basePatience = 50, basePride = 50, baseTrustfulness = 50, baseSuspicion = 50;
    let baseEmpathy = 50, baseSociability = 50, baseRomanticism = 40, baseJealousy = 30, baseIndependence = 50;
    let baseGenerosity = 50, baseHonesty = 60, baseForgiveness = 50;

    if (isVeteran) {
      baseKindness = 42; basePatience = 68; basePride = 65; baseTrustfulness = 32; baseSuspicion = 75;
      baseEmpathy = 45; baseSociability = 38; baseIndependence = 80; baseHonesty = 70; baseForgiveness = 40;
    } else if (isDoctor) {
      baseKindness = 75; basePatience = 72; basePride = 48; baseTrustfulness = 58; baseSuspicion = 42;
      baseEmpathy = 82; baseSociability = 62; baseGenerosity = 70; baseHonesty = 75; baseForgiveness = 68;
    } else if (isPoliceOrSoldier) {
      baseKindness = 52; basePatience = 60; basePride = 62; baseTrustfulness = 45; baseSuspicion = 65;
      baseEmpathy = 50; baseSociability = 55; baseIndependence = 70; baseHonesty = 80; baseForgiveness = 45;
    } else if (isStudent) {
      baseKindness = 65; basePatience = 38; basePride = 42; baseTrustfulness = 68; baseSuspicion = 35;
      baseEmpathy = 65; baseSociability = 68; baseRomanticism = 60; baseIndependence = 38; baseForgiveness = 60;
    } else if (isTech) {
      baseKindness = 48; basePatience = 65; basePride = 55; baseTrustfulness = 42; baseSuspicion = 58;
      baseEmpathy = 45; baseSociability = 35; baseIndependence = 72; baseHonesty = 68; baseForgiveness = 52;
    } else if (isRebelOrMerc) {
      baseKindness = 30; basePatience = 45; basePride = 75; baseTrustfulness = 25; baseSuspicion = 85;
      baseEmpathy = 32; baseSociability = 40; baseJealousy = 55; baseIndependence = 85; baseHonesty = 40;
    }

    const clamp = (val: number) => Math.max(15, Math.min(90, Math.round(val)));

    return {
      kindness: clamp(baseKindness + (pseudoRand(1) * 24 - 12)),
      patience: clamp(basePatience + (pseudoRand(2) * 24 - 12)),
      pride: clamp(basePride + (pseudoRand(3) * 24 - 12)),
      trustfulness: clamp(baseTrustfulness + (pseudoRand(4) * 24 - 12)),
      suspicion: clamp(baseSuspicion + (pseudoRand(5) * 24 - 12)),
      empathy: clamp(baseEmpathy + (pseudoRand(6) * 24 - 12)),
      sociability: clamp(baseSociability + (pseudoRand(7) * 24 - 12)),
      romanticism: clamp(baseRomanticism + (pseudoRand(8) * 24 - 12)),
      jealousy: clamp(baseJealousy + (pseudoRand(9) * 24 - 12)),
      independence: clamp(baseIndependence + (pseudoRand(10) * 24 - 12)),
      generosity: clamp(baseGenerosity + (pseudoRand(11) * 24 - 12)),
      honesty: clamp(baseHonesty + (pseudoRand(12) * 24 - 12)),
      forgiveness: clamp(baseForgiveness + (pseudoRand(13) * 24 - 12)),
    };
  }

  public static normalizeNpcId(rawId: string, type: NpcType, worldIndex: number = 1): string {
    if (!rawId) {
      return type === 'squad_teammate' ? 'squad_1' : `world_${worldIndex}_1`;
    }
    const idStr = String(rawId).trim();

    if (type === 'squad_teammate') {
      if (idStr === 'guide' || idStr === 'guide_1' || idStr === 'squad_1') return 'squad_1';
      if (/^squad_\d+$/.test(idStr)) return idStr;
      
      const newbieMatch = idStr.match(/^newbie[_-]?(\d+)$/i);
      if (newbieMatch) {
        return `squad_${Number(newbieMatch[1]) + 1}`;
      }
      const sqMatch = idStr.match(/^sq[_-]?(\d+)$/i);
      if (sqMatch) {
        return `squad_${Number(sqMatch[1]) + 1}`;
      }
      const numMatch = idStr.match(/(\d+)/);
      if (numMatch) {
        const num = Number(numMatch[1]);
        return `squad_${num === 1 ? 2 : num}`;
      }
      return `squad_${Math.floor(Math.random() * 100) + 10}`;
    } else {
      if (/^world_\d+_\d+$/.test(idStr)) return idStr;
      const nativeMatch = idStr.match(/^(?:nat|native|world|npc)[_-]?(\d+)$/i);
      if (nativeMatch) {
        return `world_${worldIndex}_${nativeMatch[1]}`;
      }
      const numMatch = idStr.match(/(\d+)/);
      if (numMatch) {
        return `world_${worldIndex}_${numMatch[1]}`;
      }
      return `world_${worldIndex}_1`;
    }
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
}
