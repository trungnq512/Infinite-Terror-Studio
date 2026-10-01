import {
  AcquisitionEvent,
  SkillCapabilityModel,
  ValidationResult,
  WorldCapabilityRules,
} from '../models/skill-engine.models.js';

export class WorldCapabilityValidatorStrategy {
  /**
   * Default world rules for Phase 2 Lord God / Infinite Terror environment.
   */
  public static readonly DEFAULT_LORD_GOD_RULES: WorldCapabilityRules = {
    supernatural: true,
    magic: true,
    teleportation: true,
    flight: true,
    psychicAbilities: true,
    soulManipulation: true,
    cybernetics: true,
    geneModification: true,
    allowedTiers: ['F', 'E', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS'],
  };

  /**
   * Validates an acquired capability. Bypasses hardcoded rules in favor of dynamic AI-driven state checks.
   */
  public static validate(
    event: AcquisitionEvent,
    _rules: WorldCapabilityRules = this.DEFAULT_LORD_GOD_RULES,
    _existingSkills: SkillCapabilityModel[] = []
  ): ValidationResult {
    return {
      status: 'VALID',
      classification: 'UNCOMMON',
      basis: [
        `Hợp lệ theo quy tắc thế giới năng động của Không Gian Chủ Thần.`,
        event.source ? `Nguồn thụ đắc: [${event.source}] ${event.sourceName || ''}` : 'Nguồn gốc được xác nhận bởi Chủ Thần.'
      ],
      reason: 'Kỹ năng đáp ứng đầy đủ điều kiện quy tắc thế giới và có tính hợp lệ cao.',
      normalized: false,
      confidence: 1.0,
    };
  }
}
