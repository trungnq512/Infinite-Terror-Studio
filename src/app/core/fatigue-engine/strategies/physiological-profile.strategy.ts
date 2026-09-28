import { PhysiologicalProfile } from '../models/fatigue-engine.models.js';

export class PhysiologicalProfileStrategy {
  /**
   * Generates a tailored PhysiologicalProfile based on character attributes, occupation, and background.
   * Supports distinct kinetics for Athletes/Soldiers vs Sedentary/Office workers.
   */
  public static createProfile(character: any): PhysiologicalProfile {
    const attrs = character?.attributes || {};
    const skills = character?.skills || [];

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

    // Parse active/passive skills to determine physiological and recovery boosts
    let skillConditioningBonus = 0;
    let skillPhysicalRecovBonus = 1.0;
    let skillNeuromuscularRecovBonus = 1.0;
    let skillMentalRecovBonus = 1.0;
    let skillStressRecovBonus = 1.0;

    skills.forEach((s: any) => {
      const title = String(s.name || s.title || '').toLowerCase();
      if (title.includes('sức bền sinh học') || title.includes('biological endurance') || title.includes('bền bỉ')) {
        skillConditioningBonus += 0.3;
        skillPhysicalRecovBonus *= 1.25;
      }
      if (title.includes('ý chí thép') || title.includes('iron will') || title.includes('indomitable') || title.includes('tĩnh tâm')) {
        skillMentalRecovBonus *= 1.3;
        skillStressRecovBonus *= 1.3;
      }
      if (title.includes('cận chiến') || title.includes('cqc') || title.includes('võ thuật')) {
        skillNeuromuscularRecovBonus *= 1.15;
      }
      if (title.includes('y tế') || title.includes('field medicine') || title.includes('sơ cứu')) {
        skillPhysicalRecovBonus *= 1.15;
      }
    });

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

    conditioning += skillConditioningBonus;

    // Clamp conditioning between 0.5 and 3.0
    conditioning = Math.max(0.5, Math.min(3.0, conditioning));

    // Recovery rates per minute
    const physicalRecoveryRate = 0.8 * (vitality / 25) * Math.sqrt(conditioning) * skillPhysicalRecovBonus;
    const neuromuscularRecoveryRate = 0.6 * (reflex / 25) * Math.sqrt(conditioning) * skillNeuromuscularRecovBonus;
    const mentalRecoveryRate = 0.7 * (mental / 25) * skillMentalRecovBonus;
    const stressRecoveryRate = 0.5 * (immunity / 25) * skillStressRecovBonus;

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
