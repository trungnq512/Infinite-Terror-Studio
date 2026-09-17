import {
  ActivityClassification,
  ActivityTimeSegment,
  StaminaComponents,
  StaminaState,
  StaminaUpdateInput,
  PersistentCondition,
  PhysiologicalProfile,
} from './models/fatigue-engine.models.js';
import { PhysiologicalProfileStrategy } from './strategies/physiological-profile.strategy.js';
import { AccumulationEvaluatorStrategy } from './strategies/accumulation-evaluator.strategy.js';
import { RecoveryEvaluatorStrategy } from './strategies/recovery-evaluator.strategy.js';
import { ConditionEvaluatorStrategy } from './strategies/condition-evaluator.strategy.js';

export class StaminaEngineService {
  /**
   * CANONICAL STAMINA ENGINE EXECUTION PIPELINE
   * Strict Ordering Execution Pipeline:
   * 1. Time -> 2. Activity -> 3. External Events -> 4. Condition Creation/Update
   * -> 5. Immediate Impacts -> 6. Activity Accumulation -> 7. Ongoing Condition Load
   * -> 8. Apply Accumulation -> 9. Evaluate Post-Load State -> 10. Base Recovery
   * -> 11. Apply Recovery Modifiers -> 12. Apply Recovery -> 13. Update Condition Lifecycle
   * -> 14. Composite Stamina Calculation -> 15. Persist Final State
   */
  public static updateStamina(input: StaminaUpdateInput): StaminaState {
    const elapsedTime = Math.max(0.1, input.elapsedTimeMinutes || 3);
    const profile = PhysiologicalProfileStrategy.createProfile(input.character);
    if (input.previousStaminaValue?.max) {
      profile.maxCapacity = input.previousStaminaValue.max;
    }

    // 1. Establish initial component state
    let currentComponents: StaminaComponents = StaminaEngineService.extractPreviousComponents(
      input.previousState,
      input.previousStaminaValue
    );

    // 2. Synchronize and resolve external conditions & badStatuses
    const existingConds = input.externalConditions || input.previousState?.activeConditions || [];
    const badStatusStrings = input.character?.badStatuses || [];

    let conditionsList: PersistentCondition[] = ConditionEvaluatorStrategy.syncBadStatusesToConditions(
      badStatusStrings,
      existingConds
    );

    // Append any new external events
    if (input.newExternalEvents && input.newExternalEvents.length > 0) {
      for (const evt of input.newExternalEvents) {
        if (evt.condition) {
          conditionsList.push({ ...evt.condition, isNew: true });
        } else {
          conditionsList.push({
            id: `evt-cond-${Date.now()}-${Math.random().toString().slice(2, 6)}`,
            name: evt.name,
            category: evt.category,
            type: 'TEMPORARY',
            severity: 'moderate',
            durationMinutes: 15,
            active: true,
            isNew: true,
            immediateImpact: evt.immediateImpact || { stress: 5 },
            description: 'Tác động từ sự kiện ngoại cảnh.',
          });
        }
      }
    }

    // 3. Evaluate Conditions & Environment Context
    const conditionEval = ConditionEvaluatorStrategy.evaluateConditions(
      conditionsList,
      elapsedTime,
      input.environment
    );

    // 4. Apply Immediate External Impacts
    currentComponents.physical += conditionEval.immediateImpact.physical;
    currentComponents.mental += conditionEval.immediateImpact.mental;
    currentComponents.neuromuscular += conditionEval.immediateImpact.neuromuscular;
    currentComponents.stress += conditionEval.immediateImpact.stress;

    // 5. Resolve activity segments
    const segments: ActivityTimeSegment[] = StaminaEngineService.resolveActivitySegments(
      input,
      elapsedTime
    );

    let lastActivity: ActivityClassification = 'PASSIVE';

    // 6. Process activity segments & ongoing condition load
    for (const segment of segments) {
      lastActivity = segment.activity;
      const duration = segment.durationMinutes;

      // Activity Accumulation
      const baseAccumulation = AccumulationEvaluatorStrategy.calculateSegmentAccumulation(
        segment.activity,
        duration,
        profile,
        (segment.intensity || 1.0) * conditionEval.activityAccumulationMultiplier
      );

      // Ongoing Condition Load
      const segmentFraction = duration / elapsedTime;
      const ongoingSegmentLoad: StaminaComponents = {
        physical: conditionEval.ongoingLoad.physical * segmentFraction,
        mental: conditionEval.ongoingLoad.mental * segmentFraction,
        neuromuscular: conditionEval.ongoingLoad.neuromuscular * segmentFraction,
        stress: conditionEval.ongoingLoad.stress * segmentFraction,
      };

      // Apply Accumulation
      const tempComponents: StaminaComponents = {
        physical: currentComponents.physical + baseAccumulation.physical + ongoingSegmentLoad.physical,
        mental: currentComponents.mental + baseAccumulation.mental + ongoingSegmentLoad.mental,
        neuromuscular: currentComponents.neuromuscular + baseAccumulation.neuromuscular + ongoingSegmentLoad.neuromuscular,
        stress: currentComponents.stress + baseAccumulation.stress + ongoingSegmentLoad.stress,
      };

      // Calculate Recovery
      const recentExertion = input.recentHistory?.recentExertionMinutes || 0;
      const recovery = RecoveryEvaluatorStrategy.calculateSegmentRecovery(
        segment.activity,
        duration,
        tempComponents,
        profile,
        recentExertion,
        conditionEval.recoveryMultipliers
      );

      // Apply Recovery
      currentComponents = {
        physical: Math.max(0, tempComponents.physical - recovery.physical),
        mental: Math.max(0, tempComponents.mental - recovery.mental),
        neuromuscular: Math.max(0, tempComponents.neuromuscular - recovery.neuromuscular),
        stress: Math.max(0, tempComponents.stress - recovery.stress),
      };
    }

    // Step 14: Calculate Composite Total Load & Target Stamina
    const maxCap = input.previousStaminaValue?.max || profile.maxCapacity || 100;
    profile.maxCapacity = maxCap;

    let currentStamina: number;
    let compositeTotalLoad: number;

    if (typeof input.targetStamina === 'number') {
      currentStamina = Math.max(0, Math.min(maxCap, input.targetStamina));
      compositeTotalLoad = Math.max(0, maxCap - currentStamina);

      if (input.componentsOverride) {
        const compSum = (input.componentsOverride.physical || 0) * 0.35 +
                        (input.componentsOverride.neuromuscular || 0) * 0.25 +
                        (input.componentsOverride.mental || 0) * 0.20 +
                        (input.componentsOverride.stress || 0) * 0.20;
        if (compSum > 0 && compositeTotalLoad > 0) {
          const scale = compositeTotalLoad / compSum;
          currentComponents = {
            physical: Math.max(0, (input.componentsOverride.physical || 0) * scale),
            neuromuscular: Math.max(0, (input.componentsOverride.neuromuscular || 0) * scale),
            mental: Math.max(0, (input.componentsOverride.mental || 0) * scale),
            stress: Math.max(0, (input.componentsOverride.stress || 0) * scale),
          };
        } else {
          currentComponents = { physical: 0, mental: 0, neuromuscular: 0, stress: 0 };
        }
      } else {
        const existingSum = (currentComponents.physical || 0) * 0.35 +
                            (currentComponents.neuromuscular || 0) * 0.25 +
                            (currentComponents.mental || 0) * 0.20 +
                            (currentComponents.stress || 0) * 0.20;
        if (existingSum > 0 && compositeTotalLoad > 0) {
          const scale = compositeTotalLoad / existingSum;
          currentComponents = {
            physical: Math.max(0, currentComponents.physical * scale),
            neuromuscular: Math.max(0, currentComponents.neuromuscular * scale),
            mental: Math.max(0, currentComponents.mental * scale),
            stress: Math.max(0, currentComponents.stress * scale),
          };
        } else if (compositeTotalLoad > 0) {
          currentComponents = {
            physical: compositeTotalLoad * 0.35,
            neuromuscular: compositeTotalLoad * 0.25,
            mental: compositeTotalLoad * 0.20,
            stress: compositeTotalLoad * 0.20,
          };
        } else {
          currentComponents = { physical: 0, mental: 0, neuromuscular: 0, stress: 0 };
        }
      }
    } else {
      compositeTotalLoad = StaminaEngineService.componentsToCompositeStamina(currentComponents);
      currentStamina = Math.max(0, maxCap - compositeTotalLoad);
    }

    // Step 15: Estimate 10m recovery projection
    const sample10mInput: StaminaUpdateInput = {
      previousState: {
        totalLoad: compositeTotalLoad,
        currentStamina: currentStamina,
        components: { ...currentComponents },
        recovery: { ratePer10m: 0, mode: lastActivity, estimatedRecoveryTimeMinutes: 0 },
        activity: { classification: lastActivity, intensityLabel: 'Bình thường' },
        activeConditions: conditionEval.updatedConditions,
      },
      elapsedTimeMinutes: 10,
      activity: lastActivity,
      character: input.character,
      environment: input.environment,
    };
    const projected10m = StaminaEngineService.project10mDelta(sample10mInput, profile);

    const estRecoveryMinutes = StaminaEngineService.estimateRecoveryTime(
      currentComponents,
      profile,
      lastActivity,
      conditionEval.recoveryMultipliers
    );

    const isFullAndHealthy = currentStamina >= maxCap && (!conditionEval.updatedConditions || conditionEval.updatedConditions.length === 0);
    const finalComponents = isFullAndHealthy ? { physical: 0, mental: 0, neuromuscular: 0, stress: 0 } : {
      physical: Math.round(currentComponents.physical * 10) / 10,
      mental: Math.round(currentComponents.mental * 10) / 10,
      neuromuscular: Math.round(currentComponents.neuromuscular * 10) / 10,
      stress: Math.round(currentComponents.stress * 10) / 10,
    };
    const finalTotalLoad = isFullAndHealthy ? 0 : Math.round(compositeTotalLoad * 10) / 10;

    return {
      totalLoad: finalTotalLoad,
      currentStamina: Math.round(currentStamina * 10) / 10,
      maxCapacity: maxCap,
      components: finalComponents,
      recovery: {
        ratePer10m: isFullAndHealthy ? 0 : Math.round(projected10m * 10) / 10,
        mode: lastActivity,
        estimatedRecoveryTimeMinutes: isFullAndHealthy ? 0 : estRecoveryMinutes,
      },
      activity: {
        classification: lastActivity,
        intensityLabel: StaminaEngineService.getActivityLabel(lastActivity),
      },
      activeConditions: isFullAndHealthy ? [] : conditionEval.updatedConditions,
      activeInfluencesSummary: isFullAndHealthy ? [] : conditionEval.influencesSummary,
      physiologicalProfile: profile,
      lastReasoning: input.reasoning || input.previousState?.lastReasoning,
      lastUpdatedTimestamp: new Date().toISOString(),
    };
  }

  /**
   * Existing Invariant Composite Load Formula:
   * Combines component values into one primary Total Load number.
   */
  public static componentsToCompositeStamina(components: StaminaComponents): number {
    const phys = components.physical || 0;
    const neuro = components.neuromuscular || 0;
    const ment = components.mental || 0;
    const str = components.stress || 0;

    // Weighted composite sum
    const total = phys * 0.35 + neuro * 0.25 + ment * 0.20 + str * 0.20;
    return Math.max(0, total);
  }

  /**
   * Infers ActivityClassification from player action and narrative hints.
   */
  public static inferActivityFromAction(actionText: string, narrativeText?: string): ActivityClassification {
    const combined = `${actionText || ''} ${narrativeText || ''}`.toLowerCase();

    if (combined.includes('ngủ') || combined.includes('thiếp đi') || combined.includes('chợp mắt') || combined.includes('sleep')) {
      return 'SLEEPING';
    }
    if (combined.includes('nghỉ ngơi') || combined.includes('nằm xuống') || combined.includes('thả lỏng') || combined.includes('ngồi xuống nghỉ')) {
      return 'RESTING';
    }
    if (combined.includes('chiến đấu') || combined.includes('xung phong') || combined.includes('sprint') || combined.includes('chạy bạt mạng') || combined.includes('bị quái vật đuổi')) {
      return 'EXTREME_ACTIVITY';
    }
    if (combined.includes('chạy') || combined.includes('tấn công') || combined.includes('bắn súng') || combined.includes('né tránh') || combined.includes('vật lộn') || combined.includes('vũ khí')) {
      return 'HEAVY_ACTIVITY';
    }
    if (combined.includes('đi nhanh') || combined.includes('di chuyển') || combined.includes('lên cầu thang') || combined.includes('vác') || combined.includes('kéo')) {
      return 'MODERATE_ACTIVITY';
    }
    if (combined.includes('đi bộ') || combined.includes('khám phá') || combined.includes('tìm kiếm') || combined.includes('nhặt')) {
      return 'LIGHT_ACTIVITY';
    }
    if (combined.includes('đọc') || combined.includes('suy nghĩ') || combined.includes('lập trình') || combined.includes('phân tích') || combined.includes('tra cứu')) {
      return 'SEDENTARY';
    }
    if (combined.includes('đứng') || combined.includes('chờ') || combined.includes('lắng nghe') || combined.includes('quan sát')) {
      return 'PASSIVE';
    }

    return 'LIGHT_ACTIVITY';
  }

  private static extractPreviousComponents(
    prevState?: StaminaState,
    legacyStamina?: { current: number; max: number }
  ): StaminaComponents {
    const max = legacyStamina?.max || prevState?.maxCapacity || 100;
    const current = typeof legacyStamina?.current === 'number'
      ? legacyStamina.current
      : (typeof prevState?.currentStamina === 'number' ? prevState.currentStamina : max);

    const actualLoad = Math.max(0, max - current);
    if (actualLoad <= 0) {
      return { physical: 0, mental: 0, neuromuscular: 0, stress: 0 };
    }

    if (prevState && prevState.components) {
      const sum = (prevState.components.physical || 0) * 0.35 +
                  (prevState.components.neuromuscular || 0) * 0.25 +
                  (prevState.components.mental || 0) * 0.20 +
                  (prevState.components.stress || 0) * 0.20;

      if (sum > 0 && Math.abs(sum - actualLoad) > 2) {
        const scale = actualLoad / sum;
        return {
          physical: Math.max(0, (prevState.components.physical || 0) * scale),
          neuromuscular: Math.max(0, (prevState.components.neuromuscular || 0) * scale),
          mental: Math.max(0, (prevState.components.mental || 0) * scale),
          stress: Math.max(0, (prevState.components.stress || 0) * scale),
        };
      }

      return {
        physical: prevState.components.physical || 0,
        mental: prevState.components.mental || 0,
        neuromuscular: prevState.components.neuromuscular || 0,
        stress: prevState.components.stress || 0,
      };
    }

    return {
      physical: actualLoad * 0.35,
      neuromuscular: actualLoad * 0.25,
      mental: actualLoad * 0.20,
      stress: actualLoad * 0.20,
    };
  }

  private static resolveActivitySegments(
    input: StaminaUpdateInput,
    elapsedTime: number
  ): ActivityTimeSegment[] {
    if (input.activitySegments && input.activitySegments.length > 0) {
      return input.activitySegments;
    }

    const activity = input.activity || 'PASSIVE';
    return [{ activity, durationMinutes: elapsedTime, intensity: 1.0 }];
  }

  private static project10mDelta(
    sampleInput: StaminaUpdateInput,
    profile: PhysiologicalProfile
  ): number {
    const act = sampleInput.activity || 'PASSIVE';
    const acc = AccumulationEvaluatorStrategy.calculateSegmentAccumulation(act, 10, profile);
    const prevComps = sampleInput.previousState?.components || { physical: 0, mental: 0, neuromuscular: 0, stress: 0 };
    const tempComps = {
      physical: prevComps.physical + acc.physical,
      mental: prevComps.mental + acc.mental,
      neuromuscular: prevComps.neuromuscular + acc.neuromuscular,
      stress: prevComps.stress + acc.stress,
    };
    const rec = RecoveryEvaluatorStrategy.calculateSegmentRecovery(act, 10, tempComps, profile);

    const netPhysical = acc.physical - rec.physical;
    const netMental = acc.mental - rec.mental;
    const netNeuro = acc.neuromuscular - rec.neuromuscular;
    const netStress = acc.stress - rec.stress;

    return netPhysical * 0.35 + netNeuro * 0.25 + netMental * 0.20 + netStress * 0.20;
  }

  private static estimateRecoveryTime(
    comps: StaminaComponents,
    profile: PhysiologicalProfile,
    currentActivity: ActivityClassification,
    recoveryMults?: Record<keyof StaminaComponents, number>
  ): number {
    const totalLoad = StaminaEngineService.componentsToCompositeStamina(comps);
    if (totalLoad <= 1.0) return 0;

    const physMult = recoveryMults?.physical ?? 1.0;
    const mentMult = recoveryMults?.mental ?? 1.0;

    let recoveryRatePerMin = profile.physicalRecoveryRate * 0.35 * physMult + profile.mentalRecoveryRate * 0.20 * mentMult;
    if (currentActivity === 'SLEEPING') recoveryRatePerMin *= profile.sleepRecoveryMultiplier;
    else if (currentActivity === 'RESTING' || currentActivity === 'PASSIVE') {
      recoveryRatePerMin *= profile.passiveRecoveryMultiplier;
    }

    if (recoveryRatePerMin <= 0.01) return 120;
    return Math.round(totalLoad / recoveryRatePerMin);
  }

  public static getActivityLabel(act: ActivityClassification): string {
    switch (act) {
      case 'SLEEPING': return 'Đang ngủ nghỉ';
      case 'RESTING': return 'Tĩnh dưỡng / Tự do';
      case 'PASSIVE': return 'Thụ động / Quan sát';
      case 'SEDENTARY': return 'Nghiên cứu / Làm việc trí óc';
      case 'LIGHT_ACTIVITY': return 'Vận động nhẹ / Đi dạo';
      case 'MODERATE_ACTIVITY': return 'Hoạt động vừa / Hành quân';
      case 'HEAVY_ACTIVITY': return 'Giao tranh / Chạy bạt mạng';
      case 'EXTREME_ACTIVITY': return 'Cực hạn / Sinh tử chiến';
      default: return 'Bình thường';
    }
  }
}
