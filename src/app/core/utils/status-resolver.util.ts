import { 
  StatusRegistryEntity, 
  ActiveStatusInstance, 
  BaseRegistryEntity 
} from '../domain/entity-registry.models.js';

export interface StatusResolutionResult {
  finalStatuses: any[];
  removedStatusIds: string[];
  addedStatusIds: string[];
  notifications: string[];
}

export class StatusResolverUtil {
  /**
   * Resolves conflicts between existing and new statuses based on registry rules.
   * e.g. Automatically clearing 'Clear Mind' if a control debuff is applied without sufficient stats.
   */
  public static resolve(
    existingStatuses: any[],
    incomingStatuses: any[],
    attributes: Record<string, any>,
    registry: (id: string) => StatusRegistryEntity | undefined,
    currentEventSeq: number
  ): StatusResolutionResult {
    const finalStatuses = [...existingStatuses];
    const removedStatusIds: string[] = [];
    const addedStatusIds: string[] = [];
    const notifications: string[] = [];

    for (const incoming of incomingStatuses) {
      const incomingMeta = registry(incoming.statusId) || registry(incoming.id);
      
      if (!incomingMeta) {
        finalStatuses.push(incoming);
        continue;
      }

      let canApply = true;

      // 1. Check for conflicts with existing statuses
      for (let i = finalStatuses.length - 1; i >= 0; i--) {
        const existing = finalStatuses[i];
        const existingMeta = registry(existing.statusId) || registry(existing.id);

        if (!existingMeta) continue;

        // Check if incoming debuff overrides existing buff
        if (incomingMeta.category === 'debuff' && existingMeta.category === 'buff') {
          if (incomingMeta.conflictsWithStatusIds?.includes(existingMeta.id) || 
              existingMeta.conflictsWithStatusIds?.includes(incomingMeta.id)) {
            
            // Check stat requirements to resist
            const reqs = existingMeta.statRequirementsToResist;
            let resisted = false;
            
            if (reqs) {
              resisted = true;
              if (reqs.mentalForce && (attributes.mentalForce?.current || 0) < reqs.mentalForce) resisted = false;
              if (reqs.intelligence && (attributes.intelligence?.current || 0) < reqs.intelligence) resisted = false;
              if (reqs.cellVitality && (attributes.cellVitality?.current || 0) < reqs.cellVitality) resisted = false;
            }

            if (!resisted) {
              // Override happens
              removedStatusIds.push(existingMeta.id);
              finalStatuses.splice(i, 1);
              notifications.push(`⚠️ [XUNG ĐỘT TRẠNG THÁI] ${incomingMeta.name} đã phá vỡ hiệu ứng ${existingMeta.name} do chỉ số của bạn không đủ để kháng cự.`);
              
              // If override results in a new status (e.g. Dizzy)
              if (existingMeta.resultStatusIfOverriddenId) {
                const resultMeta = registry(existingMeta.resultStatusIfOverriddenId);
                if (resultMeta) {
                  const resultInstance = {
                    id: `${resultMeta.id}_${currentEventSeq}`,
                    statusId: resultMeta.id,
                    name: resultMeta.name,
                    description: resultMeta.description,
                    kind: 'status',
                    severity: resultMeta.category === 'debuff' ? 'negative' : 'positive',
                    sourceEventSeq: currentEventSeq
                  };
                  finalStatuses.push(resultInstance);
                  addedStatusIds.push(resultMeta.id);
                }
              }
            } else {
              // Resisted!
              canApply = false;
              notifications.push(`🛡️ [KHÁNG CỰ] Trạng thái ${existingMeta.name} đã giúp bạn ngăn chặn hiệu ứng ${incomingMeta.name}.`);
            }
          }
        }

        // Check if incoming buff clears existing debuffs
        if (incomingMeta.category === 'buff' && existingMeta.category === 'debuff') {
          if (incomingMeta.clearsStatusIds?.includes(existingMeta.id)) {
            removedStatusIds.push(existingMeta.id);
            finalStatuses.splice(i, 1);
            notifications.push(`✨ [HÓA GIẢI] ${incomingMeta.name} đã loại bỏ trạng thái tiêu cực ${existingMeta.name}.`);
          }
        }
      }

      if (canApply) {
        // Prevent duplicates and resolve progression/stacking
        let resolved = false;
        for (let i = finalStatuses.length - 1; i >= 0; i--) {
          const existing = finalStatuses[i];
          const existingName = existing.name || '';
          const incomingName = incomingMeta.name || incoming.name || '';
          
          if (StatusResolverUtil.isProgressionUpgrade(existingName, incomingName)) {
            const { keep } = StatusResolverUtil.resolveProgression(existing, {
              ...incoming,
              statusId: incomingMeta.id,
              name: incomingMeta.name,
              description: incomingMeta.description,
              kind: 'status',
              severity: incomingMeta.category === 'debuff' ? 'negative' : 'positive',
              sourceEventSeq: currentEventSeq,
              durationTurns: incoming.durationTurns || incomingMeta.defaultDurationTurns || null
            });
            
            if (keep === existing) {
              // Existing status is the better one, discard incoming
              resolved = true;
              break;
            } else {
              // Incoming is the upgrade, replace existing
              removedStatusIds.push(existing.statusId || existing.id);
              finalStatuses.splice(i, 1, keep);
              addedStatusIds.push(incomingMeta.id);
              notifications.push(`⚡ [NÂNG CẤP TRẠNG THÁI] Trạng thái ${existingName} đã được nâng cấp/thay thế bằng ${incomingName}.`);
              resolved = true;
              break;
            }
          }
        }

        if (!resolved) {
          finalStatuses.push({
            ...incoming,
            statusId: incomingMeta.id,
            name: incomingMeta.name,
            description: incomingMeta.description,
            kind: 'status',
            severity: incomingMeta.category === 'debuff' ? 'negative' : 'positive',
            sourceEventSeq: currentEventSeq,
            durationTurns: incoming.durationTurns || incomingMeta.defaultDurationTurns || null
          });
          addedStatusIds.push(incomingMeta.id);
        }
      }
    }

    return {
      finalStatuses,
      removedStatusIds,
      addedStatusIds,
      notifications
    };
  }

  public static getBaseNameAndLevel(name: string): { base: string; level: number } {
    const normalized = name.toLowerCase().trim();
    
    // Roman numeral suffixes: bậc I, bậc II...
    const romanMap: Record<string, number> = { i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8, ix: 9, x: 10 };
    const romanRegex = /\s+(bậc\s+)?(ix|iv|v?i{0,3})$/i;
    const romanMatch = normalized.match(romanRegex);
    if (romanMatch) {
      const roman = romanMatch[2].toLowerCase();
      if (romanMap[roman] !== undefined) {
        const base = normalized.replace(romanRegex, '').trim();
        return { base, level: romanMap[roman] };
      }
    }

    // Stage level words
    const stageMap: Record<string, number> = {
      'sơ cấp': 1, 'sơ giai': 1,
      'trung cấp': 2, 'trung giai': 2,
      'cao cấp': 3, 'cao giai': 3,
      'thần cấp': 4, 'thánh cấp': 5
    };
    for (const [stage, lvl] of Object.entries(stageMap)) {
      if (normalized.endsWith(' ' + stage)) {
        const base = normalized.substring(0, normalized.length - stage.length - 1).trim();
        return { base, level: lvl };
      }
    }

    // Numbers: Cấp 1, Cấp 2, Level 1...
    const numRegex = /\s+(cấp|level|lv\.?|huyết\s+thống\s+cấp)?\s*(\d+)$/i;
    const numMatch = normalized.match(numRegex);
    if (numMatch) {
      const level = parseInt(numMatch[2], 10);
      const base = normalized.replace(numRegex, '').trim();
      return { base, level };
    }

    return { base: normalized, level: 0 };
  }

  public static isProgressionUpgrade(nameA: string, nameB: string): boolean {
    const normA = nameA.toLowerCase().trim();
    const normB = nameB.toLowerCase().trim();
    if (normA === normB) return true;

    const infoA = StatusResolverUtil.getBaseNameAndLevel(normA);
    const infoB = StatusResolverUtil.getBaseNameAndLevel(normB);

    if (infoA.base && infoB.base && infoA.base === infoB.base) {
      return true;
    }

    // Substring upgrades, e.g. "Sức mạnh" vs "Sức mạnh cường hóa"
    const upgradeKeywords = ['cường hóa', 'cực hạn', 'thức tỉnh', 'hoàn mỹ', 'nâng cấp', 'vô hạn', 'tiến hóa'];
    for (const keyword of upgradeKeywords) {
      if (normA + ' ' + keyword === normB || normB + ' ' + keyword === normA) {
        return true;
      }
    }

    return false;
  }

  public static resolveProgression(oldEntry: any, newEntry: any): { keep: any; discard: any } {
    const nameOld = oldEntry.name || '';
    const nameNew = newEntry.name || '';
    const normOld = nameOld.toLowerCase().trim();
    const normNew = nameNew.toLowerCase().trim();

    const infoOld = StatusResolverUtil.getBaseNameAndLevel(nameOld);
    const infoNew = StatusResolverUtil.getBaseNameAndLevel(nameNew);

    if (infoOld.base === infoNew.base) {
      if (infoNew.level >= infoOld.level) {
        return { keep: newEntry, discard: oldEntry };
      } else {
        return { keep: oldEntry, discard: newEntry };
      }
    }

    if (normNew.includes(normOld) && normNew.length > normOld.length) {
      return { keep: newEntry, discard: oldEntry };
    }
    if (normOld.includes(normNew) && normOld.length > normNew.length) {
      return { keep: oldEntry, discard: newEntry };
    }

    return { keep: newEntry, discard: oldEntry };
  }

  /**
   * Decrements duration for all turn-based statuses.
   * Returns updated statuses and notifications for expired ones.
   */
  public static tick(statuses: any[]): { updatedStatuses: any[], expiredNotifications: string[] } {
    const updatedStatuses: any[] = [];
    const expiredNotifications: string[] = [];

    for (const s of statuses) {
      if (s.durationTurns === null || s.durationTurns === undefined) {
        updatedStatuses.push(s);
        continue;
      }

      const nextDuration = s.durationTurns - 1;
      if (nextDuration > 0) {
        updatedStatuses.push({
          ...s,
          durationTurns: nextDuration
        });
      } else {
        expiredNotifications.push(`⌛ [HẾT HẠN] Trạng thái ${s.name} đã kết thúc hiệu lực.`);
      }
    }

    return { updatedStatuses, expiredNotifications };
  }
}
