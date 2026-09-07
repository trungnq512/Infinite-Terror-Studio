import {
  CandidateCapability,
  CharacterInferenceContext,
} from '../models/skill-engine.models';

export class CapabilityInferenceStrategy {
  /**
   * Infers plausible candidate capabilities for Phase 1 based on character context.
   */
  public static inferCandidateCapabilities(
    charContext: CharacterInferenceContext
  ): CandidateCapability[] {
    const candidates: CandidateCapability[] = [];

    // 1. Occupation-based dynamic inference
    if (charContext.occupation && charContext.occupation.trim()) {
      candidates.push({
        name: `Nghiệp vụ ${charContext.occupation.trim()}`,
        type: 'SKILL',
        category: 'TECHNICAL',
        description: `Kỹ năng và tri thức chuyên môn tích lũy từ công việc thực tế: ${charContext.occupation}.`,
        evidence: [`Nghề nghiệp: ${charContext.occupation}`],
        suggestedProficiency: 'PROFICIENT',
        suggestedPotential: 'EXPERT',
      });
    }

    // 2. Talent-based dynamic inference
    if (charContext.humanTalents && charContext.humanTalents.trim()) {
      const talentsList = charContext.humanTalents
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      for (const talent of talentsList) {
        candidates.push({
          name: talent,
          type: 'CAPABILITY',
          category: 'COGNITIVE',
          description: `Năng lực và phản xạ tự nhiên phát triển từ tài lẻ bẩm sinh: ${talent}.`,
          evidence: [`Tài năng bẩm sinh: ${talent}`],
          suggestedProficiency: 'COMPETENT',
          suggestedPotential: 'EXPERT',
        });
      }
    }

    // 3. Fallback: Always ensure at least one baseline human capability
    if (candidates.length === 0) {
      candidates.push({
        name: 'Quan sát & Nhận diện quy luật bối cảnh',
        type: 'CAPABILITY',
        category: 'COGNITIVE',
        description: 'Khả năng tập trung quan sát các chi tiết nổi bật trong môi trường sống.',
        evidence: ['Bản năng sinh tồn con người bình thường'],
        suggestedProficiency: 'BASIC',
        suggestedPotential: 'COMPETENT',
      });
    }

    return candidates;
  }
}
