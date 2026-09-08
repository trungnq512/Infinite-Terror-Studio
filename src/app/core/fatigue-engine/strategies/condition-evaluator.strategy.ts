import {
  EnvironmentContext,
  StaminaComponents,
  PersistentCondition,
  InfluenceCategory,
} from '../models/fatigue-engine.models.js';

export interface ConditionEvaluationResult {
  updatedConditions: PersistentCondition[];
  immediateImpact: StaminaComponents;
  ongoingLoad: StaminaComponents;
  activityAccumulationMultiplier: number;
  recoveryMultipliers: Record<keyof StaminaComponents, number>;
  influencesSummary: string[];
}

export class ConditionEvaluatorStrategy {
  /**
   * Synchronizes string badStatuses from character state into structured PersistentConditions.
   */
  public static syncBadStatusesToConditions(
    badStatuses: string[] = [],
    existingConditions: PersistentCondition[] = []
  ): PersistentCondition[] {
    const activeMap = new Map<string, PersistentCondition>();
    for (const cond of existingConditions) {
      if (cond.active) activeMap.set(cond.name.toLowerCase(), cond);
    }

    const synced: PersistentCondition[] = [];

    for (let statusStr of badStatuses) {
      if (!statusStr) continue;
      // Defensive: Ensure we are dealing with a string
      if (typeof statusStr !== 'string') {
        try {
          statusStr = String((statusStr as any).name || (statusStr as any).title || JSON.stringify(statusStr));
        } catch {
          continue;
        }
      }
      
      const key = String(statusStr || '').trim().toLowerCase();
      if (!key) continue;

      if (activeMap.has(key)) {
        synced.push(activeMap.get(key)!);
        activeMap.delete(key);
      } else {
        // Parse & create structured condition from string status
        const created = ConditionEvaluatorStrategy.inferConditionFromStatusString(statusStr);
        synced.push(created);
      }
    }

    // Retain any explicitly provided active external conditions not in badStatuses
    for (const remaining of activeMap.values()) {
      synced.push(remaining);
    }

    return synced;
  }

  /**
   * Infers structured PersistentCondition rules from status string (e.g., "Broken leg", "Poisoned", "Severe Fear").
   */
  public static inferConditionFromStatusString(statusStr: string): PersistentCondition {
    const s = statusStr.toLowerCase();
    const id = `cond-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

    if (s.includes('gãy') || s.includes('vết thương') || s.includes('broken') || s.includes('chấn thương') || s.includes('bỏngthể')) {
      return {
        id,
        name: statusStr,
        category: 'PHYSICAL',
        type: 'PERSISTENT',
        severity: 'severe',
        active: true,
        isNew: true,
        immediateImpact: { physical: 12, stress: 8 },
        ongoingLoadPerMin: { physical: 0.1, stress: 0.1 },
        activityAccumulationMultiplier: 1.5, // +50% physical cost
        recoveryMultiplier: { physical: 0.3, neuromuscular: 0.4 },
        stackingMode: 'HIGHEST_ONLY',
        description: 'Vết thương thể chất gây đau đớn và tăng tải trọng khi vận động.',
      };
    }

    if (s.includes('độc') || s.includes('poison') || s.includes('venom') || s.includes('nhiễm độc')) {
      return {
        id,
        name: statusStr,
        category: 'TOXIC_CHEMICAL',
        type: 'PERSISTENT',
        severity: 'moderate',
        active: true,
        isNew: true,
        immediateImpact: { physical: 5, stress: 5 },
        ongoingLoadPerMin: { physical: 0.4, stress: 0.3 },
        activityAccumulationMultiplier: 1.25,
        recoveryMultiplier: { physical: 0.5, mental: 0.6, neuromuscular: 0.5, stress: 0.6 },
        stackingMode: 'MULTIPLICATIVE',
        description: 'Tộc tính gây suy nhược cơ thể và cản trở quá trình tự phục hồi.',
      };
    }

    if (s.includes('sợ') || s.includes('hoảng') || s.includes('fear') || s.includes('panic') || s.includes('căng thẳng') || s.includes('stress')) {
      return {
        id,
        name: statusStr,
        category: 'MENTAL_PSYCHOLOGICAL',
        type: 'TEMPORARY',
        severity: 'moderate',
        durationMinutes: 30,
        active: true,
        isNew: true,
        immediateImpact: { stress: 10, mental: 6 },
        ongoingLoadPerMin: { stress: 0.3, mental: 0.2 },
        activityAccumulationMultiplier: 1.2,
        recoveryMultiplier: { mental: 0.5, stress: 0.4 },
        stackingMode: 'DIMINISHING',
        description: 'Căng thẳng tâm lý đè nặng làm suy giảm khả năng tập trung.',
      };
    }

    if (s.includes('mất ngủ') || s.includes('thiếu ngủ') || s.includes('kiệt sức') || s.includes('exhausted')) {
      return {
        id,
        name: statusStr,
        category: 'MEDICAL_PHYSIOLOGICAL',
        type: 'PERSISTENT',
        severity: 'severe',
        active: true,
        isNew: true,
        immediateImpact: { physical: 8, mental: 10, neuromuscular: 10 },
        ongoingLoadPerMin: { mental: 0.2, neuromuscular: 0.2 },
        activityAccumulationMultiplier: 1.4,
        recoveryMultiplier: { physical: 0.5, mental: 0.3, neuromuscular: 0.4 },
        stackingMode: 'ADDITIVE',
        description: 'Thiếu hụt giấc ngủ làm giảm sút phản xạ và tư duy.',
      };
    }

    // Default generic persistent status
    return {
      id,
      name: statusStr,
      category: 'PHYSICAL',
      type: 'TEMPORARY',
      severity: 'minor',
      durationMinutes: 20,
      active: true,
      isNew: true,
      immediateImpact: { stress: 3 },
      ongoingLoadPerMin: { physical: 0.05, stress: 0.05 },
      activityAccumulationMultiplier: 1.1,
      recoveryMultiplier: { physical: 0.8 },
      stackingMode: 'DIMINISHING',
      description: 'Trạng thái bất lợi tác động nhẹ đến cơ thể.',
    };
  }

  /**
   * Deterministically processes external conditions, environmental context, and immediate impacts.
   */
  public static evaluateConditions(
    conditions: PersistentCondition[],
    elapsedTimeMinutes: number,
    env?: EnvironmentContext
  ): ConditionEvaluationResult {
    const updatedConditions: PersistentCondition[] = [];
    const immediateImpact: StaminaComponents = { physical: 0, mental: 0, neuromuscular: 0, stress: 0 };
    const ongoingLoad: StaminaComponents = { physical: 0, mental: 0, neuromuscular: 0, stress: 0 };
    const influencesSummary: string[] = [];

    let activityAccumulationMultiplier = 1.0;
    const recoveryMultipliers: Record<keyof StaminaComponents, number> = {
      physical: 1.0,
      mental: 1.0,
      neuromuscular: 1.0,
      stress: 1.0,
    };

    // 1. Evaluate Active Persistent Conditions
    for (const rawCond of conditions) {
      if (!rawCond.active) continue;

      const cond = { ...rawCond };

      // Step A: Apply Immediate Impact ONCE if condition is newly created
      if (cond.isNew && cond.immediateImpact) {
        immediateImpact.physical += cond.immediateImpact.physical || 0;
        immediateImpact.mental += cond.immediateImpact.mental || 0;
        immediateImpact.neuromuscular += cond.immediateImpact.neuromuscular || 0;
        immediateImpact.stress += cond.immediateImpact.stress || 0;
        cond.isNew = false; // Never apply immediate impact again!
      }

      // Step B: Ongoing Condition Load over elapsed time
      if (cond.ongoingLoadPerMin) {
        ongoingLoad.physical += (cond.ongoingLoadPerMin.physical || 0) * elapsedTimeMinutes;
        ongoingLoad.mental += (cond.ongoingLoadPerMin.mental || 0) * elapsedTimeMinutes;
        ongoingLoad.neuromuscular += (cond.ongoingLoadPerMin.neuromuscular || 0) * elapsedTimeMinutes;
        ongoingLoad.stress += (cond.ongoingLoadPerMin.stress || 0) * elapsedTimeMinutes;
      }

      // Step C: Accumulate Activity Multiplier (Bounded & Stacking Rules)
      const mult = cond.activityAccumulationMultiplier || 1.0;
      if (cond.stackingMode === 'HIGHEST_ONLY') {
        activityAccumulationMultiplier = Math.max(activityAccumulationMultiplier, mult);
      } else if (cond.stackingMode === 'DIMINISHING') {
        activityAccumulationMultiplier += (mult - 1.0) * 0.6;
      } else {
        activityAccumulationMultiplier *= mult;
      }

      // Step D: Component Recovery Multipliers
      if (cond.recoveryMultiplier) {
        if (typeof cond.recoveryMultiplier.physical === 'number') {
          recoveryMultipliers.physical *= cond.recoveryMultiplier.physical;
        }
        if (typeof cond.recoveryMultiplier.mental === 'number') {
          recoveryMultipliers.mental *= cond.recoveryMultiplier.mental;
        }
        if (typeof cond.recoveryMultiplier.neuromuscular === 'number') {
          recoveryMultipliers.neuromuscular *= cond.recoveryMultiplier.neuromuscular;
        }
        if (typeof cond.recoveryMultiplier.stress === 'number') {
          recoveryMultipliers.stress *= cond.recoveryMultiplier.stress;
        }
      }

      // Step E: Update Duration Lifecycle
      if (typeof cond.durationMinutes === 'number') {
        cond.durationMinutes -= elapsedTimeMinutes;
        if (cond.durationMinutes <= 0) {
          cond.active = false;
          cond.durationMinutes = 0;
        }
      }

      if (cond.active) {
        updatedConditions.push(cond);
        influencesSummary.push(
          `• ${cond.name} (${ConditionEvaluatorStrategy.getCategoryLabel(cond.category)}): ${cond.description || 'Gây ảnh hưởng sinh lý'}`
        );
      }
    }

    // 2. Evaluate Environmental Context Load & Modifiers
    if (env) {
      const temp = env.temperatureCelsius ?? 20;
      if (temp > 35) {
        // Extreme heat
        const heatLoad = (temp - 35) * 0.05 * elapsedTimeMinutes;
        ongoingLoad.physical += heatLoad;
        ongoingLoad.stress += heatLoad * 0.5;
        recoveryMultipliers.physical *= 0.7;
        influencesSummary.push(`• Môi trường nắng nóng oi bức (${temp}°C): Tăng tải nhiệt & suy giảm phục hồi`);
      } else if (temp < 0) {
        // Extreme cold
        const coldLoad = Math.abs(temp) * 0.04 * elapsedTimeMinutes;
        ongoingLoad.physical += coldLoad * 0.5;
        ongoingLoad.neuromuscular += coldLoad;
        recoveryMultipliers.neuromuscular *= 0.6;
        influencesSummary.push(`• Môi trường rét lạnh khắc nghiệt (${temp}°C): Làm cứng cơ khớp & cản trở phản xạ`);
      }

      if (env.airQuality === 'TOXIC' || env.airQuality === 'POOR') {
        const toxicAirLoad = (env.airQuality === 'TOXIC' ? 0.8 : 0.3) * elapsedTimeMinutes;
        ongoingLoad.physical += toxicAirLoad;
        ongoingLoad.stress += toxicAirLoad * 0.5;
        recoveryMultipliers.physical *= 0.5;
        influencesSummary.push(`• Không khí nhiễm độc/suy giảm: Độc tính hô hấp cản trở thể lực`);
      }

      if (env.supernaturalPressure && env.supernaturalPressure > 0) {
        const press = Math.min(10, env.supernaturalPressure);
        const auraLoad = press * 0.15 * elapsedTimeMinutes;
        ongoingLoad.mental += auraLoad;
        ongoingLoad.stress += auraLoad;
        recoveryMultipliers.mental *= Math.max(0.2, 1.0 - press * 0.08);
        influencesSummary.push(`• Áp lực dị năng / Dị áp (Cấp ${press}): Đè nặng thần trí & tâm lý`);
      }
    }

    // Clamp multipliers to prevent runaway feedback explosion
    activityAccumulationMultiplier = Math.max(0.5, Math.min(3.0, activityAccumulationMultiplier));
    recoveryMultipliers.physical = Math.max(0.05, Math.min(1.0, recoveryMultipliers.physical));
    recoveryMultipliers.mental = Math.max(0.05, Math.min(1.0, recoveryMultipliers.mental));
    recoveryMultipliers.neuromuscular = Math.max(0.05, Math.min(1.0, recoveryMultipliers.neuromuscular));
    recoveryMultipliers.stress = Math.max(0.05, Math.min(1.0, recoveryMultipliers.stress));

    return {
      updatedConditions,
      immediateImpact,
      ongoingLoad,
      activityAccumulationMultiplier,
      recoveryMultipliers,
      influencesSummary,
    };
  }

  public static getCategoryLabel(cat: InfluenceCategory): string {
    switch (cat) {
      case 'PHYSICAL': return 'Thương tổn Thể chất';
      case 'NON_PHYSICAL': return 'Áp lực Phi thể chất';
      case 'MENTAL_PSYCHOLOGICAL': return 'Tâm lý / Thần trí';
      case 'TOXIC_CHEMICAL': return 'Độc tính / Hóa chất';
      case 'ENVIRONMENTAL': return 'Môi trường';
      case 'MEDICAL_PHYSIOLOGICAL': return 'Sinh lý / Bệnh lý';
      case 'SUPERNATURAL_ABNORMAL': return 'Dị năng / Siêu nhiên';
      default: return 'Tác động Ngoại cảnh';
    }
  }
}
