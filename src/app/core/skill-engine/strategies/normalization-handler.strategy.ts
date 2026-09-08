import {
  CandidateCapability,
} from '../models/skill-engine.models.js';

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
   * Normalizes an exaggerated or supernatural description. Bypasses hardcoded rules in favor of direct AI parsing.
   */
  public static normalize(candidate: CandidateCapability): NormalizationOutput {
    const rawName = (candidate.name || '').trim();
    const rawDesc = (candidate.description || '').trim();

    return {
      normalized: false,
      originalName: rawName,
      normalizedName: rawName,
      originalDescription: rawDesc,
      normalizedDescription: rawDesc,
    };
  }
}
