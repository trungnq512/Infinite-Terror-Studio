import { NPCModel, RelationshipState, RelationshipEvent, CharacterPersonality } from '../../app/core/models/NPC.js';
import { AuditorLightService } from './auditor-light.service.js';

export interface ImpactfulNarrativeEvent {
  eventSeq: number;
  actorId: string;
  targetId: string;
  action: string;
  context: string;
  category: 'combat_action' | 'resource_sharing' | 'leadership_tactic' | 'dialogue_confession' | 'betrayal_abandon' | 'routine' | string;
  significance: number; // 0.0 to 1.0 (>= 0.25 considered impactful)
  perceivedIntent?: string;
  demonstratedProof?: string;
  respectActionDemonstrated?: boolean;
  mutualAttractionSignals?: boolean;
  isLifeThreateningDanger?: boolean;
}

export interface ProposedRelationshipDeltas {
  trust?: number;
  respect?: number;
  familiarity?: number;
  attraction?: number;
  affection?: number;
  resentment?: number;
}

export interface RelationshipAuditResult {
  approved: boolean;
  auditScore: number;
  sanitizedDeltas: ProposedRelationshipDeltas;
  issues: string[];
  rejectionReason?: string;
}

export interface RelationshipUpdateResult {
  updatedState: RelationshipState;
  appliedDeltas: ProposedRelationshipDeltas;
  event: RelationshipEvent;
  audit: RelationshipAuditResult;
  isHighImpactMemory: boolean;
  memoryNarrative?: string;
}

/**
 * RelationshipManager:
 * Tracks Trust, Respect, Familiarity, and Attraction metrics using a non-linear decay/growth algorithm.
 * Enforces that all increments/decrements are tied to specific, impactful narrative events
 * and validated by the 'Auditor' before updating state to prevent arbitrary changes.
 */
export class RelationshipManagerService {
  /**
   * Applies non-linear growth math with asymptotic saturation.
   * As current metric approaches 100, increments encounter increasing resistance.
   */
  public static calculateNonLinearGrowth(current: number, baseDelta: number, resistancePower: number = 1.2): number {
    if (baseDelta <= 0) return 0;
    const clampedCurrent = Math.max(0, Math.min(100, current));
    const headroom = Math.max(0, 100 - clampedCurrent) / 100;
    const effectiveGrowth = baseDelta * Math.pow(headroom, resistancePower);
    return Math.round(effectiveGrowth * 100) / 100;
  }

  /**
   * Applies non-linear decay math with quadratic penalty on severe negative actions.
   */
  public static calculateNonLinearDecay(current: number, baseDelta: number, severity: number = 0.5): number {
    if (baseDelta >= 0) return 0;
    // baseDelta is negative
    const severityFactor = 1 + Math.pow(severity, 2) * 1.5;
    const acceleratedDecay = baseDelta * severityFactor;
    return Math.round(acceleratedDecay * 100) / 100;
  }

  /**
   * Calculates passive temporal regression towards baseline for inactive turns.
   */
  public static calculatePassiveRegression(current: number, baseline: number = 50): number {
    const diff = current - baseline;
    if (Math.abs(diff) < 1.0) return 0;
    const sign = diff > 0 ? -1 : 1;
    const distanceFactor = Math.pow(Math.min(1, Math.abs(diff) / 50), 1.2);
    const regression = sign * 0.25 * distanceFactor;
    return Math.round(regression * 100) / 100;
  }

  /**
   * Validates a proposed relationship update against narrative events via the Auditor.
   * Prevents arbitrary, ungrounded, or unverified changes.
   */
  public static auditRelationshipProposal(
    current: RelationshipState,
    proposed: ProposedRelationshipDeltas,
    event: ImpactfulNarrativeEvent,
    personality?: CharacterPersonality
  ): RelationshipAuditResult {
    const issues: string[] = [];
    const sanitized: ProposedRelationshipDeltas = { ...proposed };

    // 1. Requirement: Must be tied to a specific narrative event
    if (!event || !event.action || event.action.trim().length === 0) {
      return {
        approved: false,
        auditScore: 0,
        sanitizedDeltas: { trust: 0, respect: 0, familiarity: 0, attraction: 0, affection: 0, resentment: 0 },
        issues: ['Không có sự kiện narrative cụ thể chứng minh cho thay đổi quan hệ.'],
        rejectionReason: 'Thiếu sự kiện diễn biến cụ thể (Tied narrative event missing).',
      };
    }

    // 2. Trust Audit (Pillar 1: Trust is not easy to earn)
    const rawTrust = proposed.trust || 0;
    if (rawTrust > 0) {
      const isProofValid = event.category === 'combat_action' ||
        event.category === 'resource_sharing' ||
        (event.demonstratedProof && /cứu|chia sẻ|hỗ trợ sinh tử|bọc lót/i.test(event.demonstratedProof));

      if (!isProofValid && event.category === 'routine') {
        issues.push('Độ Tin Cậy (Trust) bị từ chối: Lời nói xã giao hoặc chào hỏi không làm tăng tin cậy.');
        sanitized.trust = 0;
      } else if (rawTrust > 12) {
        issues.push(`Độ Tin Cậy tăng quá lớn (+${rawTrust}) trong 1 lượt; điều chỉnh về ngưỡng an toàn (+8.0).`);
        sanitized.trust = 8.0;
      }
    }

    // 3. Respect Audit (Pillar 2: Respect requires action)
    const rawRespect = proposed.respect || 0;
    if (rawRespect > 0) {
      const hasAction = event.respectActionDemonstrated ||
        event.category === 'combat_action' ||
        event.category === 'leadership_tactic' ||
        (event.demonstratedProof && /dũng cảm|chỉ huy|chiến đấu|vượt bẫy/i.test(event.demonstratedProof));

      if (!hasAction) {
        issues.push('Kính Trọng (Respect) bị từ chối: Cần hành động thực chứng năng lực hoặc lãnh đạo quả cảm.');
        sanitized.respect = 0;
      } else if (rawRespect > 10) {
        issues.push(`Kính Trọng tăng quá nhanh (+${rawRespect}); điều chỉnh trần tối đa (+7.0).`);
        sanitized.respect = 7.0;
      }
    }

    // 4. Familiarity Audit (Pillar 3: Familiarity takes time)
    const rawFam = proposed.familiarity || 0;
    if (rawFam > 0) {
      if (rawFam > 2.5) {
        issues.push(`Thân Thuộc (Familiarity) vượt trần tăng trưởng lượt (+${rawFam} > 2.5); điều chỉnh về +2.0.`);
        sanitized.familiarity = 2.0;
      }
    }

    // 5. Attraction Audit (Pillar 4: Attraction must be mutual)
    const rawAttr = proposed.attraction || 0;
    if (rawAttr > 0) {
      const currentTrust = current.trust ?? 50;
      const currentFam = current.familiarity ?? 30;
      const currentResent = current.resentment ?? 0;

      if (currentTrust < 30 || currentFam < 20 || currentResent > 25) {
        issues.push(`Thu Hút (Attraction) bị khóa: Chưa đạt điều kiện tiên quyết (Trust: ${currentTrust}/30, Fam: ${currentFam}/20, Resent: ${currentResent}/25).`);
        sanitized.attraction = 0;
      } else if (event.isLifeThreateningDanger) {
        issues.push('Thu Hút bị chặn: Đang trong tình huống sinh tử đẫm máu hoặc hoảng loạn.');
        sanitized.attraction = 0;
      } else if (!event.mutualAttractionSignals) {
        issues.push('Thu Hút bị chặn: Thiếu tín hiệu cảm xúc tương thích hai chiều.');
        sanitized.attraction = 0;
      }
    }

    const auditScore = Math.max(0, 100 - issues.length * 25);
    return {
      approved: issues.length === 0 || auditScore >= 50,
      auditScore,
      sanitizedDeltas: sanitized,
      issues,
    };
  }

  /**
   * Evaluates, validates, and commits a non-linear relationship update to the NPC.
   */
  public static applyValidatedUpdate(
    npc: NPCModel,
    rawDeltas: ProposedRelationshipDeltas,
    narrativeEvent: ImpactfulNarrativeEvent
  ): RelationshipUpdateResult {
    const currentState: RelationshipState = npc.relationship || {
      trust: npc.trust ?? 50,
      affection: npc.affection ?? 50,
      respect: 50,
      attraction: 20,
      familiarity: 25,
      resentment: 0,
    };

    // 1. Auditor Validation Pass
    const audit = this.auditRelationshipProposal(
      currentState,
      rawDeltas,
      narrativeEvent,
      npc.personality
    );

    const validatedDeltas = audit.sanitizedDeltas;

    // 2. Non-linear Growth & Decay Application
    let effectiveTrustDelta = 0;
    if ((validatedDeltas.trust || 0) > 0) {
      effectiveTrustDelta = this.calculateNonLinearGrowth(currentState.trust, validatedDeltas.trust!, 1.3);
    } else if ((validatedDeltas.trust || 0) < 0) {
      effectiveTrustDelta = this.calculateNonLinearDecay(currentState.trust, validatedDeltas.trust!, narrativeEvent.significance);
    }

    let effectiveRespectDelta = 0;
    if ((validatedDeltas.respect || 0) > 0) {
      effectiveRespectDelta = this.calculateNonLinearGrowth(currentState.respect, validatedDeltas.respect!, 1.2);
    } else if ((validatedDeltas.respect || 0) < 0) {
      effectiveRespectDelta = this.calculateNonLinearDecay(currentState.respect, validatedDeltas.respect!, narrativeEvent.significance);
    }

    let effectiveFamDelta = 0;
    if ((validatedDeltas.familiarity || 0) > 0) {
      effectiveFamDelta = this.calculateNonLinearGrowth(currentState.familiarity, validatedDeltas.familiarity!, 1.0);
    } else if ((validatedDeltas.familiarity || 0) < 0) {
      effectiveFamDelta = validatedDeltas.familiarity!;
    }

    let effectiveAttrDelta = 0;
    if ((validatedDeltas.attraction || 0) > 0) {
      effectiveAttrDelta = this.calculateNonLinearGrowth(currentState.attraction, validatedDeltas.attraction!, 1.1);
    } else if ((validatedDeltas.attraction || 0) < 0) {
      effectiveAttrDelta = validatedDeltas.attraction!;
    }

    let effectiveAffectionDelta = 0;
    if ((validatedDeltas.affection || 0) > 0) {
      effectiveAffectionDelta = this.calculateNonLinearGrowth(currentState.affection, validatedDeltas.affection!, 1.15);
    } else if ((validatedDeltas.affection || 0) < 0) {
      effectiveAffectionDelta = this.calculateNonLinearDecay(currentState.affection, validatedDeltas.affection!, narrativeEvent.significance);
    }

    let effectiveResentDelta = 0;
    if ((validatedDeltas.resentment || 0) > 0) {
      effectiveResentDelta = Math.round((validatedDeltas.resentment! * (1 + narrativeEvent.significance * 0.8)) * 100) / 100;
    } else if ((validatedDeltas.resentment || 0) < 0) {
      effectiveResentDelta = validatedDeltas.resentment!;
    }

    // 3. Compute Updated State
    const clamp100 = (v: number) => Math.round(Math.max(0, Math.min(100, v)) * 10) / 10;
    const updatedState: RelationshipState = {
      trust: clamp100(currentState.trust + effectiveTrustDelta),
      respect: clamp100(currentState.respect + effectiveRespectDelta),
      familiarity: clamp100(currentState.familiarity + effectiveFamDelta),
      attraction: clamp100(currentState.attraction + effectiveAttrDelta),
      affection: clamp100(currentState.affection + effectiveAffectionDelta),
      resentment: clamp100(currentState.resentment + effectiveResentDelta),
    };

    // 4. Create Structured Event
    const event: RelationshipEvent = {
      timestamp: Date.now(),
      actorId: narrativeEvent.actorId,
      targetId: narrativeEvent.targetId,
      action: narrativeEvent.action,
      context: narrativeEvent.context,
      perceivedIntent: narrativeEvent.perceivedIntent,
      trustDelta: effectiveTrustDelta,
      respectDelta: effectiveRespectDelta,
      familiarityDelta: effectiveFamDelta,
      attractionDelta: effectiveAttrDelta,
      affectionDelta: effectiveAffectionDelta,
      resentmentDelta: effectiveResentDelta,
      significance: narrativeEvent.significance,
      memoryImportance: narrativeEvent.significance >= 0.6 ? 0.8 : 0.2,
      reasoningSummary: audit.issues.length > 0 ? `Đã xác thực qua Auditor: ${audit.issues.join('; ')}` : 'Xác thực chuẩn qua Auditor.',
    };

    const isHighImpactMemory = narrativeEvent.significance >= 0.6 || Math.abs(effectiveTrustDelta) >= 6 || Math.abs(effectiveRespectDelta) >= 6;
    let memoryNarrative: string | undefined;
    if (isHighImpactMemory) {
      memoryNarrative = `[Kỷ niệm sâu sắc - Sự kiện #${narrativeEvent.eventSeq}] Trong biến cố "${narrativeEvent.action}", tương tác giữa hai bên đã để lại dấu ấn: Trust ${effectiveTrustDelta > 0 ? '+' : ''}${effectiveTrustDelta}, Respect ${effectiveRespectDelta > 0 ? '+' : ''}${effectiveRespectDelta}.`;
    }

    return {
      updatedState,
      appliedDeltas: {
        trust: effectiveTrustDelta,
        respect: effectiveRespectDelta,
        familiarity: effectiveFamDelta,
        attraction: effectiveAttrDelta,
        affection: effectiveAffectionDelta,
        resentment: effectiveResentDelta,
      },
      event,
      audit,
      isHighImpactMemory,
      memoryNarrative,
    };
  }
}
