export type SkillCategory = 'active' | 'passive' | 'buff_debuff';
export type SkillRarity = 'F' | 'E' | 'D' | 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS';
export type SkillAction = 'add' | 'update' | 'remove' | 'validate';

export * from '../skill-engine/models/skill-engine.models.js';
export * from '../skill-engine/skill-engine.service.js';
export * from '../skill-engine/strategies/inference-handler.strategy.js';

export interface SkillModel {
  id?: string;
  name: string;
  description: string;
  category?: SkillCategory;
  rarity?: SkillRarity;
  level?: number;
  unlockRequirement?: string;
  tags?: string[];
  action?: SkillAction;
}

export interface SkillStateChange {
  action: SkillAction;
  skill: SkillModel;
  reason?: string;
}

export class SkillUtil {
  /**
   * Validates a skill object structure.
   */
  public static validateSkill(skill: Partial<SkillModel>): skill is SkillModel {
    if (!skill || typeof skill !== 'object') return false;
    if (typeof skill.name !== 'string' || skill.name.trim().length === 0) return false;
    if (typeof skill.description !== 'string' || skill.description.trim().length === 0) return false;
    return true;
  }

  /**
   * Normalizes a raw skill returned by AI.
   */
  public static normalizeSkill(raw: any, defaultAction: SkillAction = 'add'): SkillModel {
    const name = String(raw?.name || raw?.title || raw?.skillName || 'Kỹ năng mới').trim();
    const description = String(raw?.description || raw?.desc || raw?.detail || 'Kỹ năng chưa có mô tả').trim();

    let category: SkillCategory = 'passive';
    if (raw?.category === 'active' || raw?.category === 'buff_debuff') {
      category = raw.category;
    } else if (typeof raw?.category === 'string') {
      const lowerCat = raw.category.toLowerCase();
      if (lowerCat.includes('chủ động') || lowerCat.includes('kích hoạt') || lowerCat.includes('active')) {
        category = 'active';
      } else if (lowerCat.includes('bổ trợ') || lowerCat.includes('buff') || lowerCat.includes('debuff')) {
        category = 'buff_debuff';
      }
    }

    let rarity: SkillRarity = 'D';
    const validRarities: SkillRarity[] = ['F', 'E', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];
    if (raw?.rarity && validRarities.includes(raw.rarity)) {
      rarity = raw.rarity;
    }

    let action: SkillAction = defaultAction;
    const rawAction = String(raw?.action || '').toLowerCase();
    if (['add', 'update', 'remove', 'validate'].includes(rawAction)) {
      action = rawAction as SkillAction;
    }

    return {
      id: raw?.id || `skill_${name.toLowerCase().replace(/[^a-z0-9_]/g, '_')}`,
      name,
      description,
      category,
      rarity,
      level: typeof raw?.level === 'number' ? raw.level : 1,
      unlockRequirement: raw?.unlockRequirement || raw?.requirement || '',
      tags: Array.isArray(raw?.tags) ? raw.tags : [],
      action,
    };
  }

  /**
   * Parses an array of skill changes from AI response (e.g., from statePatch.skills or discoveredCodex with kind 'skill').
   */
  public static parseSkillChanges(rawSkillsList: any[]): SkillStateChange[] {
    if (!Array.isArray(rawSkillsList)) return [];

    const changes: SkillStateChange[] = [];
    for (const item of rawSkillsList) {
      if (!item) continue;
      const normalized = this.normalizeSkill(item);
      changes.push({
        action: normalized.action || 'add',
        skill: normalized,
        reason: item?.reason || item?.changeReason || undefined,
      });
    }
    return changes;
  }

  /**
   * Applies skill changes (add, update, remove, validate) to an existing list of skills.
   */
  public static applySkillChanges(existingSkills: SkillModel[], changes: SkillStateChange[]): SkillModel[] {
    const resultMap = new Map<string, SkillModel>();

    for (const s of existingSkills) {
      const key = s.name.trim().toLowerCase();
      resultMap.set(key, { ...s });
    }

    for (const change of changes) {
      const key = change.skill.name.trim().toLowerCase();
      switch (change.action) {
        case 'add':
        case 'validate':
          if (!resultMap.has(key)) {
            resultMap.set(key, change.skill);
          } else {
            // Update existing with new fields if present
            const existing = resultMap.get(key)!;
            resultMap.set(key, {
              ...existing,
              description: change.skill.description || existing.description,
              category: change.skill.category || existing.category,
              rarity: change.skill.rarity || existing.rarity,
              level: change.skill.level || existing.level,
            });
          }
          break;
        case 'update':
          if (resultMap.has(key)) {
            const existing = resultMap.get(key)!;
            resultMap.set(key, {
              ...existing,
              ...change.skill,
            });
          } else {
            resultMap.set(key, change.skill);
          }
          break;
        case 'remove':
          resultMap.delete(key);
          break;
      }
    }

    return Array.from(resultMap.values());
  }
}
