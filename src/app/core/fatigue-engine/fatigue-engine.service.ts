import {
  ActivityClassification,
  ActivityTimeSegment,
  FatigueComponents,
  FatigueState,
  FatigueUpdateInput,
  PersistentCondition,
  PhysiologicalProfile,
} from './models/fatigue-engine.models';
import { PhysiologicalProfileStrategy } from './strategies/physiological-profile.strategy';
import { AccumulationEvaluatorStrategy } from './strategies/accumulation-evaluator.strategy';
import { RecoveryEvaluatorStrategy } from './strategies/recovery-evaluator.strategy';
import { ConditionEvaluatorStrategy } from './strategies/condition-evaluator.strategy';

export class FatigueEngineService {
  /**
   * CANONICAL FATIGUE ENGINE EXECUTION PIPELINE
   * Strict Ordering Execution Pipeline:
   * 1. Time -> 2. Activity -> 3. External Events -> 4. Condition Creation/Update
   * -> 5. Immediate Impacts -> 6. Activity Accumulation -> 7. Ongoing Condition Load
   * -> 8. Apply Accumulation -> 9. Evaluate Post-Load State -> 10. Base Recovery
   * -> 11. Apply Recovery Modifiers -> 12. Apply Recovery -> 13. Update Condition Lifecycle
   * -> 14. Composite Fatigue Calculation (Existing Invariant) -> 15. Persist Final State
   */
  public static updateFatigue(input: FatigueUpdateInput): FatigueState {
    const elapsedTime = Math.max(0.1, input.elapsedTimeMinutes || 3);
    const profile = PhysiologicalProfileStrategy.createProfile(input.character);

    // 1. Establish initial component state
    let currentComponents: FatigueComponents = FatigueEngineService.extractPreviousComponents(
      input.previousState,
      input.previousFatigueValue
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

    // 4. Step 5: Apply Immediate External Impacts (ONCE for newly registered conditions)
    currentComponents.physical += conditionEval.immediateImpact.physical;
    currentComponents.mental += conditionEval.immediateImpact.mental;
    currentComponents.neuromuscular += conditionEval.immediateImpact.neuromuscular;
    currentComponents.stress += conditionEval.immediateImpact.stress;

    // 5. Resolve activity segments
    const segments: ActivityTimeSegment[] = FatigueEngineService.resolveActivitySegments(
      input,
      elapsedTime
    );

    let lastActivity: ActivityClassification = 'PASSIVE';

    // 6. Process activity segments & ongoing condition load
    for (const segment of segments) {
      lastActivity = segment.activity;
      const duration = segment.durationMinutes;

      // Step 6: Base Activity Accumulation * Condition Multipliers
      const baseAccumulation = AccumulationEvaluatorStrategy.calculateSegmentAccumulation(
        segment.activity,
        duration,
        profile,
        (segment.intensity || 1.0) * conditionEval.activityAccumulationMultiplier
      );

      // Step 7: Ongoing Condition Load over segment duration
      const segmentFraction = duration / elapsedTime;
      const ongoingSegmentLoad: FatigueComponents = {
        physical: conditionEval.ongoingLoad.physical * segmentFraction,
        mental: conditionEval.ongoingLoad.mental * segmentFraction,
        neuromuscular: conditionEval.ongoingLoad.neuromuscular * segmentFraction,
        stress: conditionEval.ongoingLoad.stress * segmentFraction,
      };

      // Step 8: Apply Accumulation to temporary components
      const tempComponents: FatigueComponents = {
        physical: currentComponents.physical + baseAccumulation.physical + ongoingSegmentLoad.physical,
        mental: currentComponents.mental + baseAccumulation.mental + ongoingSegmentLoad.mental,
        neuromuscular: currentComponents.neuromuscular + baseAccumulation.neuromuscular + ongoingSegmentLoad.neuromuscular,
        stress: currentComponents.stress + baseAccumulation.stress + ongoingSegmentLoad.stress,
      };

      // Step 9 & 10 & 11: Evaluate Post-Load State, Calculate Base Recovery & Apply Recovery Modifiers
      const recentExertion = input.recentHistory?.recentExertionMinutes || 0;
      const recovery = RecoveryEvaluatorStrategy.calculateSegmentRecovery(
        segment.activity,
        duration,
        tempComponents,
        profile,
        recentExertion,
        conditionEval.recoveryMultipliers
      );

      // Step 12: Apply Recovery to components
      currentComponents = {
        physical: Math.max(0, tempComponents.physical - recovery.physical),
        mental: Math.max(0, tempComponents.mental - recovery.mental),
        neuromuscular: Math.max(0, tempComponents.neuromuscular - recovery.neuromuscular),
        stress: Math.max(0, tempComponents.stress - recovery.stress),
      };
    }

    // Step 14: Calculate Composite Total Fatigue using existing invariant formula
    const compositeTotal = FatigueEngineService.componentsToCompositeFatigue(currentComponents);

    // Step 15: Estimate 10m recovery projection
    const sample10mInput: FatigueUpdateInput = {
      previousState: {
        total: compositeTotal,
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
    const projected10m = FatigueEngineService.project10mDelta(sample10mInput, profile);

    const estRecoveryMinutes = FatigueEngineService.estimateRecoveryTime(
      currentComponents,
      profile,
      lastActivity,
      conditionEval.recoveryMultipliers
    );

    return {
      total: Math.round(compositeTotal * 10) / 10,
      maxCapacity: profile.maxCapacity || 100,
      components: {
        physical: Math.round(currentComponents.physical * 10) / 10,
        mental: Math.round(currentComponents.mental * 10) / 10,
        neuromuscular: Math.round(currentComponents.neuromuscular * 10) / 10,
        stress: Math.round(currentComponents.stress * 10) / 10,
      },
      recovery: {
        ratePer10m: Math.round(projected10m * 10) / 10,
        mode: lastActivity,
        estimatedRecoveryTimeMinutes: estRecoveryMinutes,
      },
      activity: {
        classification: lastActivity,
        intensityLabel: FatigueEngineService.getActivityLabel(lastActivity),
      },
      activeConditions: conditionEval.updatedConditions,
      activeInfluencesSummary: conditionEval.influencesSummary,
      physiologicalProfile: profile,
      lastUpdatedTimestamp: new Date().toISOString(),
    };
  }

  /**
   * Existing Invariant Composite Fatigue Formula:
   * Combines component values into one primary Total Fatigue number.
   * Lower = fresh condition, Higher = exhausted.
   */
  public static componentsToCompositeFatigue(components: FatigueComponents): number {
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
    prevState?: FatigueState,
    legacyFatigue?: { current: number; max: number }
  ): FatigueComponents {
    if (prevState && prevState.components) {
      return {
        physical: prevState.components.physical || 0,
        mental: prevState.components.mental || 0,
        neuromuscular: prevState.components.neuromuscular || 0,
        stress: prevState.components.stress || 0,
      };
    }

    if (legacyFatigue && typeof legacyFatigue.current === 'number') {
      const max = legacyFatigue.max || 100;
      const legacyLoad = Math.max(0, max - legacyFatigue.current);
      return {
        physical: legacyLoad * 0.35,
        neuromuscular: legacyLoad * 0.25,
        mental: legacyLoad * 0.20,
        stress: legacyLoad * 0.20,
      };
    }

    return { physical: 0, mental: 0, neuromuscular: 0, stress: 0 };
  }

  private static resolveActivitySegments(
    input: FatigueUpdateInput,
    elapsedTime: number
  ): ActivityTimeSegment[] {
    if (input.activitySegments && input.activitySegments.length > 0) {
      return input.activitySegments;
    }

    const activity = input.activity || 'PASSIVE';
    return [{ activity, durationMinutes: elapsedTime, intensity: 1.0 }];
  }

  private static project10mDelta(
    sampleInput: FatigueUpdateInput,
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
    comps: FatigueComponents,
    profile: PhysiologicalProfile,
    currentActivity: ActivityClassification,
    recoveryMults?: Record<keyof FatigueComponents, number>
  ): number {
    const totalLoad = FatigueEngineService.componentsToCompositeFatigue(comps);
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
