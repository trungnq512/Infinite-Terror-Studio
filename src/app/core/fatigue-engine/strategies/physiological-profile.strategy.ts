import { PhysiologicalProfile } from '../models/fatigue-engine.models.js';

export class PhysiologicalProfileStrategy {
  /**
   * Generates a tailored PhysiologicalProfile based on character attributes, occupation, and background.
   * Supports distinct kinetics for Athletes/Soldiers vs Sedentary/Office workers.
   */
  public static createProfile(character: any): PhysiologicalProfile {
    const attrs = character?.attributes || {};

    // Helper to extract numeric attribute value
    const getStat = (key: string): number => {
      const val = attrs[key];
      if (typeof val === 'number') return val;
      if (val && typeof val.current === 'number') return val.current;
      if (val && typeof val.base === 'number') return val.base;
      return 25; // Normal baseline
    };

    const vitality = getStat('cellVitality');
    const muscle = getStat('muscleStrength');
    const reflex = getStat('neuralReflex');
    const mental = getStat('mentalForce');
    const immunity = getStat('immunity');

    // Retrieve conditioning decided by AI (stored in character attributes or root)
    let conditioning = 1.0;
    if (attrs.conditioning) {
      const condVal = attrs.conditioning;
      if (typeof condVal === 'number') conditioning = condVal;
      else if (condVal && typeof condVal.current === 'number') conditioning = condVal.current;
      else if (condVal && typeof condVal.base === 'number') conditioning = condVal.base;
    } else if (typeof character?.conditioning === 'number') {
      conditioning = character.conditioning;
    }

    // Clamp conditioning between 0.5 and 3.0
    conditioning = Math.max(0.5, Math.min(3.0, conditioning));

    // Recovery rates per minute
    const physicalRecoveryRate = 0.8 * (vitality / 25) * Math.sqrt(conditioning);
    const neuromuscularRecoveryRate = 0.6 * (reflex / 25) * Math.sqrt(conditioning);
    const mentalRecoveryRate = 0.7 * (mental / 25);
    const stressRecoveryRate = 0.5 * (immunity / 25);

    const recoveryCapacity = 1.0 * (vitality / 25) * (conditioning >= 1.0 ? 1.2 : 0.9);

    const maxCapacity = Math.round(100 + (vitality - 25) * 1.5 + (muscle - 25) * 0.8 + (mental - 25) * 0.5 + (conditioning - 1) * 20);

    return {
      maxCapacity,
      recoveryCapacity,
      physicalRecoveryRate,
      neuromuscularRecoveryRate,
      mentalRecoveryRate,
      stressRecoveryRate,
      sleepRecoveryMultiplier: 4.5 * recoveryCapacity,
      passiveRecoveryMultiplier: 1.5 * recoveryCapacity,
      conditioning,
    };
  }
}
