import {
  AttributeAffinityVector,
  CharacterInferenceContext,
  ProficiencyLevel,
  SixAttributesVector,
} from '../models/skill-engine.models';

export interface ProficiencyEvaluationOutput {
  proficiency: ProficiencyLevel;
  mastery: number;
  potential: ProficiencyLevel;
  basis: string[];
}

export class ProficiencyEvaluatorStrategy {
  private static readonly PROFICIENCY_RANKS: ProficiencyLevel[] = [
    'NONE',
    'BASIC',
    'FAMILIAR',
    'COMPETENT',
    'PROFICIENT',
    'EXPERT',
    'MASTER',
  ];

  /**
   * Evaluates the starting proficiency and developmental potential of a capability based on real evidence.
   */
  public static evaluateStarting(
    capabilityName: string,
    evidence: string[],
    charContext: CharacterInferenceContext,
    affinity?: Partial<AttributeAffinityVector>
  ): ProficiencyEvaluationOutput {
    const basis: string[] = [];
    let score = 25; // Default: FAMILIAR/COMPETENT baseline for plausible skills

    // 1. Occupation & Background Alignment
    const occ = (charContext.occupation || '').toLowerCase();
    const bg = `${charContext.background || ''} ${charContext.bgOrigin || ''}`.toLowerCase();
    const nameLower = capabilityName.toLowerCase();

    const isDirectlyRelatedToOccupation =
      (occ.includes('bác sĩ') || occ.includes('y tá') || occ.includes('paramedic')) && (nameLower.includes('y tế') || nameLower.includes('sơ cứu') || nameLower.includes('mổ'));
    const isCombatJob =
      (occ.includes('lính') || occ.includes('quân nhân') || occ.includes('công an') || occ.includes('sát thủ') || occ.includes('võ sư')) &&
      (nameLower.includes('bắn súng') || nameLower.includes('chiến đấu') || nameLower.includes('võ thuật') || nameLower.includes('né tránh'));
    const isTechJob =
      (occ.includes('lập trình') || occ.includes('kỹ sư') || occ.includes('thợ máy')) &&
      (nameLower.includes('lập trình') || nameLower.includes('cơ khí') || nameLower.includes('sửa chữa') || nameLower.includes('điện tử'));

    if (isDirectlyRelatedToOccupation || isCombatJob || isTechJob) {
      score += 35;
      basis.push(`Nghề nghiệp chính (${charContext.occupation}) củng cố mức độ thuần thục cao.`);
    }

    // 2. Experience & Age Modifier
    const age = charContext.age || 25;
    if (age >= 30) {
      score += 10;
      basis.push(`Kinh nghiệm tích lũy qua nhiều năm làm việc (Tuổi: ${age}).`);
    }

    // 3. Attribute Support Check
    const attrs = charContext.attributes || {};
    const insight = Number(attrs['insight'] || attrs['intelligence'] || 20);
    const dexterity = Number(attrs['dexterity'] || attrs['neuralReflex'] || 20);
    const strength = Number(attrs['strength'] || attrs['muscleStrength'] || 20);
    const spirit = Number(attrs['spirit'] || attrs['mentalForce'] || 20);

    let attributeBonus = 0;
    if (affinity) {
      if (affinity.insight && insight >= 25) attributeBonus += (insight - 20) * (affinity.insight * 2);
      if (affinity.dexterity && dexterity >= 25) attributeBonus += (dexterity - 20) * (affinity.dexterity * 2);
      if (affinity.strength && strength >= 25) attributeBonus += (strength - 20) * (affinity.strength * 2);
      if (affinity.spirit && spirit >= 25) attributeBonus += (spirit - 20) * (affinity.spirit * 2);
    }
    score += Math.min(20, attributeBonus);

    // 4. Map Score to Proficiency (Clamped strictly to avoid premature MASTER at Phase 1)
    let proficiency: ProficiencyLevel = 'BASIC';
    let mastery = 0.2;

    if (score >= 75) {
      proficiency = 'PROFICIENT';
      mastery = 0.65;
    } else if (score >= 55) {
      proficiency = 'COMPETENT';
      mastery = 0.5;
    } else if (score >= 35) {
      proficiency = 'FAMILIAR';
      mastery = 0.35;
    } else {
      proficiency = 'BASIC';
      mastery = 0.2;
    }

    // 5. Evaluate Potential (Can reach EXPERT or MASTER if talent/attributes support it)
    let potential: ProficiencyLevel = 'COMPETENT';
    const talentText = (charContext.humanTalents || '').toLowerCase();
    if (talentText.length > 5 || attributeBonus > 10) {
      potential = score >= 60 ? 'MASTER' : 'EXPERT';
      basis.push('Tư chất và tài năng bẩm sinh cho phép đạt tới đỉnh cao.');
    } else {
      potential = score >= 50 ? 'EXPERT' : 'PROFICIENT';
    }

    return {
      proficiency,
      mastery,
      potential,
      basis,
    };
  }

  /**
   * Advances proficiency through practice or milestone events.
   */
  public static advanceProficiency(
    current: ProficiencyLevel,
    currentMastery: number,
    gain: number,
    potential: ProficiencyLevel
  ): { proficiency: ProficiencyLevel; mastery: number; leveledUp: boolean } {
    const currentIdx = this.PROFICIENCY_RANKS.indexOf(current);
    const potentialIdx = this.PROFICIENCY_RANKS.indexOf(potential);

    let newMastery = currentMastery + gain;
    let newProficiency = current;
    let leveledUp = false;

    if (newMastery >= 1.0 && currentIdx < potentialIdx) {
      newProficiency = this.PROFICIENCY_RANKS[currentIdx + 1];
      newMastery = newMastery - 1.0;
      leveledUp = true;
    } else if (newMastery >= 1.0) {
      newMastery = 1.0; // Reached maximum potential
    }

    return {
      proficiency: newProficiency,
      mastery: Math.min(1.0, Math.max(0.0, Number(newMastery.toFixed(2)))),
      leveledUp,
    };
  }
}
