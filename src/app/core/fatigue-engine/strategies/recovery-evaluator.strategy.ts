import {
  ActivityClassification,
  StaminaComponents,
  PhysiologicalProfile,
} from '../models/fatigue-engine.models.js';

export class RecoveryEvaluatorStrategy {
  /**
   * Calculates component fatigue recovery for a given activity segment evaluated on the post-accumulation fatigue state,
   * taking into account condition and environmental recovery multipliers.
   */
  public static calculateSegmentRecovery(
    activity: ActivityClassification,
    durationMinutes: number,
    postAccumulationState: StaminaComponents,
    profile: PhysiologicalProfile,
    recentExertionMinutes: number = 0,
    conditionRecoveryMultipliers?: Record<keyof StaminaComponents, number>
  ): StaminaComponents {
    const minutes = Math.max(0, durationMinutes);
    if (minutes === 0) {
      return { physical: 0, mental: 0, neuromuscular: 0, stress: 0 };
    }

    // Activity recovery factors
    let activityFactor = 1.0;
    let sleepMult = 1.0;

    switch (activity) {
      case 'SLEEPING':
        activityFactor = profile.sleepRecoveryMultiplier;
        sleepMult = 2.0;
        break;

      case 'RESTING':
        activityFactor = profile.passiveRecoveryMultiplier * 1.5;
        break;

      case 'PASSIVE':
        activityFactor = profile.passiveRecoveryMultiplier;
        break;

      case 'SEDENTARY':
        activityFactor = 0.8 * profile.passiveRecoveryMultiplier;
        break;

      case 'LIGHT_ACTIVITY':
        activityFactor = 0.4 * profile.passiveRecoveryMultiplier;
        break;

      case 'MODERATE_ACTIVITY':
        activityFactor = 0.1;
        break;

      case 'HEAVY_ACTIVITY':
        activityFactor = 0.02;
        break;

      case 'EXTREME_ACTIVITY':
        activityFactor = 0.0;
        break;
    }

    // Post-exertion recovery boost: body recovers faster right after heavy exertion if now resting/passive
    let postExertionBoost = 1.0;
    if (
      recentExertionMinutes > 5 &&
      (activity === 'RESTING' || activity === 'PASSIVE' || activity === 'SLEEPING')
    ) {
      postExertionBoost = 1.35;
    }

    const condMults = conditionRecoveryMultipliers || {
      physical: 1.0,
      mental: 1.0,
      neuromuscular: 1.0,
      stress: 1.0,
    };

    // Recovery is proportional to existing fatigue load (diminishing return near 0 fatigue)
    const calcComponentRecovery = (
      compKey: keyof StaminaComponents,
      currentVal: number,
      baseRatePerMin: number,
      typeMult: number = 1.0
    ): number => {
      if (currentVal <= 0) return 0;
      const condMult = condMults[compKey] ?? 1.0;
      // Load scaling factor: higher load allows higher absolute recovery rate
      const loadScale = Math.min(2.5, 0.2 + currentVal / 25);
      const totalRatePerMin = baseRatePerMin * activityFactor * typeMult * postExertionBoost * loadScale * condMult;
      const recoveredAmount = totalRatePerMin * minutes;
      // Cannot recover more than current accumulated value
      return Math.min(currentVal, Math.max(0, recoveredAmount));
    };

    return {
      physical: calcComponentRecovery('physical', postAccumulationState.physical, profile.physicalRecoveryRate),
      mental: calcComponentRecovery('mental', postAccumulationState.mental, profile.mentalRecoveryRate),
      neuromuscular: calcComponentRecovery('neuromuscular', postAccumulationState.neuromuscular, profile.neuromuscularRecoveryRate),
      stress: calcComponentRecovery('stress', postAccumulationState.stress, profile.stressRecoveryRate, sleepMult),
    };
  }
}
