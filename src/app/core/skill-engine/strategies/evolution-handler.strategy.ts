import {
  ProficiencyLevel,
  SkillCapabilityModel,
} from '../models/skill-engine.models.js';

export interface EvolutionTriggerResult {
  canEvolve: boolean;
  targetSkillName?: string;
  targetDescription?: string;
  reason?: string;
}

export class SkillEvolutionStrategy {
  /**
   * Evaluates if a skill meets the conditions to evolve into an advanced capability dynamically without hardcoded maps.
   */
  public static evaluateEvolution(skill: SkillCapabilityModel): EvolutionTriggerResult {
    const requiredProficiency: ProficiencyLevel = 'PROFICIENT';

    if (
      this.isProficiencyAtLeast(skill.proficiency, requiredProficiency) &&
      (skill.mastery || 0) >= 0.8
    ) {
      const targetName = `${skill.name} Nâng Cao (Advanced)`;
      const targetDesc = `Bản tiến hóa nâng cao vượt trội của kỹ năng gốc ${skill.name}, tối ưu hóa hiệu suất và mở rộng giới hạn vận dụng chiến thuật.`;
      
      return {
        canEvolve: true,
        targetSkillName: targetName,
        targetDescription: targetDesc,
        reason: `Kỹ năng '${skill.name}' đã đạt độ thuần thục cao ${skill.proficiency} (${Math.round((skill.mastery || 0) * 100)}% Mastery) và tích lũy đủ kinh nghiệm thực chiến để tự tiến hóa.`,
      };
    }

    return { canEvolve: false };
  }

  private static isProficiencyAtLeast(current: ProficiencyLevel, target: ProficiencyLevel): boolean {
    const ranks: ProficiencyLevel[] = [
      'NONE',
      'BASIC',
      'FAMILIAR',
      'COMPETENT',
      'PROFICIENT',
      'EXPERT',
      'MASTER',
    ];
    return ranks.indexOf(current) >= ranks.indexOf(target);
  }
}
