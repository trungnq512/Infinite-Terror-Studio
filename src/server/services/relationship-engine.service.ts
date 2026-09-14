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

    // Analyze action substance and domain categories
    const substance = this.analyzeActionSubstance(action, context, interp);

    // 1. Personality Modifiers (0.5 to 1.5 scale)
    const kindnessMod = (targetPersonality.kindness ?? 50) / 50.0;
    const suspicionMod = (targetPersonality.suspicion ?? 50) / 50.0;
    const empathyMod = (targetPersonality.empathy ?? 50) / 50.0;
    const prideMod = (targetPersonality.pride ?? 50) / 50.0;
    const forgivenessMod = (targetPersonality.forgiveness ?? 50) / 50.0;
    const trustfulnessMod = (targetPersonality.trustfulness ?? 50) / 50.0;
    const romanticMod = (targetPersonality.romanticism ?? 40) / 50.0;

    // 2. Anti-Exploit / Diminishing Returns check on repeated similar actions
    const repetitionMultiplier = this.calculateRepetitionMultiplier(action, recentHistory);

    // 3. Current Emotional State Modifier & Survival Crisis Detection
    const emotionalStateMod = this.getEmotionalStateModifier(currentEmotionalState, positiveImpact, negativeImpact);
    const inSurvivalCrisis = this.detectSurvivalCrisis(currentEmotionalState, context, action);

    // 4. Relationship Inertia: Stronger established bonds resist minor fluctuations
    const establishedBondStrength = (currentRelationship.affection + currentRelationship.trust) / 200.0; // 0 to 1
    const inertiaResistance = significance >= 0.7 ? 1.0 : (1.0 - establishedBondStrength * 0.45); // up to 45% resistance for minor actions

    // 5. Calculate Base Deltas using continuous formula
    // Net emotional pulse (-1.0 to +1.0)
    const netPulse = (positiveImpact - negativeImpact * (1.0 + (suspicionMod - 1.0) * 0.4));

    // Affection Delta
    let rawAffectionDelta = 0;
    if (netPulse >= 0) {
      rawAffectionDelta = netPulse * 5.5 * kindnessMod * emotionalStateMod * repetitionMultiplier * significance * inertiaResistance;
    } else {
      // Negative reactions amplified if pride or suspicion is high
      const severityAmplifier = 1.0 + (prideMod - 1.0) * 0.3;
      rawAffectionDelta = netPulse * 9.0 * severityAmplifier * emotionalStateMod * significance;
    }

    // PILLAR 1: TRUST IS NOT EASY TO EARN (Độ Tin Cậy Khó Đạt Được)
    // Words alone cannot buy trust in a survival death game. Requires deeds (life-saving, sharing supplies, covering flank).
    // Suspicious survivors resist early trust. Betrayal or abandonment crashes trust violently.
    let rawTrustDelta = 0;
    if (substance.isBetrayalOrHarm) {
      // Harsh punishment for betrayal
      rawTrustDelta = -Math.max(14.0, (negativeImpact + 0.5) * 16.0 * suspicionMod * significance);
    } else if (substance.isCowardiceOrPanic) {
      rawTrustDelta = -Math.max(3.5, 6.0 * suspicionMod * significance);
    } else if (netPulse < 0) {
      // Trust collapses faster than affection on negative events
      rawTrustDelta = netPulse * 12.0 * suspicionMod * significance;
    } else {
      // Positive trust gain: gated by action substance and suspicion resistance
      if (substance.isPureDialogue) {
        // Words alone yield negligible trust (+0.1 to +0.25 max)
        rawTrustDelta = Math.min(0.25, netPulse * 0.4 * trustfulnessMod * (1.0 / (1.0 + suspicionMod)) * significance);
      } else if (substance.isLifeSaving || substance.isResourceSharing || substance.hasTangibleAction) {
        // Tangible deeds earn trust against suspicion barrier
        const suspicionResistance = 1.0 / (1.0 + (suspicionMod - 1.0) * 0.8);
        const tierFactor = currentRelationship.trust >= 75 ? 0.4 : (currentRelationship.trust >= 50 ? 0.7 : 1.0);
        const deedWeight = substance.isLifeSaving ? 4.2 : (substance.isResourceSharing ? 2.5 : 1.6);
        rawTrustDelta = netPulse * deedWeight * trustfulnessMod * suspicionResistance * tierFactor * repetitionMultiplier * significance;
        // Cap single-turn trust gain: max +4.0 for heroic rescue, +2.2 for sharing, +1.2 for combat support
        const maxPositiveTrust = substance.isLifeSaving ? 4.0 : (substance.isResourceSharing ? 2.2 : 1.2);
        rawTrustDelta = Math.min(rawTrustDelta, maxPositiveTrust);
      } else {
        // Minor collaboration
        rawTrustDelta = Math.min(0.6, netPulse * 0.8 * trustfulnessMod * (1.0 / suspicionMod) * repetitionMultiplier * significance);
      }
    }

    // PILLAR 2: RESPECT SHOULD HAVE ACTION TO TAKE (Kính Trọng Phải Có Hành Động Cụ Thể)
    // Respect is NEVER earned through idle talk, compliments, or passive waiting.
    // Must demonstrate combat prowess, decisive leadership, puzzle solving, or unwavering courage.
    // Incompetence, panic, or cowardice actively loses respect.
    let rawRespectDelta = 0;
    if (substance.isCowardiceOrPanic) {
      // Cowardice severely damages respect
      rawRespectDelta = -Math.max(3.5, (negativeImpact + 0.4) * 7.0 * prideMod * significance);
    } else if (!substance.hasTangibleAction) {
      // NO concrete action taken! Pure talk, questions, waiting, or flirting: 0 respect gain
      rawRespectDelta = 0.0;
    } else if (netPulse > 0) {
      // Concrete competence demonstrated in action
      const actionCompetenceMod = substance.isCombatCompetence ? 1.4 : (substance.isLifeSaving ? 1.5 : (substance.isTacticalDecisive ? 1.3 : 1.1));
      rawRespectDelta = netPulse * 4.5 * actionCompetenceMod * prideMod * repetitionMultiplier * significance;
      // Cap single turn respect gain to +4.5 max
      rawRespectDelta = Math.min(4.5, rawRespectDelta);
    } else {
      rawRespectDelta = netPulse * 4.0 * prideMod * significance;
    }

    // PILLAR 3: FAMILIARITY SHOULD TAKE TIME (Thân Thuộc Cần Thời Gian Tích Lũy Dần)
    // Familiarity grows slowly turn-by-turn. Base exposure + active interaction, with diminishing returns.
    // Hard single-turn growth cap: maximum +2.0 points.
    const baseTemporalExposure = 0.35; // Incremental co-survival presence
    const activeInteractionBonus = (substance.isPureDialogue || substance.hasTangibleAction)
      ? Math.min(0.85, significance * 0.9 * repetitionMultiplier)
      : 0.15;
    let rawFamiliarityDelta = baseTemporalExposure + activeInteractionBonus;
    // Diminishing returns for deep familiarity
    if (currentRelationship.familiarity > 75) {
      rawFamiliarityDelta *= 0.4;
    } else if (currentRelationship.familiarity > 50) {
      rawFamiliarityDelta *= 0.7;
    }
    // Strict clamp: single turn familiarity is capped at +2.0 max
    rawFamiliarityDelta = Math.max(0.1, Math.min(2.0, rawFamiliarityDelta));

    // PILLAR 4: ATTRACTION SHOULD COME TO BOTH SIDES (Thu Hút Phải Đến Từ Cả Hai Phía)
    // Requires prerequisites (Trust >= 30, Familiarity >= 20, Resentment <= 25, not in active survival terror).
    // Requires mutual chemistry and reciprocity from NPC. Unreciprocated or tone-deaf advances backfire.
    const hasTrustPrerequisite = currentRelationship.trust >= 30;
    const hasFamiliarityPrerequisite = currentRelationship.familiarity >= 20;
    const hasNoSevereResentment = currentRelationship.resentment <= 25;

    const mutualSignals = interp.mutualAttractionSignals;
    const isReciprocal = Boolean(
      mutualSignals?.npcReciprocated ?? (interp.personalityCompatibility && interp.personalityCompatibility >= 0.55)
    );
    const chemistryScore = Math.max(0, Math.min(1.0, mutualSignals?.mutualChemistryScore ?? (interp.personalityCompatibility ?? 0.5)));

    let rawAttractionDelta = 0;
    let extraResentmentFromBackfire = 0;

    if (substance.isFlirting) {
      if (inSurvivalCrisis) {
        // Flirting during mortal combat or terror is repulsive and dangerous
        rawAttractionDelta = -2.0;
        rawRespectDelta = Math.min(rawRespectDelta, -3.0); // Deemed reckless/frivolous
        extraResentmentFromBackfire = 3.5;
      } else if (!hasTrustPrerequisite || !hasFamiliarityPrerequisite || !isReciprocal) {
        // One-sided or premature advance without mutual resonance
        rawAttractionDelta = -0.5;
        extraResentmentFromBackfire = 2.0; // Discomfort
      } else if (hasNoSevereResentment) {
        // Genuine mutual attraction! Both sides show chemistry
        rawAttractionDelta = netPulse * 3.0 * romanticMod * empathyMod * chemistryScore * repetitionMultiplier * significance;
        rawAttractionDelta = Math.min(2.5, rawAttractionDelta);
      }
    } else if (netPulse > 0 && hasTrustPrerequisite && hasFamiliarityPrerequisite && isReciprocal && chemistryScore >= 0.6 && !inSurvivalCrisis && hasNoSevereResentment) {
      // Subtle natural mutual resonance during positive shared trials
      rawAttractionDelta = Math.min(1.0, netPulse * 1.0 * romanticMod * chemistryScore * significance);
    } else if (netPulse < 0) {
      rawAttractionDelta = netPulse * 2.0 * significance;
    }

    // Resentment Delta (Increases on negative events/slights, decreases with positive/forgiving behavior)
    let rawResentmentDelta = extraResentmentFromBackfire;
    if (negativeImpact > 0.2) {
      rawResentmentDelta += negativeImpact * 10.0 * prideMod * (1.5 - forgivenessMod * 0.5) * significance;
    } else if (positiveImpact > 0.3 && currentRelationship.resentment > 0) {
      // Forgiveness relieves resentment gradually
      rawResentmentDelta -= positiveImpact * 5.0 * forgivenessMod * repetitionMultiplier * significance;
    }

    // Suggested Deltas override/blend if provided by LLM interpretation with authoritative boundary guards
    const blendWithSuggested = (computed: number, suggested?: number, maxAllowedSuggested?: number): number => {
      if (typeof suggested !== 'number' || isNaN(suggested)) return computed;
      let effectiveSuggested = suggested;
      if (typeof maxAllowedSuggested === 'number') {
        effectiveSuggested = Math.min(effectiveSuggested, maxAllowedSuggested);
      }
      // 70% engine math, 30% model nuance
      return computed * 0.7 + effectiveSuggested * 0.3;
    };

    // Apply strict semantic limits on suggested deltas:
    // Trust cannot be boosted by talk; Respect cannot be boosted without action; Familiarity capped at 2.0; Attraction requires reciprocity.
    const maxSuggestedTrust = substance.isPureDialogue ? 0.3 : (substance.hasTangibleAction ? 4.0 : 1.0);
    const maxSuggestedRespect = substance.hasTangibleAction ? 4.5 : 0.0;
    const maxSuggestedFamiliarity = 2.0;
    const maxSuggestedAttraction = (isReciprocal && hasTrustPrerequisite && hasFamiliarityPrerequisite && !inSurvivalCrisis) ? 2.5 : 0.0;

    const finalAffectionDelta = RelationshipUtil.clamp(
      blendWithSuggested(rawAffectionDelta, interp.suggestedDeltas?.affection),
      -40,
      20
    );
    const finalTrustDelta = RelationshipUtil.clamp(
      blendWithSuggested(rawTrustDelta, interp.suggestedDeltas?.trust, maxSuggestedTrust),
      -45,
      12
    );
    const finalRespectDelta = RelationshipUtil.clamp(
      blendWithSuggested(rawRespectDelta, interp.suggestedDeltas?.respect, maxSuggestedRespect),
      -35,
      15
    );
    const finalAttractionDelta = RelationshipUtil.clamp(
      blendWithSuggested(rawAttractionDelta, interp.suggestedDeltas?.attraction, maxSuggestedAttraction),
      -25,
      10
    );
    const finalFamiliarityDelta = RelationshipUtil.clamp(
      blendWithSuggested(rawFamiliarityDelta, interp.suggestedDeltas?.familiarity, maxSuggestedFamiliarity),
      0,
      2.5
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

  /**
   * Deeply categorizes action substance to verify prerequisites for Trust, Respect, Familiarity, and Attraction.
   */
  private static analyzeActionSubstance(
    action: string,
    context: string,
    interp: ActionRelationshipInterpretation
  ): {
    isLifeSaving: boolean;
    isResourceSharing: boolean;
    isCombatCompetence: boolean;
    isTacticalDecisive: boolean;
    isPureDialogue: boolean;
    isFlirting: boolean;
    isCowardiceOrPanic: boolean;
    isBetrayalOrHarm: boolean;
    hasTangibleAction: boolean;
  } {
    const act = String(action || '').toLowerCase();
    const ctx = String(context || '').toLowerCase();
    const cat = interp.actionCategory;

    const isLifeSaving = cat === 'life_saving' ||
      /cứu|cứu mạng|kéo lên|đỡ đạn|che chắn|bảo vệ khỏi|giải cứu|sơ cứu|băng bó|ngăn cản cái chết|life-saving|rescued/.test(act);

    const isResourceSharing = cat === 'resource_sharing' ||
      /nhường|chia sẻ|chia cho|đưa cho|tặng|cho mượn|hộp cứu thương|bình xịt|viên đạn|băng đạn|khẩu súng|thuốc giải|antidote|medkit/.test(act);

    const isCombatCompetence = cat === 'combat_action' ||
      /tiêu diệt|bắn hạ|hạ gục|chém đứt|bắn xuyên|headshot|áp chế|đánh lui|chặn đầu|giết chết|chém chết|tấn công chính xác/.test(act);

    const isTacticalDecisive = cat === 'tactical_decision' ||
      /chỉ huy|mở đường máu|phá cửa|hack|vô hiệu hóa|gỡ bẫy|lập kế hoạch|tính toán đường thoát|quyết đoán|bọc lót/.test(act);

    const isCowardiceOrPanic = cat === 'cowardice' ||
      /bỏ chạy|hoảng loạn|khóc lóc|run rẩy|van xin|bỏ rơi đồng đội|trốn sau|đùn đẩy|co ro|sợ hãi lùi|gào thét/.test(act);

    const isBetrayalOrHarm =
      /phản bội|lừa dối|giấu diếm nguy hiểm|đẩy ngã|cướp|bắn lén|bỏ rơi|phản trắc/.test(act);

    const isFlirting = cat === 'flirting' ||
      /tán tỉnh|nắm tay|nhìn say đắm|khen ngợi|áp sát|thì thầm|trêu chọc|flirt|quyến rũ/.test(act);

    const hasTangibleAction = Boolean(
      interp.respectActionDemonstrated ||
      isCombatCompetence ||
      isTacticalDecisive ||
      isLifeSaving ||
      isResourceSharing
    );

    const isPureDialogue = !hasTangibleAction && !isCowardiceOrPanic && (
      cat === 'conversation' ||
      /hỏi|nói|chào|bắt chuyện|hỏi thăm|trò chuyện|thảo luận|xưng tên|nghe|nhìn|quan sát|kiểm tra đồ|tra cứu/.test(act)
    );

    return {
      isLifeSaving,
      isResourceSharing,
      isCombatCompetence,
      isTacticalDecisive,
      isPureDialogue,
      isFlirting,
      isCowardiceOrPanic,
      isBetrayalOrHarm,
      hasTangibleAction,
    };
  }

  /**
   * Detects whether characters are in active survival distress or life-and-death crisis.
   */
  private static detectSurvivalCrisis(emotionalState: string, context: string, action: string): boolean {
    const s = `${emotionalState} ${context} ${action}`.toLowerCase();
    return /hoảng loạn|căng thẳng tột độ|nguy kịch|hấp hối|chết chóc|máu me|licker|zombie|quái vật|tấn công|tiếng súng|sụp đổ|đếm ngược/.test(s);
  }
}
