import {
  ProficiencyLevel,
  SkillCapabilityModel,
} from '../models/skill-engine.models';

export interface EvolutionTriggerResult {
  canEvolve: boolean;
  targetSkillName?: string;
  targetDescription?: string;
  reason?: string;
}

export class SkillEvolutionStrategy {
  /**
   * Predefined organic skill evolution paths.
   */
  private static readonly EVOLUTION_MAP: Record<
    string,
    { targetName: string; targetDesc: string; requiredProficiency: ProficiencyLevel }
  > = {
    'truy vết dã ngoại': {
      targetName: 'Truy vết & Phân tích mùi hương vi thể (Scent Tracking & Analysis)',
      targetDesc: 'Tiến hóa từ truy vết thị giác cơ bản sang kết hợp định vị mùi hương và đọc dấu vết sinh học dã chiến.',
      requiredProficiency: 'PROFICIENT',
    },
    'sơ cứu chấn thương': {
      targetName: 'Phẫu thuật cấp cứu & Ứng phó thảm họa dã chiến (Advanced Field Trauma Surgery)',
      targetDesc: 'Khả năng xử lý các ca chấn thương đứt lìa, tổn thương nội tạng và duy trì huyết động trong điều kiện hiểm nghèo.',
      requiredProficiency: 'PROFICIENT',
    },
    'tháo lắp & bảo trì vũ khí': {
      targetName: 'Kỹ thuật viên vũ khí & Tùy biến hỏa lực dã chiến (Field Gunsmith & Combat Customization)',
      targetDesc: 'Chế tác, căn chỉnh độ chụm và khắc phục mọi sự cố vũ khí nóng trong chiến đấu dồn dập.',
      requiredProficiency: 'PROFICIENT',
    },
    'quan sát vi biểu cảm': {
      targetName: 'Đọc vị tâm lý & Thao túng đàm phán chiến thuật (Psychological Profiling & Tactical Negotiation)',
      targetDesc: 'Đọc vị ý đồ đối phương trong tích tắc và định hướng đối thoại để đạt lợi thế sinh tồn.',
      requiredProficiency: 'EXPERT',
    },
  };

  /**
   * Evaluates if a skill meets the conditions to evolve into an advanced capability.
   */
  public static evaluateEvolution(skill: SkillCapabilityModel): EvolutionTriggerResult {
    const lower = skill.name.toLowerCase();

    for (const [key, evo] of Object.entries(this.EVOLUTION_MAP)) {
      if (lower.includes(key)) {
        if (
          this.isProficiencyAtLeast(skill.proficiency, evo.requiredProficiency) &&
          skill.mastery >= 0.8
        ) {
          return {
            canEvolve: true,
            targetSkillName: evo.targetName,
            targetDescription: evo.targetDesc,
            reason: `Kỹ năng '${skill.name}' đã đạt mức độ thuần thục ${skill.proficiency} (${Math.round(skill.mastery * 100)}% Mastery), hội đủ điều kiện tiến hóa.`,
          };
        }
      }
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
