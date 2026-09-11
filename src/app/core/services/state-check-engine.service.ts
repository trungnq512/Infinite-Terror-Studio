import { Injectable, inject } from '@angular/core';
import { EntityRegistryService } from './entity-registry.service';
import { ActiveStatusInstance, StatusRegistryEntity } from '../domain/entity-registry.models';
import { SidebarSnapshot } from '../../../types';
import { StaminaEngineService } from '../fatigue-engine/fatigue-engine.service';
import { StoryParserUtil } from '../utils/story-parser.util';

export interface AttributeStats {
  intelligence: number;
  mentalForce: number;
  neuralReflex: number;
  muscleStrength: number;
  cellVitality: number;
  immunity: number;
}

export interface StatusResolutionResult {
  updatedStatuses: ActiveStatusInstance[];
  removedStatuses: ActiveStatusInstance[];
  appliedStatuses: ActiveStatusInstance[];
  conflictLog: string[];
}

@Injectable({
  providedIn: 'root'
})
export class StateCheckEngineService {
  private readonly registryService = inject(EntityRegistryService);

  /**
   * Initialize character stamina to baseline (full energy),
   * while strictly preserving all active debuffs, injuries, and bad statuses.
   */
  public initializeCharacterStamina(sidebar: SidebarSnapshot): SidebarSnapshot {
    const updatedSidebar = { ...sidebar };

    const attrs = (sidebar.attributes || {}) as any;
    const cv = attrs.cellVitality?.current || attrs.cellVitality?.base || 20;
    const ms = attrs.muscleStrength?.current || attrs.muscleStrength?.base || 20;
    const mf = attrs.mentalForce?.current || attrs.mentalForce?.base || 20;

    const computedMax = StoryParserUtil.calculateMaxStamina(
      { cellVitality: cv, muscleStrength: ms, mentalForce: mf },
      []
    );

    const freshStaminaState = StaminaEngineService.updateStamina({
      elapsedTimeMinutes: 0,
      activity: 'RESTING',
      previousState: undefined,
      previousStaminaValue: { current: computedMax, max: computedMax },
      character: { attributes: sidebar.attributes }
    });

    updatedSidebar.character = {
      ...sidebar.character,
      stamina: { current: freshStaminaState.currentStamina, max: computedMax },
      staminaState: freshStaminaState as any
    };

    return updatedSidebar;
  }

  /**
   * Check and remove expired statuses based on turn sequence (expiresAtSeq)
   */
  public checkTurnStatusExpirations(
    activeStatuses: ActiveStatusInstance[],
    currentEventSeq: number
  ): { active: ActiveStatusInstance[]; expired: ActiveStatusInstance[] } {
    const active: ActiveStatusInstance[] = [];
    const expired: ActiveStatusInstance[] = [];

    for (const instance of activeStatuses) {
      if (instance.expiresAtSeq != null && currentEventSeq >= instance.expiresAtSeq) {
        expired.push(instance);
      } else {
        // Decrease remaining turns if present
        const updated = { ...instance };
        if (updated.durationRemainingTurns != null && updated.durationRemainingTurns > 0) {
          updated.durationRemainingTurns -= 1;
        }
        active.push(updated);
      }
    }

    return { active, expired };
  }

  /**
   * Process Status Effect Conflicts & Interaction Matrix:
   * Evaluates incoming status against active statuses and user attribute stats.
   *
   * Example: Clear Mind + Mind Control + Low Mental Force -> Removes Clear Mind, applies Dizzy status.
   */
  public processStatusConflict(
    incomingStatusId: string,
    currentActiveStatuses: ActiveStatusInstance[],
    stats: AttributeStats,
    currentEventSeq: number
  ): StatusResolutionResult {
    const conflictLog: string[] = [];
    let updatedActive = [...currentActiveStatuses];
    const removed: ActiveStatusInstance[] = [];
    const applied: ActiveStatusInstance[] = [];

    const incomingMeta = this.registryService.getEntityById<StatusRegistryEntity>(incomingStatusId) || {
      id: incomingStatusId,
      kind: 'status',
      name: incomingStatusId,
      description: 'Hiệu ứng trạng thái',
      category: 'neutral'
    } as StatusRegistryEntity;

    // 1. Check if an active buff/debuff conflicts with incoming status
    const existingClearMindIndex = updatedActive.findIndex(
      (s) => s.statusId === 'status_clear_mind_01' || s.name.toLowerCase().includes('tĩnh tâm') || s.name.toLowerCase().includes('clear mind')
    );

    const isMindControl =
      incomingStatusId === 'status_mind_control_01' ||
      incomingMeta.name.toLowerCase().includes('khống chế') ||
      incomingMeta.name.toLowerCase().includes('mind control');

    if (existingClearMindIndex !== -1 && isMindControl) {
      const requiredMentalForce = incomingMeta.statRequirementsToResist?.mentalForce ?? 120;
      const playerMentalForce = stats.mentalForce ?? 100;

      if (playerMentalForce >= requiredMentalForce) {
        // SUFFICIENT STATS: Resists Mind Control! Clear Mind absorbs the effect
        conflictLog.push(
          `[STATUS RESOLUTION] Chỉ số Tinh Thần (${playerMentalForce}) đủ cao (>= ${requiredMentalForce}). Trạng thái Tĩnh Tâm (Clear Mind) đã cản phá thành công Khống Chế Tâm Trí!`
        );
        // Clear Mind stays, Mind Control is rejected
        return {
          updatedStatuses: updatedActive,
          removedStatuses: [],
          appliedStatuses: [],
          conflictLog
        };
      } else {
        // INSUFFICIENT STATS: Clear Mind is broken! Replace with Dizzy/Choáng Váng
        const clearMindInstance = updatedActive[existingClearMindIndex];
        updatedActive.splice(existingClearMindIndex, 1);
        removed.push(clearMindInstance);

        conflictLog.push(
          `[STATUS RESOLUTION] Chỉ số Tinh Thần (${playerMentalForce}) không đủ (cần ${requiredMentalForce}). Trạng thái Tĩnh Tâm (Clear Mind) bị phá vỡ hoàn toàn!`
        );

        // Apply secondary Dizzy status instead of full control
        const dizzyMeta = this.registryService.getEntityById<StatusRegistryEntity>('status_dizzy_01');
        const dizzyDuration = dizzyMeta?.defaultDurationTurns ?? 2;
        const dizzyInstance: ActiveStatusInstance = {
          statusId: dizzyMeta?.id ?? 'status_dizzy_01',
          name: dizzyMeta?.name ?? 'Choáng Váng (Dizzy)',
          category: 'debuff',
          description: 'Tâm trí bị giằng xé do khiên tinh thần bị vỡ nát.',
          appliedAtSeq: currentEventSeq,
          expiresAtSeq: currentEventSeq + dizzyDuration,
          durationRemainingTurns: dizzyDuration
        };

        updatedActive.push(dizzyInstance);
        applied.push(dizzyInstance);

        conflictLog.push(
          `[STATUS RESOLUTION] Đã gỡ bỏ Tĩnh Tâm và gán hiệu ứng Choáng Váng (Dizzy) kéo dài ${dizzyDuration} lượt.`
        );

        return {
          updatedStatuses: updatedActive,
          removedStatuses: removed,
          appliedStatuses: applied,
          conflictLog
        };
      }
    }

    // 2. Generic Conflict Check against clearsStatusIds & conflictsWithStatusIds
    if (incomingMeta.clearsStatusIds && incomingMeta.clearsStatusIds.length > 0) {
      for (const clearId of incomingMeta.clearsStatusIds) {
        const idx = updatedActive.findIndex((s) => s.statusId === clearId);
        if (idx !== -1) {
          const rem = updatedActive.splice(idx, 1)[0];
          removed.push(rem);
          conflictLog.push(`[STATUS RESOLUTION] Hiệu ứng '${incomingMeta.name}' đã giải trừ trạng thái '${rem.name}'.`);
        }
      }
    }

    // 3. Apply standard incoming status
    const defaultDuration = incomingMeta.defaultDurationTurns ?? 3;
    const newInstance: ActiveStatusInstance = {
      statusId: incomingMeta.id,
      name: incomingMeta.name,
      category: incomingMeta.category,
      description: incomingMeta.description,
      appliedAtSeq: currentEventSeq,
      expiresAtSeq: currentEventSeq + defaultDuration,
      durationRemainingTurns: defaultDuration
    };

    updatedActive.push(newInstance);
    applied.push(newInstance);

    return {
      updatedStatuses: updatedActive,
      removedStatuses: removed,
      appliedStatuses: applied,
      conflictLog
    };
  }
}
