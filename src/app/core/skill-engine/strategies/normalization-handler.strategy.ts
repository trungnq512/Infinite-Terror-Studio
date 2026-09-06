import {
  CandidateCapability,
  ValidationResult,
} from '../models/skill-engine.models';
import { HUMAN_CAPABILITY_ONTOLOGY } from '../ontology/human-capability-ontology';

export interface NormalizationOutput {
  normalized: boolean;
  originalName: string;
  normalizedName: string;
  originalDescription: string;
  normalizedDescription: string;
  reason?: string;
}

export class SemanticNormalizerStrategy {
  /**
   * Normalizes an exaggerated or supernatural description into a realistic human biological/cognitive capability.
   */
  public static normalize(candidate: CandidateCapability): NormalizationOutput {
    const rawName = candidate.name.trim();
    const rawDesc = candidate.description.trim();
    const lowerName = rawName.toLowerCase();
    const lowerDesc = rawDesc.toLowerCase();

    // 1. Check direct match in Ontology for normalizationTarget
    for (const entry of HUMAN_CAPABILITY_ONTOLOGY) {
      if (
        entry.normalizationTarget &&
        (entry.aliases.some((alias) => lowerName.includes(alias.toLowerCase()) || lowerDesc.includes(alias.toLowerCase())))
      ) {
        return {
          normalized: true,
          originalName: rawName,
          normalizedName: entry.canonicalName,
          originalDescription: rawDesc,
          normalizedDescription: `${rawDesc} (Quy chuẩn thực tế: ${entry.normalizationTarget})`,
          reason: `Chuẩn hóa cách diễn đạt phóng đại thành hiện tượng thần kinh/sinh học có thật: ${entry.normalizationTarget}`,
        };
      }
    }

    // 2. Specific Heuristic Semantic Normalizations
    // Case A: Smell Emotions -> Olfactory physiological cue detection
    if (
      lowerName.includes('mùi cảm xúc') ||
      lowerName.includes('ngửi cảm xúc') ||
      lowerName.includes('smell emotion') ||
      lowerDesc.includes('ngửi được cảm xúc')
    ) {
      return {
        normalized: true,
        originalName: rawName,
        normalizedName: 'Khứu giác vi thể sinh học (Olfactory Cue Discrimination)',
        originalDescription: rawDesc,
        normalizedDescription:
          'Khả năng nhạy bén phân biệt các biến đổi sinh lý (mồ hôi, adrenaline, căng thẳng, bài tiết pheromone) qua mùi hương.',
        reason: 'Khứu giác con người không đọc được cảm xúc trừu tượng trực tiếp, nhưng nhận biết được thay đổi sinh học qua mùi.',
      };
    }

    // Case B: Lie Detection -> Behavioral Deception Detection
    if (
      lowerName.includes('phát hiện nói dối') ||
      lowerName.includes('biết ai nói dối') ||
      lowerName.includes('detect lie') ||
      lowerDesc.includes('biết chắc chắn nói dối')
    ) {
      return {
        normalized: true,
        originalName: rawName,
        normalizedName: 'Phân tích vi biểu cảm hành vi (Behavioral Deception Detection)',
        originalDescription: rawDesc,
        normalizedDescription:
          'Khả năng quan sát sự bất nhất giữa vi biểu cảm cơ mặt, ánh mắt, nhịp thở và cấu trúc ngữ điệu để phát hiện dấu hiệu bất thường.',
        reason: 'Không có khả năng phát hiện nói dối tuyệt đối 100%, quy chuẩn về phân tích hành vi và tâm lý học thực chứng.',
      };
    }

    // Case C: Photographic Memory -> Exceptional Visual Spatial Recall
    if (
      lowerName.includes('trí nhớ chụp ảnh') ||
      lowerName.includes('nhớ tuyệt đối') ||
      lowerName.includes('photographic memory') ||
      lowerDesc.includes('nhớ chính xác 100% mọi chi tiết')
    ) {
      return {
        normalized: true,
        originalName: rawName,
        normalizedName: 'Trí nhớ hình ảnh & Không gian vượt trội (Exceptional Visual Recall)',
        originalDescription: rawDesc,
        normalizedDescription:
          'Khả năng ghi nhớ và tái hiện cấu trúc thị giác, bản đồ và chi tiết không gian với độ chính xác cao hơn mức trung bình.',
        reason: 'Não bộ người không lưu trữ ảnh bitmap vô tận; chuẩn hóa về năng lực ghi nhớ thị giác vượt trội.',
      };
    }

    // Case D: Sixth sense / Danger Sense -> Environmental Subconscious Awareness
    if (
      lowerName.includes('giác quan thứ sáu') ||
      lowerName.includes('linh cảm nguy hiểm') ||
      lowerName.includes('danger sense') ||
      lowerName.includes('dự cảm cái chết')
    ) {
      return {
        normalized: true,
        originalName: rawName,
        normalizedName: 'Trực giác nhạy cảm từ tiềm thức (Subconscious Hazard Cue Perception)',
        originalDescription: rawDesc,
        normalizedDescription:
          'Khả năng tổng hợp vô thức các chi tiết môi trường nhỏ (âm thanh thay đổi, nhiệt độ, chuyển động ngoại vi) thành cảm giác cảnh báo.',
        reason: 'Trực giác người là kết quả của việc não bộ xử lý nhanh các tín hiệu cảm giác dưới ngưỡng ý thức.',
      };
    }

    // Default: Return as valid without normalization needed
    return {
      normalized: false,
      originalName: rawName,
      normalizedName: rawName,
      originalDescription: rawDesc,
      normalizedDescription: rawDesc,
    };
  }
}
