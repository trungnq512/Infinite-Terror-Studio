import {
  ActivityClassification,
  StaminaComponents,
  PhysiologicalProfile,
} from '../models/fatigue-engine.models.js';

export class AccumulationEvaluatorStrategy {
  /**
   * Calculates component fatigue accumulation for a specific activity segment over durationMinutes.
   */
  public static calculateSegmentAccumulation(
    activity: ActivityClassification,
    durationMinutes: number,
    profile: PhysiologicalProfile,
    intensity: number = 1.0
  ): StaminaComponents {
    const minutes = Math.max(0, durationMinutes);
    const cond = Math.max(0.4, profile.conditioning);

    let physicalBasePerMin = 0;
    let mentalBasePerMin = 0;
    let neuromuscularBasePerMin = 0;
    let stressBasePerMin = 0;

    switch (activity) {
      case 'SLEEPING':
        physicalBasePerMin = 0;
        mentalBasePerMin = 0;
        neuromuscularBasePerMin = 0;
        stressBasePerMin = 0;
        break;

      case 'RESTING':
        physicalBasePerMin = 0.02;
        mentalBasePerMin = 0.05;
        neuromuscularBasePerMin = 0.01;
        stressBasePerMin = 0.02;
        break;

      case 'PASSIVE':
        physicalBasePerMin = 0.1;
        mentalBasePerMin = 0.1;
        neuromuscularBasePerMin = 0.05;
        stressBasePerMin = 0.05;
        break;

      case 'SEDENTARY':
        physicalBasePerMin = 0.15 / Math.sqrt(cond);
        mentalBasePerMin = 0.4; // Mental / cognitive work accumulation
        neuromuscularBasePerMin = 0.1;
        stressBasePerMin = 0.15;
        break;

      case 'LIGHT_ACTIVITY':
        physicalBasePerMin = 0.4 / Math.sqrt(cond);
        mentalBasePerMin = 0.2;
        neuromuscularBasePerMin = 0.2;
        stressBasePerMin = 0.1;
        break;

      case 'MODERATE_ACTIVITY':
        physicalBasePerMin = 1.2 / cond;
        mentalBasePerMin = 0.3;
        neuromuscularBasePerMin = 0.8 / cond;
        stressBasePerMin = 0.3;
        break;

      case 'HEAVY_ACTIVITY':
        // Sedentary workers accumulate disproportionately higher physical fatigue
        physicalBasePerMin = 3.0 / Math.pow(cond, 1.2);
        mentalBasePerMin = 0.6;
        neuromuscularBasePerMin = 2.2 / Math.pow(cond, 0.8);
        stressBasePerMin = 1.2;
        break;

      case 'EXTREME_ACTIVITY':
        physicalBasePerMin = 6.0 / Math.pow(cond, 1.2);
        mentalBasePerMin = 1.2;
        neuromuscularBasePerMin = 5.0 / Math.pow(cond, 0.8);
        stressBasePerMin = 2.5;
        break;
    }

    const mult = Math.max(0.1, intensity);

    return {
      physical: Math.max(0, physicalBasePerMin * minutes * mult),
      mental: Math.max(0, mentalBasePerMin * minutes * mult),
      neuromuscular: Math.max(0, neuromuscularBasePerMin * minutes * mult),
      stress: Math.max(0, stressBasePerMin * minutes * mult),
    };
  }
}
