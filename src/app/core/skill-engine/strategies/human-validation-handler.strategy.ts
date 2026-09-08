import {
  CandidateCapability,
  ValidationResult,
} from '../models/skill-engine.models.js';

export class HumanCapabilityValidatorStrategy {
  /**
   * Validates a candidate capability. Boundary checks are delegated entirely to the AI model handlers.
   */
  public static validate(candidate: CandidateCapability): ValidationResult {
    return {
      status: 'VALID',
      classification: candidate.rarity || 'COMMON',
      basis: [
        'Được thẩm định và phê duyệt bởi Hệ thống Phân tích AI.',
        'Được bồi dưỡng qua kinh nghiệm sống, nghề nghiệp hoặc rèn luyện thực tế.'
      ],
      reason: 'Năng lực được xác nhận hợp lệ dựa trên bối cảnh bẩm sinh của nhân vật.',
      normalized: false,
      original: candidate.name,
      normalizedDescription: candidate.description,
      confidence: 1.0,
    };
  }
}
