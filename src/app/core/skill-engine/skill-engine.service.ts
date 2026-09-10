import {
  AcquisitionEvent,
  AcquisitionResult,
  CandidateCapability,
  CharacterInferenceContext,
  SkillCapabilityModel,
  WorldCapabilityRules,
} from './models/skill-engine.models.js';
import { CapabilityInferenceStrategy } from './strategies/inference-handler.strategy.js';
import { HumanCapabilityValidatorStrategy } from './strategies/human-validation-handler.strategy.js';
import { ProficiencyEvaluatorStrategy } from './strategies/proficiency-evaluator.strategy.js';
import { WorldCapabilityValidatorStrategy } from './strategies/world-validation-handler.strategy.js';
import { SkillAcquisitionStrategy } from './strategies/acquisition-handler.strategy.js';
import { SkillEvolutionStrategy } from './strategies/evolution-handler.strategy.js';
import { SkillModel, SkillCategory, SkillRarity } from '../models/Skill.js';

export class SkillEngineService {
  /**
   * PHASE 1: Executes the starting capability pipeline for a new character.
   * Steps:
   * 1. Infer candidate capabilities from character context.
   * 2. Normalize and validate each candidate against the Human Capability Boundary.
   * 3. Evaluate starting proficiency and potential based on real evidence.
   * 4. Produce fully validated SkillCapabilityModel objects.
   */
  public static async inferStartingSkills(
    context: CharacterInferenceContext,
    aiInferenceHandler?: (context: CharacterInferenceContext) => Promise<CandidateCapability[]>
  ): Promise<SkillCapabilityModel[]> {
    const candidates = aiInferenceHandler
      ? await aiInferenceHandler(context)
      : await CapabilityInferenceStrategy.inferCandidateCapabilities(context);
    if (!candidates || candidates.length === 0) {
      throw new Error('[SkillEngineService] Không tìm thấy kỹ năng hợp lệ từ mô hình AI. Hệ thống không cho phép fallback.');
    }
    const validatedSkills: SkillCapabilityModel[] = [];

    for (let idx = 0; idx < candidates.length; idx++) {
      const candidate = candidates[idx];

      // Step A: Human Capability Validation & Normalization
      const valResult = HumanCapabilityValidatorStrategy.validate(candidate);

      // Reject IMPOSSIBLE abilities in Phase 1
      if (valResult.status === 'INVALID' || valResult.classification === 'IMPOSSIBLE') {
        continue;
      }

      const capabilityName = valResult.normalized && valResult.original
        ? valResult.original
        : candidate.name;

      // Step B: Proficiency & Potential Evaluation
      const profEval = ProficiencyEvaluatorStrategy.evaluateStarting(
        capabilityName,
        candidate.evidence,
        context,
        candidate.affinity
      );

      const timestamp = new Date().toISOString();

      const skill: SkillCapabilityModel = {
        id: `skill_start_${idx + 1}_${Math.random().toString(36).substring(2, 6)}`,
        name: capabilityName,
        originalName: candidate.name !== capabilityName ? candidate.name : undefined,
        type: candidate.type,
        category: candidate.category || 'TECHNICAL',
        origin: 'STARTING',
        phase: 1,

        proficiency: profEval.proficiency,
        mastery: profEval.mastery,
        potential: profEval.potential,

        rarity: valResult.classification,

        attributes: {
          strength: candidate.affinity?.strength ?? 0.1,
          spirit: candidate.affinity?.spirit ?? 0.2,
          dexterity: candidate.affinity?.dexterity ?? 0.3,
          luck: candidate.affinity?.luck ?? 0.05,
          insight: candidate.affinity?.insight ?? 0.3,
          soul: candidate.affinity?.soul ?? 0.05,
        },

        description: valResult.normalizedDescription || candidate.description,
        normalizedDescription: valResult.normalizedDescription,

        mechanics: [],
        limitations: [
          'Tuân thủ giới hạn sinh học và thể lực con người bình thường trong Phase 1.',
        ],
        requirements: [],
        evidence: [...candidate.evidence, ...profEval.basis],

        validation: valResult,

        potentialDevelopment: [
          `Có khả năng phát triển lên trình độ ${profEval.potential} qua rèn luyện thực chiến.`,
        ],

        createdAt: timestamp,
        updatedAt: timestamp,
      };

      validatedSkills.push(skill);
    }

    return validatedSkills;
  }

  /**
   * PHASE 2: Processes an acquired capability event (Shop, Training, Quest, Awakened).
   */
  public static processAcquiredSkill(
    event: AcquisitionEvent,
    rules: WorldCapabilityRules = WorldCapabilityValidatorStrategy.DEFAULT_LORD_GOD_RULES,
    existingSkills: SkillCapabilityModel[] = []
  ): AcquisitionResult {
    return SkillAcquisitionStrategy.processAcquisition(event, rules, existingSkills);
  }

  /**
   * Evaluates if a skill can evolve into a higher tier.
   */
  public static evaluateEvolution(skill: SkillCapabilityModel) {
    return SkillEvolutionStrategy.evaluateEvolution(skill);
  }

  /**
   * Semantic RAG Filtering: Returns skills relevant to a specific gameplay context.
   */
  public static getRelevantSkillsForContext(
    contextType: 'COMBAT' | 'SOCIAL' | 'CRAFTING' | 'SURVIVAL',
    skills: SkillCapabilityModel[]
  ): SkillCapabilityModel[] {
    if (!Array.isArray(skills)) return [];

    return skills.filter((s) => {
      const cat = s.category;
      const lowerName = s.name.toLowerCase();

      if (contextType === 'COMBAT') {
        return (
          cat === 'MARTIAL' ||
          cat === 'PHYSICAL' ||
          lowerName.includes('bắn súng') ||
          lowerName.includes('chiến đấu') ||
          lowerName.includes('bảo trì vũ khí')
        );
      }
      if (contextType === 'SOCIAL') {
        return (
          cat === 'SOCIAL' ||
          cat === 'BEHAVIORAL' ||
          lowerName.includes('vi biểu cảm') ||
          lowerName.includes('nói dối')
        );
      }
      if (contextType === 'CRAFTING') {
        return (
          cat === 'TECHNICAL' ||
          lowerName.includes('cơ khí') ||
          lowerName.includes('lập trình')
        );
      }
      if (contextType === 'SURVIVAL') {
        return (
          cat === 'SENSORY' ||
          cat === 'PERCEPTUAL' ||
          cat === 'MEMORY' ||
          lowerName.includes('sơ cứu') ||
          lowerName.includes('truy vết')
        );
      }
      return true;
    });
  }

  /**
   * Converts a SkillCapabilityModel into the UI-compatible SkillModel format.
   */
  public static toUiSkillModel(skill: SkillCapabilityModel): SkillModel {
    let category: SkillCategory = 'passive';
    if (skill.type === 'SKILL' && (skill.category === 'MARTIAL' || skill.category === 'TECHNICAL')) {
      category = 'active';
    }

    let rarity: SkillRarity = 'D';
    if (skill.rarity === 'EXTREMELY_RARE' || skill.rarity === 'RARE') rarity = 'B';
    else if (skill.rarity === 'UNCOMMON') rarity = 'C';
    else if (skill.rarity === 'COMMON') rarity = 'D';

    return {
      id: skill.id,
      name: skill.name,
      description: `${skill.description} [Cấp: ${skill.proficiency}]`,
      category,
      rarity,
      level: skill.proficiency === 'EXPERT' ? 3 : skill.proficiency === 'PROFICIENT' ? 2 : 1,
      unlockRequirement: skill.evidence[0] || '',
      tags: [skill.type, skill.category, skill.proficiency, skill.origin],
      action: 'add',
    };
  }

  /**
   * Converts an array of SkillCapabilityModels to UI SkillModels.
   */
  public static toUiSkillModelList(skills: SkillCapabilityModel[]): SkillModel[] {
    return (skills || []).map((s) => this.toUiSkillModel(s));
  }
}
