import { PhysiologicalProfile } from '../models/fatigue-engine.models';

export class PhysiologicalProfileStrategy {
  /**
   * Generates a tailored PhysiologicalProfile based on character attributes, occupation, and background.
   * Supports distinct kinetics for Athletes/Soldiers vs Sedentary/Office workers.
   */
  public static createProfile(character: any): PhysiologicalProfile {
    const attrs = character?.attributes || {};
    const occ = (character?.occupation || '').toLowerCase();
    const bg = (character?.background || '').toLowerCase();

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

    // Determine conditioning multiplier (0.5 to 2.5)
    let conditioning = 1.0;

    // Athlete or military background check
    const isAthlete =
      occ.includes('vận động viên') ||
      occ.includes('athlete') ||
      occ.includes('điền kinh') ||
      occ.includes('võ sĩ') ||
      occ.includes('thể thao');

    const isMilitary =
      occ.includes('lính') ||
      occ.includes('quân nhân') ||
      occ.includes('sát thủ') ||
      occ.includes('đánh thuê') ||
      occ.includes('cảnh sát') ||
      occ.includes('đặc nhiệm');

    const isSedentary =
      occ.includes('văn phòng') ||
      occ.includes('lập trình') ||
      occ.includes('kỹ sư') ||
      occ.includes('cntt') ||
      occ.includes('học sinh') ||
      occ.includes('sinh viên') ||
      occ.includes('hacker');

    if (isAthlete) conditioning = 1.8;
    else if (isMilitary) conditioning = 1.6;
    else if (isSedentary) conditioning = 0.8;

    // Adjust conditioning based on physical attributes
    const avgPhysical = (vitality + muscle + reflex) / 3;
    conditioning = conditioning * (avgPhysical / 25);

    // Clamp conditioning between 0.5 and 3.0
    conditioning = Math.max(0.5, Math.min(3.0, conditioning));

    // Recovery rates per minute
    const physicalRecoveryRate = 0.8 * (vitality / 25) * Math.sqrt(conditioning);
    const neuromuscularRecoveryRate = 0.6 * (reflex / 25) * Math.sqrt(conditioning);
    const mentalRecoveryRate = 0.7 * (mental / 25);
    const stressRecoveryRate = 0.5 * (immunity / 25);

    const recoveryCapacity = 1.0 * (vitality / 25) * (conditioning >= 1.0 ? 1.2 : 0.9);

    return {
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
