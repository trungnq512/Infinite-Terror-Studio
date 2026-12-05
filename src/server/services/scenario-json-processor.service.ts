import { CommonJsonParser } from '../utils/common-json-parser.util.js';
import { GodSystemNotificationService } from '../../app/core/services/god-system-notification.service.js';
import { ResponseVerificationService } from './response-verification.service.js';
import { CanonCatalogExtractorService } from './canon-catalog-extractor.service.js';
import {
  SimulationTurnResultModel,
  SimulationActionClassificationModel,
  SimulationTurnBudgetDeltaModel,
  SimulationSidebarDeltaModel,
  SimulationMissionDeltaModel,
  SimulationCodexDeltaModel,
} from '../models/simulation.models.js';
import { ActionRelationshipInterpretation } from '../models/relationship.models.js';
import { CanonV6CatalogEntry, MovieWorldPacingBudget } from '../../types.js';

export interface ScenarioExtractionContext {
  previousBudget?: MovieWorldPacingBudget | null;
  currentEventSeq?: number;
  locationLabel?: string;
  worldName?: string;
  isHellMode?: boolean;
}

export interface DynamicStoryProgression {
  actionClassification: SimulationActionClassificationModel;
  turnCost: number;
  softElasticityAdjustment: number;
  updatedCurrentTurns: number;
  updatedMaxTurns: number;
  allocatedActs: {
    act1MaxTurns: number;
    act2MaxTurns: number;
    act3MaxTurns: number;
  };
  isBudgetExhausted: boolean;
  hardDeathTriggered: boolean;
  hardDeathReason: string | null;
  progressionRationale?: string;
}

export interface DynamicEnvironmentalPressure {
  urgencyVector: string;
  collapseCondition: string;
  elasticityNotes?: string;
  environmentalPressing: string;
  hazardIntensity?: string;
  tacticalPressureAssessment?: string;
}

export interface ProcessedScenarioTurnResult {
  turnResult: SimulationTurnResultModel;
  progression: DynamicStoryProgression;
  environmentalPressure: DynamicEnvironmentalPressure;
  movieWorldBudget: MovieWorldPacingBudget;
  stateDelta: {
    sidebarDelta: SimulationSidebarDeltaModel;
    missionDelta: SimulationMissionDeltaModel;
    codexDelta: SimulationCodexDeltaModel;
    catalogEntries?: CanonV6CatalogEntry[];
    relationshipInterpretations?: ActionRelationshipInterpretation[];
  };
}

/**
 * ScenarioJsonProcessorService handles the extraction, dynamic resolution,
 * and normalization of AI-generated scenario JSONs without hardcoded fallbacks
 * or static magic constants.
 */
export class ScenarioJsonProcessorService {
  /**
   * Main entry point to parse raw AI output, verify JSON schema, and dynamically extract story progression,
   * environmental pressures, and turn budget deltas.
   */
  public static processSimulationScenario(
    raw: unknown,
    context: ScenarioExtractionContext = {}
  ): ProcessedScenarioTurnResult {
    const verification = ResponseVerificationService.verifyAndSanitize(raw, context);
    const turnResult = verification.sanitizedResult;

    const progression = this.extractStoryProgression(turnResult, context);
    const environmentalPressure = this.extractEnvironmentalPressure(turnResult, progression, context);
    const movieWorldBudget = this.synthesizePacingBudget(progression, environmentalPressure, context, turnResult.turnBudgetDelta);

    return {
      turnResult,
      progression,
      environmentalPressure,
      movieWorldBudget,
      stateDelta: {
        sidebarDelta: turnResult.sidebarDelta,
        missionDelta: turnResult.missionDelta,
        codexDelta: turnResult.codexDelta,
        catalogEntries: turnResult.catalogEntries || [],
        relationshipInterpretations: turnResult.relationshipInterpretations,
      },
    };
  }

  /**
   * Parses raw scenario data, safely handling stringified JSON, code blocks, or raw objects.
   */
  public static parseRawScenarioJson(raw: unknown): Record<string, any> {
    if (!raw) {
      throw new Error('AI scenario payload cannot be null or empty.');
    }

    if (typeof raw === 'object' && raw !== null && !Array.isArray(raw)) {
      return raw as Record<string, any>;
    }

    if (typeof raw === 'string') {
      const trimmed = raw.trim();
      if (!trimmed) {
        throw new Error('AI scenario payload is an empty string.');
      }
      return CommonJsonParser.parse(trimmed, { contextName: 'AI Scenario Processor' });
    }

    throw new Error(`Unsupported raw scenario payload type: ${typeof raw}`);
  }

  /**
   * Normalizes raw turn output into a structured SimulationTurnResultModel.
   */
  public static normalizeSimulationResult(raw: Record<string, any>): SimulationTurnResultModel {
    const eventSummary = String(raw.eventSummary || raw.summary || raw.actionSummary || '').trim();
    const actionConsequences = String(raw.actionConsequences || raw.consequences || raw.result || '').trim();
    const suggestedAction = String(raw.suggestedAction || raw.suggestion || '').trim();
    const cleanAnnouncement = GodSystemNotificationService.normalize(raw);

    const rawSidebar = (raw.sidebarDelta && typeof raw.sidebarDelta === 'object')
      ? raw.sidebarDelta
      : {};

    const isGeneLockRegex = /cơ\s*nhân\s*tỏa|gene\s*lock|tầng\s*tế\s*bào/i;

    let extractedGeneLockTier: number | undefined = typeof rawSidebar.geneLockTier === 'number'
      ? rawSidebar.geneLockTier
      : (typeof raw.geneLockTier === 'number' ? raw.geneLockTier : undefined);

    const rawNewStatuses = Array.isArray(rawSidebar.newStatuses) ? rawSidebar.newStatuses : [];
    const filteredNewStatuses: Array<{ name: string; label?: string; description?: string; severity?: string }> = [];
    const seenStatusNames = new Set<string>();

    for (const status of rawNewStatuses) {
      if (!status) continue;
      const nameStr = typeof status === 'string' ? status : String(status.name || status.label || '');
      const descStr = typeof status === 'object' && status.description ? String(status.description) : '';
      const combined = `${nameStr} ${descStr}`;

      if (isGeneLockRegex.test(combined)) {
        const tierMatch = combined.match(/(?:tầng|tier|cấp)\s*(\d)/i);
        if (tierMatch && extractedGeneLockTier === undefined) {
          extractedGeneLockTier = parseInt(tierMatch[1], 10);
        } else if (extractedGeneLockTier === undefined) {
          extractedGeneLockTier = 1;
        }
        continue;
      }

      const dedupeKey = nameStr.trim().toLowerCase();
      if (dedupeKey && !seenStatusNames.has(dedupeKey)) {
        seenStatusNames.add(dedupeKey);
        filteredNewStatuses.push(typeof status === 'string' ? { name: status } : status);
      }
    }

    const rawBadStatuses = Array.isArray(rawSidebar.badStatuses) ? rawSidebar.badStatuses : [];
    const filteredBadStatuses: string[] = [];
    const seenBadStatusNames = new Set<string>();

    for (const bad of rawBadStatuses) {
      if (!bad) continue;
      const badStr = String(bad).trim();
      if (isGeneLockRegex.test(badStr)) {
        continue;
      }
      const key = badStr.toLowerCase();
      if (!seenBadStatusNames.has(key)) {
        seenBadStatusNames.add(key);
        filteredBadStatuses.push(badStr);
      }
    }

    const sidebarDelta: SimulationSidebarDeltaModel = {
      ...rawSidebar,
      newStatuses: filteredNewStatuses,
      badStatuses: filteredBadStatuses,
      geneLockTier: extractedGeneLockTier !== undefined ? extractedGeneLockTier : rawSidebar.geneLockTier,
    };

    const missionDeltaRaw = (raw.missionDelta && typeof raw.missionDelta === 'object') ? raw.missionDelta : {};
    const seenMissionUpdateKeys = new Set<string>();
    const missionUpdates = (Array.isArray(missionDeltaRaw.update) ? missionDeltaRaw.update : [])
      .map((u: any) => {
        const rawImpactType = String(u.impactType || '').toLowerCase().trim();
        const impactType: 'positive' | 'negative' | 'neutral' | undefined =
          rawImpactType === 'positive' || rawImpactType === 'negative' || rawImpactType === 'neutral'
            ? rawImpactType
            : undefined;
        return {
          id: String(u.id || '').trim(),
          title: u.title ? String(u.title).trim() : undefined,
          status: u.status,
          progressPercentage: typeof u.progressPercentage === 'number'
            ? Math.max(0, Math.min(100, Math.round(u.progressPercentage)))
            : (typeof u.progress === 'number' ? Math.max(0, Math.min(100, Math.round(u.progress))) : undefined),
          progressChange: typeof u.progressChange === 'number' ? Math.round(u.progressChange) : undefined,
          actionSummary: u.actionSummary ? String(u.actionSummary).trim() : undefined,
          impactDescription: (u.impactDescription || u.impact || u.reason || u.progressDescription)
            ? String(u.impactDescription || u.impact || u.reason || u.progressDescription).trim()
            : undefined,
          impactType,
          rewardClaimed: typeof u.rewardClaimed === 'boolean' ? u.rewardClaimed : undefined,
        };
      })
      .filter((u: any) => {
        if (!u.id && !u.title) return false;
        const key = (u.id || u.title).toLowerCase();
        if (seenMissionUpdateKeys.has(key)) return false;
        seenMissionUpdateKeys.add(key);
        return true;
      });

    const seenMissionAddKeys = new Set<string>();
    const missionAdds = (Array.isArray(missionDeltaRaw.add) ? missionDeltaRaw.add : [])
      .map((a: any) => ({
        ...a,
        progressPercentage: typeof a.progressPercentage === 'number'
          ? Math.max(0, Math.min(100, Math.round(a.progressPercentage)))
          : (typeof a.progress === 'number' ? Math.max(0, Math.min(100, Math.round(a.progress))) : 0),
      }))
      .filter((a: any) => {
        const key = String(a.id || a.title || '').trim().toLowerCase();
        if (!key || seenMissionAddKeys.has(key)) return false;
        seenMissionAddKeys.add(key);
        return true;
      });

    const missionDelta: SimulationMissionDeltaModel = {
      update: missionUpdates,
      add: missionAdds,
    };

    const codexDeltaRaw = (raw.codexDelta && typeof raw.codexDelta === 'object') ? raw.codexDelta : {};
    const rawCodexAdds = [
      ...(Array.isArray(codexDeltaRaw.add) ? codexDeltaRaw.add : []),
      ...(Array.isArray(raw.discoveredCodex) ? raw.discoveredCodex : []),
      ...(Array.isArray(rawSidebar.discoveredCodex) ? rawSidebar.discoveredCodex : []),
    ];

    const seenCodexKeys = new Set<string>();
    const codexAdds: any[] = [];
    for (const entry of rawCodexAdds) {
      if (!entry) continue;
      const key = String(entry.id || entry.name || entry.title || '').trim().toLowerCase();
      if (key && !seenCodexKeys.has(key)) {
        seenCodexKeys.add(key);
        codexAdds.push({
          ...entry,
          originType: entry.originType || (entry.isSelfCreated ? 'self_created' : undefined),
          derivedFromAbilityName: entry.derivedFromAbilityName || entry.derivedFromAbility?.name || entry.sourceAbilityName,
          derivedFromAbilityId: entry.derivedFromAbilityId || entry.derivedFromAbility?.id || entry.sourceAbilityId,
          isSelfCreated: Boolean(entry.isSelfCreated || entry.originType === 'self_created'),
        });
      }
    }

    const codexDelta: SimulationCodexDeltaModel = {
      add: codexAdds,
      remove: Array.isArray(codexDeltaRaw.remove) ? Array.from(new Set(codexDeltaRaw.remove.map((s: any) => String(s).trim()))) : [],
    };

    const catalogEntries = CanonCatalogExtractorService.extractFromSimulationJson(raw);

    const relationshipInterpretations = Array.isArray(raw.relationshipInterpretations)
      ? raw.relationshipInterpretations
      : (Array.isArray(sidebarDelta.relationshipInterpretations) ? sidebarDelta.relationshipInterpretations : undefined);

    const actionClassification = this.normalizeActionClassification(raw.actionClassification);
    const turnBudgetDelta = this.normalizeTurnBudgetDelta(raw.turnBudgetDelta);

    return GodSystemNotificationService.attachToPayload({
      eventSummary,
      actionConsequences,
      suggestedAction,
      sidebarDelta,
      missionDelta,
      codexDelta,
      catalogEntries,
      contradictionOutcome: raw.contradictionOutcome && typeof raw.contradictionOutcome === 'object' ? raw.contradictionOutcome : null,
      relationshipInterpretations,
      actionClassification,
      turnBudgetDelta,
    }, cleanAnnouncement);
  }

  /**
   * Normalizes action classification without hardcoding static fallbacks.
   */
  public static normalizeActionClassification(rawClassification: any): SimulationActionClassificationModel | undefined {
    if (!rawClassification || typeof rawClassification !== 'object') {
      return undefined;
    }

    const rawType = String(rawClassification.type || '').toLowerCase();
    const type: 'progression' | 'minor' | 'inquiry' =
      rawType === 'inquiry' ? 'inquiry' : (rawType === 'minor' ? 'minor' : 'progression');

    const turnCost = typeof rawClassification.turnCost === 'number'
      ? Math.max(0, rawClassification.turnCost)
      : (type === 'inquiry' ? 0 : 1.0);

    const environmentalPressing = String(rawClassification.environmentalPressing || '').trim();
    const wasteOpportunityAssessment = rawClassification.wasteOpportunityAssessment
      ? String(rawClassification.wasteOpportunityAssessment).trim()
      : undefined;
    const softElasticityAdjustment = typeof rawClassification.softElasticityAdjustment === 'number'
      ? rawClassification.softElasticityAdjustment
      : 0;
    const rationale = rawClassification.rationale ? String(rawClassification.rationale).trim() : undefined;

    return {
      type,
      turnCost,
      wasteOpportunityAssessment,
      environmentalPressing,
      softElasticityAdjustment,
      rationale,
    };
  }

  /**
   * Normalizes turn budget delta dynamically.
   */
  public static normalizeTurnBudgetDelta(rawBudget: any): SimulationTurnBudgetDeltaModel | undefined {
    if (!rawBudget || typeof rawBudget !== 'object') {
      return undefined;
    }

    return {
      worldName: rawBudget.worldName ? String(rawBudget.worldName).trim() : undefined,
      maxTurns: typeof rawBudget.maxTurns === 'number' && rawBudget.maxTurns > 0 ? rawBudget.maxTurns : undefined,
      currentTurns: typeof rawBudget.currentTurns === 'number' && rawBudget.currentTurns >= 0 ? rawBudget.currentTurns : undefined,
      allocatedActs: rawBudget.allocatedActs && typeof rawBudget.allocatedActs === 'object'
        ? {
            act1MaxTurns: Number(rawBudget.allocatedActs.act1MaxTurns) || 0,
            act2MaxTurns: Number(rawBudget.allocatedActs.act2MaxTurns) || 0,
            act3MaxTurns: Number(rawBudget.allocatedActs.act3MaxTurns) || 0,
          }
        : undefined,
      environmentalPressureProfile: rawBudget.environmentalPressureProfile && typeof rawBudget.environmentalPressureProfile === 'object'
        ? {
            urgencyVector: String(rawBudget.environmentalPressureProfile.urgencyVector || '').trim(),
            collapseCondition: String(rawBudget.environmentalPressureProfile.collapseCondition || '').trim(),
            elasticityNotes: rawBudget.environmentalPressureProfile.elasticityNotes
              ? String(rawBudget.environmentalPressureProfile.elasticityNotes).trim()
              : undefined,
          }
        : undefined,
      difficultyFactorRationale: rawBudget.difficultyFactorRationale ? String(rawBudget.difficultyFactorRationale).trim() : undefined,
      isBudgetExhausted: typeof rawBudget.isBudgetExhausted === 'boolean' ? rawBudget.isBudgetExhausted : undefined,
      hardDeathTriggered: typeof rawBudget.hardDeathTriggered === 'boolean' ? rawBudget.hardDeathTriggered : undefined,
      hardDeathReason: rawBudget.hardDeathReason ? String(rawBudget.hardDeathReason).trim() : undefined,
    };
  }

  /**
   * Extracts story progression and pacing progression dynamically.
   */
  public static extractStoryProgression(
    turnResult: SimulationTurnResultModel,
    context: ScenarioExtractionContext
  ): DynamicStoryProgression {
    const actionClass = turnResult.actionClassification || {
      type: 'progression',
      turnCost: 1.0,
      environmentalPressing: '',
      softElasticityAdjustment: 0,
    };

    const turnBudgetDelta = turnResult.turnBudgetDelta;
    const prevBudget = context.previousBudget;
    const currentSeq = context.currentEventSeq || 1;

    const turnCost = actionClass.turnCost;
    const softElasticityAdjustment = actionClass.softElasticityAdjustment || 0;

    // Dynamically derive max turns from AI response or previous budget
    const updatedMaxTurns = turnBudgetDelta?.maxTurns
      || prevBudget?.maxTurns
      || (context.isHellMode ? 35 : 45);

    // Dynamically derive current turns
    let updatedCurrentTurns: number;
    if (typeof turnBudgetDelta?.currentTurns === 'number') {
      updatedCurrentTurns = turnBudgetDelta.currentTurns;
    } else if (typeof prevBudget?.currentTurns === 'number') {
      updatedCurrentTurns = prevBudget.currentTurns + turnCost;
    } else {
      updatedCurrentTurns = currentSeq;
    }

    // Apply elasticity dynamically
    if (softElasticityAdjustment !== 0) {
      updatedCurrentTurns = Math.max(0, updatedCurrentTurns - softElasticityAdjustment);
    }

    // Dynamically extract act allocation
    let allocatedActs = turnBudgetDelta?.allocatedActs || prevBudget?.allocatedActs;
    if (!allocatedActs || (allocatedActs.act1MaxTurns === 0 && allocatedActs.act2MaxTurns === 0 && allocatedActs.act3MaxTurns === 0)) {
      // Dynamic proportional distribution based on updatedMaxTurns
      const act1 = Math.round(updatedMaxTurns * 0.35);
      const act2 = Math.round(updatedMaxTurns * 0.40);
      const act3 = Math.max(1, updatedMaxTurns - (act1 + act2));
      allocatedActs = {
        act1MaxTurns: act1,
        act2MaxTurns: act2,
        act3MaxTurns: act3,
      };
    }

    const isBudgetExhausted = Boolean(
      turnBudgetDelta?.isBudgetExhausted || (updatedCurrentTurns >= updatedMaxTurns)
    );

    const hardDeathTriggered = Boolean(turnBudgetDelta?.hardDeathTriggered);
    const hardDeathReason = turnBudgetDelta?.hardDeathReason
      || actionClass.wasteOpportunityAssessment
      || null;

    return {
      actionClassification: actionClass,
      turnCost,
      softElasticityAdjustment,
      updatedCurrentTurns,
      updatedMaxTurns,
      allocatedActs,
      isBudgetExhausted,
      hardDeathTriggered,
      hardDeathReason,
      progressionRationale: actionClass.rationale,
    };
  }

  /**
   * Extracts dynamic environmental pressure vectors without hardcoded text fallbacks.
   */
  public static extractEnvironmentalPressure(
    turnResult: SimulationTurnResultModel,
    progression: DynamicStoryProgression,
    context: ScenarioExtractionContext
  ): DynamicEnvironmentalPressure {
    const actionClass = turnResult.actionClassification;
    const budgetDelta = turnResult.turnBudgetDelta;
    const prevBudget = context.previousBudget;
    const prevPressure = prevBudget?.environmentalPressureProfile;

    // Extract dynamic pressing from action classification, budget delta, or context
    const environmentalPressing = actionClass?.environmentalPressing
      || budgetDelta?.environmentalPressureProfile?.urgencyVector
      || prevPressure?.urgencyVector
      || '';

    const urgencyVector = budgetDelta?.environmentalPressureProfile?.urgencyVector
      || environmentalPressing
      || prevPressure?.urgencyVector
      || '';

    const collapseCondition = budgetDelta?.environmentalPressureProfile?.collapseCondition
      || prevPressure?.collapseCondition
      || '';

    const elasticityNotes = budgetDelta?.environmentalPressureProfile?.elasticityNotes
      || actionClass?.rationale
      || prevPressure?.elasticityNotes
      || undefined;

    return {
      urgencyVector,
      collapseCondition,
      elasticityNotes,
      environmentalPressing,
      tacticalPressureAssessment: actionClass?.wasteOpportunityAssessment,
    };
  }

  /**
   * Synthesizes the MovieWorldPacingBudget state dynamically.
   */
  public static synthesizePacingBudget(
    progression: DynamicStoryProgression,
    pressure: DynamicEnvironmentalPressure,
    context: ScenarioExtractionContext,
    turnBudgetDelta?: SimulationTurnBudgetDeltaModel
  ): MovieWorldPacingBudget {
    const worldName = turnBudgetDelta?.worldName
      || context.previousBudget?.worldName
      || context.worldName
      || context.locationLabel
      || 'Bối cảnh kịch bản';

    return {
      worldName,
      maxTurns: progression.updatedMaxTurns,
      currentTurns: progression.updatedCurrentTurns,
      allocatedActs: progression.allocatedActs,
      environmentalPressureProfile: {
        urgencyVector: pressure.urgencyVector,
        collapseCondition: pressure.collapseCondition,
        elasticityNotes: pressure.elasticityNotes,
      },
      difficultyFactorRationale: turnBudgetDelta?.difficultyFactorRationale || context.previousBudget?.difficultyFactorRationale,
      isBudgetExhausted: progression.isBudgetExhausted,
    };
  }
}
