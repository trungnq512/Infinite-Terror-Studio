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

    const rawId = String(raw.npcId || raw.id || raw.entityId || '');

    return {
      npcId: NPCUtil.normalizeNpcId(rawId, type),
      npcName: nameVal,
      npcType: type,
      trust: parseNum(raw.trust ?? raw.NPC_Trust, 50),
      affection: parseNum(raw.affection ?? raw.NPC_Affection, 50),
      description: String(raw.description || raw.background || raw.appearance || 'Đồng đội sinh tồn.'),
      skills: parsedSkills,
      archetype: String(raw.archetype || raw.occupation || (type === 'squad_teammate' ? 'Tân binh sinh tồn' : 'Cư dân bản địa')),
      psychologicalState: String(raw.psychologicalState || 'Tỉnh táo'),
      status: (['active', 'injured', 'separated', 'deceased'].includes(raw.status) ? raw.status : 'active') as NpcStatus,
      equipment: parsedEquipment,
      role: roleVal,
      age: typeof raw.age === 'number' ? raw.age : undefined,
      lastActionSummary: raw.lastActionSummary ? String(raw.lastActionSummary) : undefined,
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

  public static isGenericCrowd(name: string): boolean {
    const n = name.trim().toLowerCase();
    if (!n) return true;

    // Extremely generic unnamed categories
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
