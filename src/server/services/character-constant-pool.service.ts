import { NpcCategory, isSamsaraTeamNPC, normalizeNpcCategory } from '../../app/core/models/NPC.js';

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

      const priv = npc.privateProfile || {};
      const pub = npc.publicProfile || {};
      const candidatePrivName = String(priv.name || '').trim();
      const candidateNpcName = String(npc.npcName || npc.name || '').trim();
      const canonicalName = candidatePrivName || candidateNpcName;
      if (!canonicalName) continue;

      const appearance = String(pub.appearance || npc.description || npc.appearance || '').trim();
      const knownByPlayer = isSquad ? true : Boolean(npc.nameRevealed || canonicalName.length > 2);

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
      '- NGUYÊN TẮC BẤT BIẾN: Toàn bộ NPC phải tuân thủ đúng định danh cố định (entityId), phân loại và họ tên thật chuẩn (canonicalName) dưới đây.',
      '- TUYỆT ĐỐI CẤM dùng các danh xưng vai trò như "Cựu binh", "Người dẫn đường", "Tân binh" làm tên riêng khi nhân vật tự giới thiệu (ví dụ: CẤM viết "Tôi tên là Cựu binh"). Khi xưng danh, BẮT BUỘC dùng đúng HỌ TÊN THẬT trong bảng.',
    ];

    const squadPool = pool.filter(p => p.entityCategory === 'SamsaraTeamNPC');
    const scenarioPool = pool.filter(p => p.entityCategory === 'ScenarioNPC');

    if (squadPool.length > 0) {
      lines.push('\n[THÀNH VIÊN TIỂU ĐỘI LUÂN HỒI (SamsaraTeamNPC)]:');
      for (const entry of squadPool) {
        lines.push(
          `- [${entry.entityId}] Họ tên thật chuẩn: "${entry.canonicalName}" | Vai trò: "${entry.roleOrArchetype || ''}" | Nhận dạng: "${entry.appearanceDescriptor}"`
        );
      }
    }

    if (scenarioPool.length > 0) {
      lines.push('\n[NHÂN VẬT KỊCH BẢN THẾ GIỚI PHIM (ScenarioNPC)]:');
      for (const entry of scenarioPool) {
        lines.push(
          `- [${entry.entityId}] Tên canon: "${entry.canonicalName}" | Vai trò: "${entry.roleOrArchetype || ''}" | Nhận dạng: "${entry.appearanceDescriptor}"`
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
    if (entry && entry.canonicalName) {
      return entry.canonicalName;
    }
    return proposedName;
  }
}
