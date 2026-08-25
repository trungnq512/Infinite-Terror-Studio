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
        // Prevent duplicates
        const alreadyHas = finalStatuses.some(s => (s.statusId || s.id) === incomingMeta.id);
        if (!alreadyHas) {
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
