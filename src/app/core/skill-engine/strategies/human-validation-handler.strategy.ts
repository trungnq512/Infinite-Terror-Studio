import {
  CandidateCapability,
  CapabilityRarity,
  ValidationResult,
  ValidationStatus,
} from '../models/skill-engine.models';
import { SemanticNormalizerStrategy } from './normalization-handler.strategy';

export class HumanCapabilityValidatorStrategy {
  /**
   * Hard human biological impossibilities that cannot exist in Phase 1 (Ordinary Human Baseline).
   */
  private static readonly IMPOSSIBLE_PATTERNS = [
    /bay\s*lượn(\s*không\s*cần\s*thiết\s*bị)?/i,
    /dịch\s*chuyển\s*tức\s*thời|teleport/i,
    /tàng\s*hình\s*hoàn\s*toàn|invisibility/i,
    /nhìn\s*xuyên\s*thấu(\s*vật\s*thể)?|x-ray\s*vision/i,
    /đọc\s*(được\s*)?suy\s*nghĩ|telepathy|đọc\s*tâm/i,
    /ngưng\s*đọng\s*thời\s*gian|time\s*stop/i,
    /bất\s*tử|tái\s*sinh\s*tức\s*thì|instant\s*regeneration/i,
    /vô\s*hình|xuyên\s*tường|intangib/i,
    /phóng\s*ra\s*lửa|phun\s*lửa|chưởng\s*khí|fireball/i,
    /điều\s*khiển\s*sấm\s*sét|lôi\s*điện|telekinesis/i,
    /nhìn\s*hoàn\s*hảo\s*trong\s*bóng\s*tối\s*tuyệt\s*đối/i,
  ];

  /**
   * Validates a candidate capability against the 10 Human Capability Boundary dimensions.
   */
  public static validate(candidate: CandidateCapability): ValidationResult {
    // 1. First attempt semantic normalization
    const norm = SemanticNormalizerStrategy.normalize(candidate);
    const targetName = norm.normalizedName;
    const targetDesc = norm.normalizedDescription;

    // 2. Check against Hard Biological Impossibilities
    for (const pattern of this.IMPOSSIBLE_PATTERNS) {
      if (pattern.test(targetName) || pattern.test(targetDesc)) {
        // If normalization could not salvage it, mark as impossible
        if (!norm.normalized) {
          return {
            status: 'INVALID',
            classification: 'IMPOSSIBLE',
            basis: ['Vi phạm giới hạn sinh học và vật lý của con người bình thường (Phase 1)'],
            reason: `Năng lực '${candidate.name}' vượt quá giới hạn sinh lý người bình thường và không có diễn giải khoa học hợp lệ.`,
            normalized: false,
            original: candidate.name,
            confidence: 0.99,
          };
        }
      }
    }

    // 3. Determine Rarity & Basis
    const rarity = this.evaluateRarity(targetName, targetDesc, candidate.rarity);
    const basis = this.deriveBiologicalBasis(targetName, targetDesc, rarity);

    const status: ValidationStatus = norm.normalized
      ? 'VALID_AFTER_NORMALIZATION'
      : 'VALID';

    return {
      status,
      classification: rarity,
      basis,
      reason: norm.normalized ? norm.reason : 'Năng lực hoàn toàn nằm trong giới hạn tiềm năng sinh học của con người.',
      normalized: norm.normalized,
      original: norm.originalName,
      normalizedDescription: norm.normalizedDescription,
      confidence: 0.95,
    };
  }

  private static evaluateRarity(name: string, desc: string, suggestedRarity?: CapabilityRarity): CapabilityRarity {
    if (suggestedRarity && suggestedRarity !== 'IMPOSSIBLE') {
      return suggestedRarity;
    }

    const lower = `${name} ${desc}`.toLowerCase();

    if (
      lower.includes('chromesthesia') ||
      lower.includes('synesthesia') ||
      lower.includes('trực giác') ||
      lower.includes('cảm quan') ||
      lower.includes('tuyệt đối') ||
      lower.includes('cực kỳ hiếm')
    ) {
      return 'RARE';
    }

    if (
      lower.includes('phân giải') ||
      lower.includes('nhạy bén') ||
      lower.includes('vi biểu cảm') ||
      lower.includes('không gian') ||
      lower.includes('tinh vi')
    ) {
      return 'UNCOMMON';
    }

    return 'COMMON';
  }

  private static deriveBiologicalBasis(name: string, desc: string, rarity: CapabilityRarity): string[] {
    const basis: string[] = [
      'Cơ chế sinh học thần kinh người bình thường',
      'Được bồi dưỡng qua kinh nghiệm sống, nghề nghiệp hoặc rèn luyện thể chất/tâm lý',
    ];

    if (rarity === 'RARE' || rarity === 'EXTREMELY_RARE') {
      basis.push('Biến dị thụ thể cảm giác hoặc cấu trúc liên kết vỏ não bẩm sinh hợp lý');
    }

    return basis;
  }
}
