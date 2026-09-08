import {
  AttributeAffinityVector,
  CharacterInferenceContext,
  ProficiencyLevel,
  SixAttributesVector,
} from '../models/skill-engine.models.js';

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
   * Evaluates the starting proficiency and developmental potential of a capability dynamically without hardcoded occupation strings.
   */
  public static evaluateStarting(
    capabilityName: string,
    evidence: string[],
    charContext: CharacterInferenceContext,
    affinity?: Partial<AttributeAffinityVector>
  ): ProficiencyEvaluationOutput {
    const basis: string[] = [];
    let score = 25; // Default baseline score

    const occ = (charContext.occupation || '').trim();
    const nameLower = capabilityName.toLowerCase();

    // 1. Dynamic Relevance Evaluation: If the capability shares words with the occupation, increase score
    if (occ) {
      const occWords = occ.toLowerCase().split(/[\s/]+/);
      const matchedWord = occWords.find(word => word.length > 2 && nameLower.includes(word));
      if (matchedWord) {
        score += 35;
        basis.push(`Nghề nghiệp chính (${charContext.occupation}) củng cố mức độ thuần thục cao cho năng lực này.`);
      }
    }

    // 2. Experience & Age Modifier
    const age = charContext.age || 25;
    if (age >= 30) {
      score += 10;
      basis.push(`Kinh nghiệm tích lũy qua năm tháng (Tuổi: ${age}).`);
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

    // 4. Map Score to Proficiency
    let proficiency: ProficiencyLevel = 'BASIC';
    let mastery = 0.2;

    if (score >= 60) {
      proficiency = 'PROFICIENT';
      mastery = 0.65;
    } else if (score >= 45) {
      proficiency = 'COMPETENT';
      mastery = 0.5;
    } else if (score >= 30) {
      proficiency = 'FAMILIAR';
      mastery = 0.35;
    } else {
      proficiency = 'BASIC';
      mastery = 0.2;
    }

    // 5. Evaluate Potential
    let potential: ProficiencyLevel = 'COMPETENT';
    const talentText = (charContext.humanTalents || '').trim();
    if (talentText.length > 3 || attributeBonus > 8) {
      potential = score >= 50 ? 'MASTER' : 'EXPERT';
      basis.push('Tư chất và tài năng bẩm sinh hỗ trợ khả năng đột phá lên đỉnh cao.');
    } else {
      potential = score >= 40 ? 'EXPERT' : 'PROFICIENT';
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
