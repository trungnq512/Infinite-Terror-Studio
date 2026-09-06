import {
  AcquisitionEvent,
  SkillCapabilityModel,
  ValidationResult,
  WorldCapabilityRules,
} from '../models/skill-engine.models';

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
   * Validates an acquired capability against world rules and source integrity in Phase 2.
   */
  public static validate(
    event: AcquisitionEvent,
    rules: WorldCapabilityRules = this.DEFAULT_LORD_GOD_RULES,
    existingSkills: SkillCapabilityModel[] = []
  ): ValidationResult {
    const name = event.intendedCapabilityName.trim();
    const desc = (event.description || '').trim();
    const lower = `${name} ${desc}`.toLowerCase();

    // 1. Check Magic & Spellcasting
    if (
      (lower.includes('magic') || lower.includes('phép thuật') || lower.includes('ma pháp') || lower.includes('fireball')) &&
      !rules.magic
    ) {
      return {
        status: 'INVALID',
        classification: 'IMPOSSIBLE',
        basis: ['Quy tắc thế giới không cho phép ma pháp / phép thuật'],
        reason: `Thế giới hiện tại đã vô hiệu hóa hệ thống ma pháp, không thể tiếp nhận kỹ năng '${name}'.`,
        normalized: false,
        confidence: 0.95,
      };
    }

    // 2. Check Psychic / Mental abilities
    if (
      (lower.includes('psychic') || lower.includes('tâm linh') || lower.includes('tinh thần lực') || lower.includes('telekinesis')) &&
      !rules.psychicAbilities
    ) {
      return {
        status: 'INVALID',
        classification: 'IMPOSSIBLE',
        basis: ['Quy tắc thế giới không cho phép năng lực tâm linh / niệm lực'],
        reason: `Thế giới hiện tại cấm năng lực tâm linh, không thể tiếp nhận '${name}'.`,
        normalized: false,
        confidence: 0.95,
      };
    }

    // 3. Check Supernatural Flight
    if (
      (lower.includes('flight') || lower.includes('bay lượn tự do')) &&
      !rules.flight
    ) {
      return {
        status: 'INVALID',
        classification: 'IMPOSSIBLE',
        basis: ['Quy tắc thế giới không cho phép bay lượn tự thân'],
        reason: `Quy tắc thế giới cấm khả năng bay tự thân không qua thiết bị.`,
        normalized: false,
        confidence: 0.95,
      };
    }

    // 4. Source & Provenance Check
    if (!event.source || !event.sourceName) {
      return {
        status: 'UNCERTAIN',
        classification: 'UNCOMMON',
        basis: ['Thiếu nguồn gốc thụ đắc rõ ràng'],
        reason: 'Kỹ năng thiếu thông tin nguồn gốc thụ đắc (Shop, Huấn luyện, Thầy dạy, Khám phá hoặc Thức tỉnh).',
        normalized: false,
        confidence: 0.7,
      };
    }

    return {
      status: 'VALID',
      classification: 'UNCOMMON',
      basis: [
        `Hợp lệ theo quy tắc thế giới (${rules.supernatural ? 'Cho phép Siêu nhiên' : 'Thế giới Thực'})`,
        `Nguồn thụ đắc xác thực: [${event.source}] ${event.sourceName}`,
      ],
      reason: 'Kỹ năng đáp ứng đầy đủ điều kiện quy tắc thế giới và có nguồn gốc rõ ràng.',
      normalized: false,
      confidence: 0.95,
    };
  }
}
