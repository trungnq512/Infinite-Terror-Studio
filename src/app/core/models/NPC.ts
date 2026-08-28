export type NpcType = 'squad_teammate' | 'native_npc';
export type NpcStatus = 'active' | 'injured' | 'separated' | 'deceased';

export interface NPCModel {
  npcId: string;
  npcName: string;
  npcType: NpcType;
  trust: number; // 0 - 100, used for squad teammates (Loyalty/Trust Meter)
  affection: number; // 0 - 100, used for native NPCs (Affection/Relationship Meter)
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
  public static normalizeNPC(raw: any, defaultType: NpcType = 'squad_teammate'): NPCModel {
    if (!raw || typeof raw !== 'object') {
      return {
        npcId: `npc_${Math.random().toString(36).substring(2, 9)}`,
        npcName: 'Người lạ',
        npcType: defaultType,
        trust: 50,
        affection: 50,
        description: 'Chưa có thông tin chi tiết.',
        skills: [],
        archetype: defaultType === 'squad_teammate' ? 'Tân binh' : 'Người địa phương',
        psychologicalState: 'Tỉnh táo',
        status: 'active',
        equipment: [],
      };
    }

    const type: NpcType = (raw.npcType === 'native_npc' || raw.type === 'native' || raw.kind === 'native_npc')
      ? 'native_npc'
      : (raw.npcType === 'squad_teammate' || raw.type === 'teammate' || defaultType === 'squad_teammate')
        ? 'squad_teammate'
        : defaultType;

    const parseNum = (val: any, fallback: number): number => {
      const n = Number(val);
      if (isNaN(n)) return fallback;
      return Math.max(0, Math.min(100, Math.round(n)));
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

    return {
      npcId: String(raw.npcId || raw.id || `npc_${Math.random().toString(36).substring(2, 9)}`),
      npcName: String(raw.npcName || raw.name || raw.appearance || 'Người lạ'),
      npcType: type,
      trust: parseNum(raw.trust ?? raw.NPC_Trust, 50),
      affection: parseNum(raw.affection ?? raw.NPC_Affection, 50),
      description: String(raw.description || raw.background || raw.appearance || 'Đồng đội sinh tồn.'),
      skills: parsedSkills,
      archetype: String(raw.archetype || raw.occupation || (type === 'squad_teammate' ? 'Tân binh sinh tồn' : 'Cư dân bản địa')),
      psychologicalState: String(raw.psychologicalState || 'Tỉnh táo'),
      status: (['active', 'injured', 'separated', 'deceased'].includes(raw.status) ? raw.status : 'active') as NpcStatus,
      equipment: parsedEquipment,
      role: raw.role || raw.occupation || '',
      age: typeof raw.age === 'number' ? raw.age : undefined,
      lastActionSummary: raw.lastActionSummary ? String(raw.lastActionSummary) : undefined,
    };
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

  public static getAffectionStatus(affection: number): { label: string; colorClass: string; barClass: string } {
    const val = Math.max(0, Math.min(100, affection));
    if (val < 25) {
      return { label: 'Ách Cảm / Địch Ý', colorClass: 'text-red-400', barClass: 'bg-red-500' };
    }
    if (val < 50) {
      return { label: 'Xa Lạ / Lạnh Nhạt', colorClass: 'text-amber-400', barClass: 'bg-amber-500' };
    }
    if (val < 75) {
      return { label: 'Thiện Cảm / Thân Thiện', colorClass: 'text-sky-400', barClass: 'bg-sky-500' };
    }
    return { label: 'Tác Chiến / Đồng Minh Khăng Khít', colorClass: 'text-emerald-400', barClass: 'bg-emerald-500' };
  }
}
