import {
  RelationshipState,
  CharacterPersonality,
  RelationshipEvent,
  ActionRelationshipInterpretation,
  RelationshipSnapshot,
  RelationshipUtil,
} from '../models/relationship.models.js';

export interface EvaluateRelationshipInput {
  actorId: string;
  targetId: string;
  action: string;
  context: string;
  targetPersonality: CharacterPersonality;
  currentRelationship: RelationshipState;
  baselineAffection?: number;
  currentEmotionalState?: string;
  recentHistory?: RelationshipEvent[];
  interpretation?: ActionRelationshipInterpretation;
  eventSeq?: number;
}

export interface RelationshipEvaluationResult {
  updatedRelationship: RelationshipState;
  deltas: {
    affection: number;
    trust: number;
    respect: number;
    attraction: number;
    familiarity: number;
    resentment: number;
  };
  event: RelationshipEvent;
  isHighImpactMemory: boolean;
  generatedMemoryNarrative?: string;
}

export class RelationshipEngineService {
  /**
   * Deterministically evaluates the emotional consequence of an action on a target character
   * and computes fine-grained, human-like continuous relationship state deltas.
   */
  public static evaluateAction(input: EvaluateRelationshipInput): RelationshipEvaluationResult {
    const {
      actorId,
      targetId,
      action,
      context,
      targetPersonality,
      currentRelationship,
      baselineAffection = 50.0,
      currentEmotionalState = 'Tỉnh táo',
      recentHistory = [],
      interpretation,
      eventSeq = Date.now(),
    } = input;

    const interp = interpretation || {
      npcId: targetId,
      action,
      perceivedIntent: 'Hành động thông thường',
      emotionalImpact: { positive: 0.1, negative: 0.0 },
      significance: 0.2,
      memoryImportance: 0.1,
    };

    const positiveImpact = Math.max(0, Math.min(1.0, interp.emotionalImpact?.positive ?? 0.1));
    const negativeImpact = Math.max(0, Math.min(1.0, interp.emotionalImpact?.negative ?? 0.0));
    const significance = Math.max(0.05, Math.min(1.0, interp.significance ?? 0.2));
    const memoryImportance = Math.max(0.0, Math.min(1.0, interp.memoryImportance ?? 0.1));
    const perceivedIntent = interp.perceivedIntent || 'Tương tác trực tiếp';

    // 1. Personality Modifiers (0.5 to 1.5 scale)
    const kindnessMod = (targetPersonality.kindness ?? 50) / 50.0;
    const suspicionMod = (targetPersonality.suspicion ?? 50) / 50.0;
    const empathyMod = (targetPersonality.empathy ?? 50) / 50.0;
    const prideMod = (targetPersonality.pride ?? 50) / 50.0;
    const forgivenessMod = (targetPersonality.forgiveness ?? 50) / 50.0;
    const trustfulnessMod = (targetPersonality.trustfulness ?? 50) / 50.0;

    // 2. Anti-Exploit / Diminishing Returns check on repeated similar actions
    const repetitionMultiplier = this.calculateRepetitionMultiplier(action, recentHistory);

    // 3. Current Emotional State Modifier
    const emotionalStateMod = this.getEmotionalStateModifier(currentEmotionalState, positiveImpact, negativeImpact);

    // 4. Relationship Inertia: Stronger established bonds resist minor fluctuations
    const establishedBondStrength = (currentRelationship.affection + currentRelationship.trust) / 200.0; // 0 to 1
    const inertiaResistance = significance >= 0.7 ? 1.0 : (1.0 - establishedBondStrength * 0.45); // up to 45% resistance for minor actions

    // 5. Calculate Base Deltas using continuous formula
    // Net emotional pulse (-1.0 to +1.0)
    const netPulse = (positiveImpact - negativeImpact * (1.0 + (suspicionMod - 1.0) * 0.4));

    // Affection Delta
    let rawAffectionDelta = 0;
    if (netPulse >= 0) {
      rawAffectionDelta = netPulse * 6.0 * kindnessMod * emotionalStateMod * repetitionMultiplier * significance * inertiaResistance;
    } else {
      // Negative reactions amplified if pride or suspicion is high
      const severityAmplifier = 1.0 + (prideMod - 1.0) * 0.3;
      rawAffectionDelta = netPulse * 9.0 * severityAmplifier * emotionalStateMod * significance;
    }

    // Trust Delta
    let rawTrustDelta = 0;
    if (netPulse >= 0) {
      // Trust grows slower than affection
      rawTrustDelta = netPulse * 4.5 * trustfulnessMod * repetitionMultiplier * significance * (1.0 / (suspicionMod > 0 ? suspicionMod : 1.0));
    } else {
      // Trust collapses faster than affection on negative events / betrayal
      rawTrustDelta = netPulse * 12.0 * suspicionMod * significance;
    }

    // Respect Delta
    const competenceOrBraveryBonus = (positiveImpact > 0.6 || significance > 0.6) ? 1.2 : 0.8;
    const rawRespectDelta = netPulse * 5.0 * competenceOrBraveryBonus * repetitionMultiplier * significance;

    // Attraction Delta (Subtle personal resonance)
    const romanticMod = (targetPersonality.romanticism ?? 40) / 50.0;
    const rawAttractionDelta = netPulse > 0 
      ? netPulse * 3.0 * romanticMod * repetitionMultiplier * significance 
      : netPulse * 4.0 * significance;

    // Familiarity Delta (Increases steadily with any significant interaction)
    const rawFamiliarityDelta = Math.max(0.1, significance * 2.5 * repetitionMultiplier);

    // Resentment Delta (Increases on negative events, decreases with positive/forgiving behavior)
    let rawResentmentDelta = 0;
    if (negativeImpact > 0.2) {
      rawResentmentDelta = negativeImpact * 10.0 * prideMod * (1.5 - forgivenessMod * 0.5) * significance;
    } else if (positiveImpact > 0.3 && currentRelationship.resentment > 0) {
      // Forgiveness relieves resentment gradually
      rawResentmentDelta = -positiveImpact * 5.0 * forgivenessMod * repetitionMultiplier * significance;
    }

    // Suggested Deltas override/blend if provided by LLM interpretation
    const blendWithSuggested = (computed: number, suggested?: number): number => {
      if (typeof suggested !== 'number' || isNaN(suggested)) return computed;
      // 70% engine math, 30% model nuance
      return computed * 0.7 + suggested * 0.3;
    };

    const finalAffectionDelta = RelationshipUtil.clamp(
      blendWithSuggested(rawAffectionDelta, interp.suggestedDeltas?.affection),
      -40,
      25
    );
    const finalTrustDelta = RelationshipUtil.clamp(
      blendWithSuggested(rawTrustDelta, interp.suggestedDeltas?.trust),
      -45,
      20
    );
    const finalRespectDelta = RelationshipUtil.clamp(
      blendWithSuggested(rawRespectDelta, interp.suggestedDeltas?.respect),
      -35,
      25
    );
    const finalAttractionDelta = RelationshipUtil.clamp(
      blendWithSuggested(rawAttractionDelta, interp.suggestedDeltas?.attraction),
      -25,
      20
    );
    const finalFamiliarityDelta = RelationshipUtil.clamp(
      blendWithSuggested(rawFamiliarityDelta, interp.suggestedDeltas?.familiarity),
      0,
      15
    );
    const finalResentmentDelta = RelationshipUtil.clamp(
      blendWithSuggested(rawResentmentDelta, interp.suggestedDeltas?.resentment),
      -30,
      40
    );

    // 6. Apply Deltas to Relationship State
    const updatedAffection = RelationshipUtil.clamp(currentRelationship.affection + finalAffectionDelta, 0, 100);
    const updatedTrust = RelationshipUtil.clamp(currentRelationship.trust + finalTrustDelta, 0, 100);
    const updatedRespect = RelationshipUtil.clamp(currentRelationship.respect + finalRespectDelta, 0, 100);
    const updatedAttraction = RelationshipUtil.clamp(currentRelationship.attraction + finalAttractionDelta, 0, 100);
    const updatedFamiliarity = RelationshipUtil.clamp(currentRelationship.familiarity + finalFamiliarityDelta, 0, 100);
    const updatedResentment = RelationshipUtil.clamp(currentRelationship.resentment + finalResentmentDelta, 0, 100);

    const updatedRelationship: RelationshipState = {
      affection: updatedAffection,
      trust: updatedTrust,
      respect: updatedRespect,
      attraction: updatedAttraction,
      familiarity: updatedFamiliarity,
      resentment: updatedResentment,
    };

    // 7. Create Event Record
    const event: RelationshipEvent = {
      timestamp: eventSeq,
      actorId,
      targetId,
      action: action.substring(0, 200),
      context: context.substring(0, 200),
      perceivedIntent,
      affectionDelta: finalAffectionDelta,
      trustDelta: finalTrustDelta,
      respectDelta: finalRespectDelta,
      attractionDelta: finalAttractionDelta,
      familiarityDelta: finalFamiliarityDelta,
      resentmentDelta: finalResentmentDelta,
      significance,
      memoryImportance,
      reasoningSummary: interp.reasoningSummary,
    };

    // 8. Generate Memory Narrative for high-significance milestones
    const isHighImpactMemory = memoryImportance >= 0.7 || Math.abs(finalAffectionDelta) >= 8.0 || Math.abs(finalTrustDelta) >= 10.0;
    let generatedMemoryNarrative: string | undefined;

    if (isHighImpactMemory) {
      generatedMemoryNarrative = this.createMemoryNarrative(event, updatedRelationship);
    }

    return {
      updatedRelationship,
      deltas: {
        affection: finalAffectionDelta,
        trust: finalTrustDelta,
        respect: finalRespectDelta,
        attraction: finalAttractionDelta,
        familiarity: finalFamiliarityDelta,
        resentment: finalResentmentDelta,
      },
      event,
      isHighImpactMemory,
      generatedMemoryNarrative,
    };
  }

  /**
   * Applies subtle temporal decay toward baseline for characters without recent interactions.
   */
  public static applyBaselineDecay(
    state: RelationshipState,
    baselineAffection = 50.0,
    elapsedTurns = 1
  ): RelationshipState {
    if (elapsedTurns <= 3) return state; // No decay for short breaks

    const diff = state.affection - baselineAffection;
    if (Math.abs(diff) < 1.0) return state;

    // Very gentle drift (e.g. 0.3 points per turn past threshold)
    const decayRate = 0.25;
    const decayAmount = Math.min(Math.abs(diff), (elapsedTurns - 3) * decayRate);
    const newAffection = diff > 0 
      ? state.affection - decayAmount 
      : state.affection + decayAmount;

    return {
      ...state,
      affection: RelationshipUtil.clamp(newAffection),
    };
  }

  /**
   * Anti-Exploit mechanism: Diminishing returns for spamming identical or very similar actions.
   */
  private static calculateRepetitionMultiplier(action: string, history: RelationshipEvent[]): number {
    if (!history || history.length === 0) return 1.0;

    const actionLower = String(action || '').trim().toLowerCase();
    const recentEvents = history.slice(-5);
    let matchCount = 0;

    for (const ev of recentEvents) {
      const pastAction = String(ev.action || '').trim().toLowerCase();
      if (pastAction === actionLower || (pastAction.length > 5 && actionLower.includes(pastAction))) {
        matchCount++;
      }
    }

    if (matchCount === 0) return 1.0;
    if (matchCount === 1) return 0.65;
    if (matchCount === 2) return 0.35;
    return 0.15; // 4th+ repetition has minimal effect
  }

  /**
   * Evaluates temporary psychological state modifiers.
   */
  private static getEmotionalStateModifier(state: string, positive: number, negative: number): number {
    const s = String(state || '').toLowerCase();
    if (s.includes('hoảng loạn') || s.includes('căng thẳng') || s.includes('sợ')) {
      // In high distress, positive saving actions are valued more, negative actions cause sharper panic
      return positive > negative ? 1.35 : 1.4;
    }
    if (s.includes('phẫn nộ') || s.includes('bực bội')) {
      // Angry characters are resistant to positive gestures, very sensitive to slights
      return positive > negative ? 0.6 : 1.5;
    }
    if (s.includes('kiệt sức') || s.includes('mệt')) {
      return 0.85; // Low emotional bandwidth
    }
    if (s.includes('hân hoan') || s.includes('phấn khởi') || s.includes('tin cậy')) {
      return 1.2;
    }
    return 1.0;
  }

  /**
   * Formats a lasting emotional memory string.
   */
  private static createMemoryNarrative(event: RelationshipEvent, state: RelationshipState): string {
    const stage = RelationshipUtil.getAffectionStage(state.affection);
    if (event.affectionDelta > 0 || event.trustDelta > 0) {
      return `Kỷ niệm sâu sắc: Đối phương ghi nhận hành động "${event.action}" với ý định "${event.perceivedIntent || 'chân thành'}". Quan hệ tiến triển tới [${stage.label}].`;
    }
    return `Biến cố tiêu cực: Đối phương chịu ấn tượng nặng nề từ hành vi "${event.action}". Mối quan hệ rạn nứt thành [${stage.label}].`;
  }
}
