/**
 * Skill & Status Hierarchy & Stacking Utility
 * Handles:
 * 1. Skill Stacking & Child Hierarchy (Parent skill consolidates child skills)
 * 2. Progression & Upgradation (Upgraded skills replace older tiers, recording progression history)
 * 3. Status Stacking & Stage Evolution (Stages and multiple instances stacked cleanly)
 */

export interface SkillProgressionStep {
  id: string;
  name: string;
  level?: string | number;
  stage?: string | number;
  description?: string;
  isCurrent?: boolean;
}

export interface ConsolidatedSkill {
  id: string;
  name: string;
  title?: string;
  description: string;
  kind: string;
  tags: string[];
  activationType: 'active' | 'passive';
  rarity?: string;
  level?: string | number;
  stage?: string | number;
  stackCount?: number;
  isUpgraded?: boolean;
  originType?: 'talent' | 'shop_purchase' | 'self_created' | 'gene_lock';
  isSelfCreated?: boolean;
  derivedFromAbility?: { id: string; name: string };
  parentSkillId?: string;
  children: ConsolidatedSkill[];
  progressionHistory: SkillProgressionStep[];
  [key: string]: any;
}

export interface ConsolidatedStatus {
  id: string;
  name: string;
  description: string;
  kind: string;
  tags: string[];
  severity?: 'positive' | 'negative' | 'neutral' | 'foundation';
  category?: string;
  level?: string | number;
  stage?: string | number;
  stackCount: number;
  duration?: string;
  durationKind?: 'temporary' | 'continuous' | 'permanent';
  durationLabel?: string;
  icon?: string;
  subStatuses: ConsolidatedStatus[];
  progressionHistory: SkillProgressionStep[];
  [key: string]: any;
}

export class SkillStatusHierarchyUtil {
  /**
   * Processes a raw array of skills:
   * - Identifies progressions/upgrades (e.g., upgradesFrom, level/tier evolution)
   * - Groups child skills under their respective parent skills
   * - Returns a clean list of top-level active consolidated skills
   */
  static processSkills(rawSkills: any[]): ConsolidatedSkill[] {
    if (!rawSkills || !Array.isArray(rawSkills) || rawSkills.length === 0) {
      return [];
    }

    // Step 1: Normalize each skill
    const normalized: ConsolidatedSkill[] = rawSkills.map(s => {
      const rawLevel = s.level ?? this.extractLevelOrTier(s.name, s.title, s.description);
      const rawStage = s.stage ?? this.extractStage(s.name, s.title, s.description);
      const activationType: 'active' | 'passive' = 
        s.activationType || 
        (s.description?.toLowerCase().includes('bị động') || s.description?.toLowerCase().includes('nội tại') || s.category === 'passive' ? 'passive' : 'active');
      const tags = Array.isArray(s.tags) ? [...s.tags] : [];
      const isSelfCreated = Boolean(
        s.isSelfCreated === true ||
        s.originType === 'self_created' ||
        tags.some((t: string) => ['self_created', 'self-created', 'tự-sáng-tạo', 'tự sáng tạo'].includes(String(t || '').toLowerCase()))
      );
      const originType: ConsolidatedSkill['originType'] = s.originType || (isSelfCreated ? 'self_created' : undefined);
      const derivedFromAbility = (s.derivedFromAbility && s.derivedFromAbility.name)
        ? { id: String(s.derivedFromAbility.id || ''), name: String(s.derivedFromAbility.name) }
        : ((s.derivedFromAbilityName || s.derivedFromAbilityId)
          ? { id: String(s.derivedFromAbilityId || ''), name: String(s.derivedFromAbilityName || '') }
          : undefined);

      return {
        ...s,
        id: s.id || `skill_${this.slugify(s.name || s.title || 'skill')}`,
        name: s.name || s.title || 'Kỹ năng',
        title: s.title || s.name || 'Kỹ năng',
        description: s.description || 'Kỹ năng đặc biệt.',
        kind: 'skill',
        tags,
        activationType,
        level: rawLevel,
        stage: rawStage,
        stackCount: s.stackCount || s.stacks || 1,
        ...(originType ? { originType } : {}),
        ...(isSelfCreated ? { isSelfCreated: true } : {}),
        ...(derivedFromAbility ? { derivedFromAbility } : {}),
        children: [],
        progressionHistory: []
      };
    });

    // Step 2: Handle Upgrades / Progression Replacement
    // If Skill B upgradesFrom Skill A, or Skill B has the same core base identity with higher tier
    const replacedSkillIds = new Set<string>();

    for (const skill of normalized) {
      const parentUpgradeId = skill.upgradesFrom || skill.replacesSkillId || skill.replacesId;
      if (parentUpgradeId) {
        replacedSkillIds.add(parentUpgradeId);
      }
    }

    // Find skills with common root names (e.g. "Bắn Súng Sơ Cấp" vs "Bắn Súng Trung Cấp")
    const familyGroups = new Map<string, ConsolidatedSkill[]>();
    for (const skill of normalized) {
      const rootKey = this.extractSkillRootKey(skill.name);
      if (!familyGroups.has(rootKey)) {
        familyGroups.set(rootKey, []);
      }
      familyGroups.get(rootKey)!.push(skill);
    }

    // Process evolution within family groups
    const consolidatedList: ConsolidatedSkill[] = [];

    for (const [_rootKey, group] of familyGroups.entries()) {
      if (group.length === 1) {
        consolidatedList.push(group[0]);
        continue;
      }

      // Check if they form a tier progression
      const hasTiers = group.some(s => s.level !== undefined || s.stage !== undefined || this.hasTierKeywords(s.name));
      if (hasTiers) {
        // Sort by tier ascending so the highest tier is last
        group.sort((a, b) => this.getTierScore(a) - this.getTierScore(b));
        const highestSkill = group[group.length - 1];
        highestSkill.isUpgraded = true;

        // Build progression history
        highestSkill.progressionHistory = group.map((s, idx) => ({
          id: s.id,
          name: s.name,
          level: s.level,
          stage: s.stage,
          description: s.description,
          isCurrent: idx === group.length - 1
        }));

        // Mark earlier versions as replaced
        for (let i = 0; i < group.length - 1; i++) {
          replacedSkillIds.add(group[i].id);
        }

        consolidatedList.push(highestSkill);
      } else {
        // Not tiers, but related sub-skills: self-created skills ALWAYS remain independent top-level cards!
        const selfCreatedGroup = group.filter(s => s.isSelfCreated || s.originType === 'self_created');
        const regularGroup = group.filter(s => !s.isSelfCreated && s.originType !== 'self_created');

        if (regularGroup.length > 0) {
          const parentCandidate = regularGroup.find(s => !s.parentSkillId && !s.parentId) || regularGroup[0];
          const children = regularGroup.filter(s => s !== parentCandidate);
          parentCandidate.children.push(...children);
          for (const child of children) {
            replacedSkillIds.add(child.id);
          }
          consolidatedList.push(parentCandidate);
        }

        for (const sc of selfCreatedGroup) {
          consolidatedList.push(sc);
        }
      }
    }

    // Filter out replaced items
    const remaining = consolidatedList.filter(s => !replacedSkillIds.has(s.id));

    // Step 3: Handle explicit parentSkillId hierarchy (never fold self-created skills into children)
    const finalSkills: ConsolidatedSkill[] = [];
    const skillLookup = new Map<string, ConsolidatedSkill>();
    for (const skill of remaining) {
      skillLookup.set(skill.id, skill);
    }

    for (const skill of remaining) {
      const parentId = skill.parentSkillId || skill.parentId;
      const isSelfCreated = Boolean(skill.isSelfCreated || skill.originType === 'self_created');
      if (isSelfCreated) {
        if (!skill.derivedFromAbility && parentId && skillLookup.has(parentId)) {
          const parent = skillLookup.get(parentId)!;
          skill.derivedFromAbility = { id: parent.id, name: parent.title || parent.name };
        }
        finalSkills.push(skill);
        continue;
      }

      if (parentId && skillLookup.has(parentId) && parentId !== skill.id) {
        const parent = skillLookup.get(parentId)!;
        if (!parent.children.some(c => c.id === skill.id)) {
          parent.children.push(skill);
        }
      } else {
        finalSkills.push(skill);
      }
    }

    return finalSkills;
  }

  /**
   * Processes raw status effects:
   * - Consolidates duplicate / stacking statuses (stackCount: 2, 3...)
   * - Evolves stages (e.g. T-Virus stage 1 -> stage 2)
   * - Groups sub-conditions under primary status
   */
  static processStatuses(rawStatuses: any[]): ConsolidatedStatus[] {
    if (!rawStatuses || !Array.isArray(rawStatuses) || rawStatuses.length === 0) {
      return [];
    }

    const normalized: ConsolidatedStatus[] = rawStatuses.map(s => {
      // Handle string-only legacy statuses gracefully
      const rawObj = typeof s === 'string' ? { name: s, description: 'Hiệu ứng trạng thái.' } : s;
      const severity: 'positive' | 'negative' | 'neutral' | 'foundation' = 
        rawObj.severity || (rawObj.category === 'foundation' ? 'foundation' : (rawObj.tags?.includes('buff') ? 'positive' : 'negative'));
      
      const rawStage = rawObj.stage ?? this.extractStage(rawObj.name, rawObj.title, rawObj.description);
      const rawLevel = rawObj.level ?? this.extractLevelOrTier(rawObj.name, rawObj.title, rawObj.description);
      const durationInfo = this.extractDurationKindAndLabel(rawObj.duration, severity, rawObj.name, rawObj.description);

      return {
        ...rawObj,
        id: rawObj.id || `status_${this.slugify(rawObj.name || 'status')}`,
        name: rawObj.name || 'Trạng thái',
        description: rawObj.description || 'Hiệu ứng đang tác động lên cơ thể.',
        kind: 'status',
        tags: Array.isArray(rawObj.tags) ? [...rawObj.tags] : [],
        severity,
        category: rawObj.category || (severity === 'negative' ? 'debuff' : 'buff'),
        level: rawLevel,
        stage: rawStage,
        stackCount: rawObj.stackCount || rawObj.stacks || 1,
        duration: durationInfo.label,
        durationKind: durationInfo.kind,
        durationLabel: durationInfo.label,
        icon: rawObj.icon,
        parentStatusId: rawObj.parentStatusId || rawObj.parentId,
        subStatuses: [],
        progressionHistory: []
      };
    });

    // Step 1: Check for explicit parentStatusId relations
    const replacedStatusIds = new Set<string>();

    for (const status of normalized) {
      const parentUpgradeId = status.upgradesFrom || status.replacesStatusId || status.replacesId;
      if (parentUpgradeId) {
        replacedStatusIds.add(parentUpgradeId);
      }
    }

    // Step 2: Group by base root name (e.g. "Suy yếu" / "Weakened", "Chảy máu" / "Bleeding", "Trúng độc" / "Poisoned")
    const familyGroups = new Map<string, ConsolidatedStatus[]>();
    for (const status of normalized) {
      const rootKey = this.extractStatusRootKey(status.name);
      if (!familyGroups.has(rootKey)) {
        familyGroups.set(rootKey, []);
      }
      familyGroups.get(rootKey)!.push(status);
    }

    const consolidatedList: ConsolidatedStatus[] = [];

    for (const [_rootKey, group] of familyGroups.entries()) {
      if (group.length === 1) {
        consolidatedList.push(group[0]);
        continue;
      }

      // Check if they form a tier progression (e.g., Weakened I -> Weakened II)
      const hasTiers = group.some(s => s.level !== undefined || s.stage !== undefined || this.hasTierKeywords(s.name));
      if (hasTiers) {
        // Sort by tier ascending
        group.sort((a, b) => this.getTierScore(a) - this.getTierScore(b));
        const highestStatus = group[group.length - 1];

        // Combine stack counts if applicable
        const totalStacks = group.reduce((sum, item) => sum + (item.stackCount || 1), 0);
        highestStatus.stackCount = totalStacks > group.length ? totalStacks : (highestStatus.stackCount || 1);

        // Build progression history
        highestStatus.progressionHistory = group.map((s, idx) => ({
          id: s.id,
          name: s.name,
          level: s.level,
          stage: s.stage,
          description: s.description,
          isCurrent: idx === group.length - 1
        }));

        // Collect all distinct sub-effects or notes from earlier tiers as sub-statuses
        for (let i = 0; i < group.length - 1; i++) {
          replacedStatusIds.add(group[i].id);
          highestStatus.subStatuses.push(group[i]);
        }

        consolidatedList.push(highestStatus);
      } else {
        // Same root, group as parent with sub-effects or stacked instances
        const parentCandidate = group.find(s => !s.parentStatusId && !s.parentId) || group[0];
        const subItems = group.filter(s => s !== parentCandidate);
        parentCandidate.subStatuses.push(...subItems);
        parentCandidate.stackCount = group.reduce((sum, item) => sum + (item.stackCount || 1), 0);
        for (const item of subItems) {
          replacedStatusIds.add(item.id);
        }
        consolidatedList.push(parentCandidate);
      }
    }

    // Filter out replaced items
    const remaining = consolidatedList.filter(s => !replacedStatusIds.has(s.id));

    // Step 3: Handle explicit parentStatusId hierarchy
    const finalStatuses: ConsolidatedStatus[] = [];
    const statusLookup = new Map<string, ConsolidatedStatus>();
    for (const st of remaining) {
      statusLookup.set(st.id, st);
    }

    for (const st of remaining) {
      const parentId = st.parentStatusId || st.parentId;
      if (parentId && statusLookup.has(parentId) && parentId !== st.id) {
        const parent = statusLookup.get(parentId)!;
        if (!parent.subStatuses.some(c => c.id === st.id)) {
          parent.subStatuses.push(st);
        }
      } else {
        finalStatuses.push(st);
      }
    }

    return finalStatuses;
  }

  // --- Helper Extraction Methods ---

  private static slugify(text: string): string {
    return text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
  }

  private static extractSkillRootKey(name: string): string {
    return name
      .toLowerCase()
      .replace(/\b(sơ cấp|trung cấp|cao cấp|bậc thầy|đỉnh phong|cấp \d+|giai đoạn \d+|tier \d+|level \d+|lv\.\d+|i{1,4}|v|vi|vii|viii|ix|x)\b/gi, '')
      .replace(/[()\[\]\-–—:]/g, ' ')
      .trim();
  }

  private static extractStatusRootKey(name: string): string {
    return name
      .toLowerCase()
      .replace(/\b(giai đoạn \d+|cấp \d+|độ \d+|nhẹ|nặng|nghiêm trọng|cực độ|stage \d+|level \d+|tier \d+|i{1,4}|v|vi|vii|viii|ix|x)\b/gi, '')
      .replace(/[()\[\]\-–—:]/g, ' ')
      .trim();
  }

  private static extractLevelOrTier(name?: string, title?: string, desc?: string): string | number | undefined {
    const combined = `${name || ''} ${title || ''} ${desc || ''}`;
    // Match Roman numerals (e.g. Weakened II, Suy Yếu III)
    const romanMatch = combined.match(/\b(?:cấp|level|lv\.?|tier|độ|rank)?\s*([IVXLCDM]+)\b/i);
    if (romanMatch && ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'].includes(romanMatch[1].toUpperCase())) {
      return romanMatch[1].toUpperCase();
    }

    const match = combined.match(/\b(?:cấp|level|lv\.?|tier|độ)\s*([0-9]+|[A-SSS]+)\b/i);
    if (match) return match[1].toUpperCase();

    if (combined.match(/đỉnh phong|tối thượng|bậc thầy|chuyên gia/i)) return 'Thượng Thừa';
    if (combined.match(/cao cấp|nghiêm trọng|cực độ/i)) return 'Cao Cấp';
    if (combined.match(/trung cấp|vừa phải|trung bình/i)) return 'Trung Cấp';
    if (combined.match(/sơ cấp|nhẹ/i)) return 'Sơ Cấp';
    return undefined;
  }

  private static extractStage(name?: string, title?: string, desc?: string): string | number | undefined {
    const combined = `${name || ''} ${title || ''} ${desc || ''}`;
    const match = combined.match(/\b(?:giai đoạn|stage|phase)\s*([0-9IVX]+)\b/i);
    return match ? match[1].toUpperCase() : undefined;
  }

  private static hasTierKeywords(name: string): boolean {
    return /\b(sơ cấp|trung cấp|cao cấp|bậc thầy|cấp \d+|giai đoạn \d+|level \d+|tier \d+|độ \d+|[I|II|III|IV|V|VI|VII|VIII|IX|X])\b/i.test(name);
  }

  private static getTierScore(item: any): number {
    const text = `${item.name || ''} ${item.level || ''} ${item.stage || ''}`.toLowerCase();
    if (text.includes('v') || text.includes('cấp 5') || text.includes('giai đoạn 5')) return 5;
    if (text.includes('iv') || text.includes('đỉnh phong') || text.includes('tối thượng') || text.includes('bậc thầy') || text.includes('cấp 4') || text.includes('giai đoạn 4')) return 4;
    if (text.includes('iii') || text.includes('cao cấp') || text.includes('cấp 3') || text.includes('giai đoạn 3')) return 3;
    if (text.includes('ii') || text.includes('trung cấp') || text.includes('cấp 2') || text.includes('giai đoạn 2')) return 2;
    if (text.includes('i') || text.includes('sơ cấp') || text.includes('cấp 1') || text.includes('giai đoạn 1')) return 1;
    return 0;
  }

  private static extractDurationKindAndLabel(
    rawDuration?: string,
    severity?: string,
    name?: string,
    desc?: string
  ): { kind: 'temporary' | 'continuous' | 'permanent'; label: string } {
    const combined = `${rawDuration || ''} ${name || ''} ${desc || ''}`.toLowerCase();

    // 1. Permanent / Foundation
    if (severity === 'foundation' || combined.includes('vĩnh viễn') || combined.includes('permanent') || combined.includes('nền tảng') || combined.includes('cốt lõi')) {
      return {
        kind: 'permanent',
        label: rawDuration || 'Vĩnh viễn (Nền tảng)'
      };
    }

    // 2. Temporary / Expiring (Specific turn/minute/hour count or explicit temporary marker)
    const turnMatch = combined.match(/(\d+)\s*(?:lượt|turn|hiệp|vòng)/i);
    if (turnMatch) {
      return {
        kind: 'temporary',
        label: rawDuration || `${turnMatch[1]} lượt`
      };
    }

    const timeMatch = combined.match(/(\d+)\s*(?:phút|giây|giờ|min|sec|hour)/i);
    if (timeMatch) {
      return {
        kind: 'temporary',
        label: rawDuration || `${timeMatch[0]}`
      };
    }

    if (combined.includes('tạm thời') || combined.includes('hạn chế') || combined.includes('ngắn hạn') || combined.includes('trong chốc lát')) {
      return {
        kind: 'temporary',
        label: rawDuration || 'Tạm thời'
      };
    }

    // 3. Continuous / Untreated (Injuries, poisons, chronic debuffs)
    if (severity === 'negative' || combined.includes('chảy máu') || combined.includes('trúng độc') || combined.includes('nhiễm') || combined.includes('thương') || combined.includes('gãy') || combined.includes('suy yếu')) {
      return {
        kind: 'continuous',
        label: rawDuration || 'Liên tục (Chờ cứu chữa)'
      };
    }

    return {
      kind: 'continuous',
      label: rawDuration || 'Đang diễn ra'
    };
  }
}
