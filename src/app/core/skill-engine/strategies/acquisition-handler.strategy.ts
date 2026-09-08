import {
  AcquisitionEvent,
  AcquisitionResult,
  CapabilityOrigin,
  SkillCapabilityModel,
  ValidationResult,
  WorldCapabilityRules,
} from '../models/skill-engine.models.js';
import { ProficiencyEvaluatorStrategy } from './proficiency-evaluator.strategy.js';
import { WorldCapabilityValidatorStrategy } from './world-validation-handler.strategy.js';

export class SkillAcquisitionStrategy {
  /**
   * Processes Phase 2 skill acquisition from various sources (Shop, Training, Books, Observation, Awakened, Event).
   */
  public static processAcquisition(
    event: AcquisitionEvent,
    rules: WorldCapabilityRules = WorldCapabilityValidatorStrategy.DEFAULT_LORD_GOD_RULES,
    existingSkills: SkillCapabilityModel[] = []
  ): AcquisitionResult {
    // 1. Validate capability against current world rules and source integrity
    const validation = WorldCapabilityValidatorStrategy.validate(event, rules, existingSkills);

    if (validation.status === 'INVALID') {
      return {
        success: false,
        validation,
        reason: validation.reason,
      };
    }

    // 2. Map AcquisitionSourceType to CapabilityOrigin
    let origin: CapabilityOrigin = 'ACQUIRED';
    if (event.source === 'SHOP') origin = 'ACQUIRED';
    else if (event.source === 'AWAKENING') origin = 'AWAKENED';
    else if (event.source === 'EVOLVED') origin = 'EVOLVED';
    else if (event.source === 'GRANTED') origin = 'GRANTED';
    else if (event.source === 'DISCOVERED') origin = 'DISCOVERED';

    const timestamp = event.timestamp || new Date().toISOString();
    const id = `skill_acq_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

    // 3. Determine initial acquired proficiency
    const initialProficiency = event.source === 'SHOP' ? 'COMPETENT' : 'BASIC';
    const potential = 'EXPERT';

    const newSkill: SkillCapabilityModel = {
      id,
      name: event.intendedCapabilityName.trim(),
      type: 'SKILL',
      category: 'TECHNICAL',
      origin,
      phase: 2,
      proficiency: initialProficiency,
      mastery: 0.25,
      potential,
      rarity: validation.classification || 'UNCOMMON',
      attributes: {
        strength: 0.15,
        spirit: 0.2,
        dexterity: 0.3,
        luck: 0.05,
        insight: 0.25,
        soul: 0.05,
      },
      description: event.description || `Kỹ năng nhận được từ ${event.sourceName} (${event.source}).`,
      mechanics: [],
      limitations: [],
      requirements: [],
      evidence: [
        `Nguồn thụ đắc: [${event.source}] ${event.sourceName}`,
        event.evidence || `Thụ đắc vào thời điểm ${timestamp}`,
      ],
      validation,
      potentialDevelopment: [
        `Tăng cường độ thuần thục qua rèn luyện thực chiến từ ${initialProficiency} lên ${potential}`,
      ],
      createdAt: timestamp,
      updatedAt: timestamp,
    };

    return {
      success: true,
      skill: newSkill,
      validation,
      reason: `Thụ đắc kỹ năng '${newSkill.name}' thành công từ nguồn [${event.source}] ${event.sourceName}.`,
    };
  }
}
