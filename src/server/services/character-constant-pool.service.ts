import { NPCModel, NpcCategory, isSamsaraTeamNPC, normalizeNpcCategory, isNpcDeceased } from '../../app/core/models/NPC.js';

export interface CharacterConstantPoolEntry {
  entityId: string;
  canonicalName: string;
  entityCategory: NpcCategory;
  appearanceDescriptor: string;
  knownByPlayer: boolean;
  aliases: string[];
  roleOrArchetype?: string;
}

/**
 * CharacterConstantPoolService:
 * Enforces a shared constant pool for character names and entity identifiers
 * during world generation and turn processing, ensuring NPC naming consistency
 * between the initial spawn and subsequent narrative iterations.
 */
export class CharacterConstantPoolService {
  /**
   * Builds the canonical character constant pool from the current campaign state and initial roster.
   */
  public static buildPool(campaign: any, additionalNpcs: any[] = []): CharacterConstantPoolEntry[] {
    const pool: CharacterConstantPoolEntry[] = [];
    const seenIds = new Set<string>();

    const allNpcs = [
      ...(campaign?.npcs || []),
      ...additionalNpcs,
    ];

    for (const npc of allNpcs) {
      if (!npc) continue;
      const rawId = String(npc.npcId || npc.id || npc.entityId || '').trim();
      if (!rawId || seenIds.has(rawId)) continue;
      seenIds.add(rawId);

      const category = normalizeNpcCategory(npc.category || npc.npcType);
      const isSquad = isSamsaraTeamNPC(npc);

      // Determine canonical name
      const priv = npc.privateProfile || {};
      const pub = npc.publicProfile || {};
      const rawName = String(priv.name || npc.npcName || npc.name || '').trim();
      const appearance = String(pub.appearance || npc.description || npc.appearance || 'Người sống sót').trim();

      // Determine if name has been revealed to the player
      let knownByPlayer = false;
      let canonicalName = rawName;

      if (isSquad) {
        if (rawId === 'squad_1') {
          // Guide is known or will be known during the 1-minute barrier
          knownByPlayer = rawName !== 'Cựu binh' && !rawName.startsWith('Tân binh #');
          canonicalName = rawName || 'Cựu binh';
        } else {
          knownByPlayer = !rawName.startsWith('Tân binh #') && rawName !== 'Người lạ';
          canonicalName = rawName || `Tân binh #${rawId.replace(/\D/g, '') || '1'}`;
        }
      } else {
        knownByPlayer = Boolean(npc.nameRevealed || rawName.length > 2);
        canonicalName = rawName || `NPC Bản địa [${rawId}]`;
      }

      const aliases: string[] = [canonicalName];
      if (appearance) aliases.push(appearance);
      if (npc.archetype) aliases.push(npc.archetype);

      pool.push({
        entityId: rawId,
        canonicalName,
        entityCategory: category,
        appearanceDescriptor: appearance,
        knownByPlayer,
        aliases: Array.from(new Set(aliases)),
        roleOrArchetype: npc.archetype || npc.role,
      });
    }

    return pool;
  }

  /**
   * Formats the shared constant pool into strict prompt directives for Planner and Writer.
   */
  public static formatPromptDirective(pool: CharacterConstantPoolEntry[]): string {
    if (!pool || pool.length === 0) return '';

    const lines: string[] = [
      '### BẢNG HẰNG SỐ ĐỊNH DANH THỰC THỂ & TÊN NHÂN VẬT (SHARED CONSTANT POOL):',
      '- NGUYÊN TẮC BẤT BIẾN: Toàn bộ NPC phải tuân thủ đúng định danh cố định (entityId), phân loại và tên gọi chuẩn (canonicalName) dưới đây.',
      '- TUYỆT ĐỐI CẤM tự ý sáng tác tên mới, đổi tên hoặc thay đổi định danh giữa các lượt narrative.',
      '- Nếu nhân vật chưa tự giới thiệu danh tính, chỉ dùng ĐẶC ĐIỂM DIỆN MẠO. Khi đã xưng tên, BẮT BUỘC dùng đúng CANONICAL NAME trong bảng.',
    ];

    const squadPool = pool.filter(p => p.entityCategory === 'SamsaraTeamNPC');
    const scenarioPool = pool.filter(p => p.entityCategory === 'ScenarioNPC');

    if (squadPool.length > 0) {
      lines.push('\n[THÀNH VIÊN TIỂU ĐỘI LUÂN HỒI (SamsaraTeamNPC)]:');
      for (const entry of squadPool) {
        lines.push(
          `- [${entry.entityId}] Tên chuẩn: "${entry.canonicalName}" | Nhận dạng: "${entry.appearanceDescriptor}" | Đã biết tên: ${entry.knownByPlayer ? 'RỒI' : 'CHƯA'}`
        );
      }
    }

    if (scenarioPool.length > 0) {
      lines.push('\n[NHÂN VẬT KỊCH BẢN THẾ GIỚI PHIM (ScenarioNPC)]:');
      for (const entry of scenarioPool) {
        lines.push(
          `- [${entry.entityId}] Tên canon: "${entry.canonicalName}" | Vai trò: "${entry.roleOrArchetype || 'Bản địa'}" | Nhận dạng: "${entry.appearanceDescriptor}"`
        );
      }
    }

    return lines.join('\n');
  }

  /**
   * Sanitizes a proposed entity name to prevent name drift or hallucinated renames.
   */
  public static resolveCanonicalName(
    entityId: string,
    proposedName: string,
    pool: CharacterConstantPoolEntry[]
  ): string {
    const entry = pool.find(p => p.entityId === entityId);
    if (!entry) return proposedName;

    // If already established canonical name, do not allow arbitrary shift
    if (entry.canonicalName && !entry.canonicalName.startsWith('Tân binh #') && entry.canonicalName !== 'Người lạ') {
      return entry.canonicalName;
    }

    return proposedName;
  }
}
