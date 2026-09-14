import { CampaignSnapshot, MovieWorldPacingBudget } from '../../types.js';
import { ResolvedTurnPacket } from './prompt-builder.service.js';
import { ScenarioJsonProcessorService, ProcessedScenarioTurnResult } from './scenario-json-processor.service.js';
import { CharacterInformationBoundaryService, CharacterMatrix } from './character-information-boundary.service.js';
import { AuditorLightService, AuditReportV1 } from './auditor-light.service.js';
import { RelationshipEngineService } from './relationship-engine.service.js';
import { NpcRegistryService } from './npc-registry.service.js';
import { CharacterConstantPoolService, CharacterConstantPoolEntry } from './character-constant-pool.service.js';

export interface DecomposedPipelineContext {
  campaign: CampaignSnapshot;
  actionText: string;
  nextEventSeq: number;
  isHellMode: boolean;
  rawSimulationResult?: any;
  ragContextFacts?: string[];
}

export interface DecomposedSimulationResult {
  radarScan: {
    hazardVector: string;
    intentType: string;
    ragEvidenceCount: number;
  };
  plannerState: {
    movieWorldBudget: MovieWorldPacingBudget;
    actPacingRatio: { act1: number; act2: number; act3: number };
  };
  composerPlan: {
    turnCost: number;
    actionType: 'progression' | 'minor' | 'inquiry';
    softElasticity: number;
  };
  architectDelta: {
    missionDelta: any;
    codexDelta: any;
    sidebarDelta: any;
  };
  observerMatrix: CharacterMatrix;
  reflectorRelationships: {
    npcUpdates: any[];
    interpretations?: any[];
  };
  normalizedScenario: ProcessedScenarioTurnResult;
  constantPool: CharacterConstantPoolEntry[];
}

export interface DecomposedNarrativeResult {
  prose: string;
  auditReport: AuditReportV1;
  wasRevised: boolean;
  remediationSummary?: string[];
}

/**
 * DecomposedPipelineService formalizes the 10-role agent architecture:
 * Radar -> Planner -> Composer -> Architect -> Observer -> Reflector -> Normalizer -> Writer -> Auditor -> Reviser
 * perfectly mapped onto the high-performance 2-Pass Engine + Squad Pipeline.
 */
export class DecomposedPipelineService {
  /**
   * PASS 1 ORCHESTRATION: Decomposed Intelligence & Simulation Squad
   * Executes Radar -> Planner -> Composer -> Architect -> Observer -> Reflector -> Normalizer
   */
  public static executeSimulationPass(ctx: DecomposedPipelineContext): DecomposedSimulationResult {
    const { campaign, actionText, nextEventSeq, isHellMode, rawSimulationResult, ragContextFacts } = ctx;

    // 1. RADAR AGENT: Environmental & Intent Sensing
    const radarScan = {
      hazardVector: isHellMode ? 'Áp lực sinh tồn địa ngục (Hell Mode - tăng 300% nguy cơ biến cố)' : 'Áp lực sinh tồn tiêu chuẩn',
      intentType: actionText && actionText.trim().endsWith('?') ? 'inquiry' : 'action',
      ragEvidenceCount: ragContextFacts?.length || 0,
    };

    // 2. NORMALIZER AGENT: Normalize & Schema repair
    const normalizedScenario = ScenarioJsonProcessorService.processSimulationScenario(
      rawSimulationResult || {},
      {
        previousBudget: campaign.movieWorldBudget,
        currentEventSeq: nextEventSeq,
        locationLabel: campaign.sidebar?.sceneContext?.locationLabel,
        isHellMode,
      }
    );

    // 3. PLANNER AGENT: Turn Budget & Act Allocation
    const budget = normalizedScenario.movieWorldBudget;
    const plannerState = {
      movieWorldBudget: budget,
      actPacingRatio: {
        act1: budget.allocatedActs.act1MaxTurns,
        act2: budget.allocatedActs.act2MaxTurns,
        act3: budget.allocatedActs.act3MaxTurns,
      },
    };

    // 4. COMPOSER AGENT: Tactical Composition & Elasticity
    const composerPlan = {
      turnCost: normalizedScenario.progression.turnCost,
      actionType: normalizedScenario.progression.actionClassification.type,
      softElasticity: normalizedScenario.progression.actionClassification.softElasticityAdjustment || 0,
    };

    // 5. ARCHITECT AGENT: World State & Ledger Deltas
    const architectDelta = {
      missionDelta: normalizedScenario.stateDelta.missionDelta,
      codexDelta: normalizedScenario.stateDelta.codexDelta,
      sidebarDelta: normalizedScenario.stateDelta.sidebarDelta,
    };

    // Strict reward exclusivity: SamsaraTeamNPC interactions cannot generate rewards
    const rewardPoints = Number(architectDelta.sidebarDelta?.rewardPointsChange || 0);
    const sidePlotChange = architectDelta.sidebarDelta?.sidePlotChange || {};
    if (rewardPoints > 0 || Object.values(sidePlotChange).some((v: any) => Number(v) > 0)) {
      const announcement = String(rawSimulationResult?.lordGodAnnouncement || '');
      const eventSumm = String(rawSimulationResult?.eventSummary || '');
      const validation = NpcRegistryService.validateRewardAttribution(
        announcement + ' ' + eventSumm,
        campaign.npcs || [],
        rewardPoints,
        sidePlotChange
      );
      if (!validation.allowed) {
        console.warn(`[DecomposedPipeline][Architect] Blocked reward: ${validation.reason}`);
        architectDelta.sidebarDelta.rewardPointsChange = 0;
        architectDelta.sidebarDelta.sidePlotChange = {};
      }
    }

    // 6. OBSERVER AGENT: Co-presence & Character Information Boundary
    const observerMatrix = CharacterInformationBoundaryService.computeBoundaries(
      campaign,
      actionText,
      campaign.sidebar?.sceneContext?.locationLabel
    );

    // 7. REFLECTOR AGENT: Squad Psychological Reflection
    const rawNpcUpdates = normalizedScenario.stateDelta.sidebarDelta?.npcUpdates || [];
    const interpretations = normalizedScenario.turnResult.relationshipInterpretations;
    const reflectorRelationships = {
      npcUpdates: rawNpcUpdates,
      interpretations,
    };

    // Shared Constant Pool for NPC naming and entity integrity
    const constantPool = CharacterConstantPoolService.buildPool(campaign);

    return {
      radarScan,
      plannerState,
      composerPlan,
      architectDelta,
      observerMatrix,
      reflectorRelationships,
      normalizedScenario,
      constantPool,
    };
  }

  /**
   * PASS 2 QUALITY CONTROL: Writer -> Auditor -> Reviser
   * Executes Auditor Light on generated prose and applies Reviser automated corrections.
   */
  public static executeNarrativeAuditAndRevision(
    prose: string,
    packet: ResolvedTurnPacket,
    matrix?: CharacterMatrix
  ): DecomposedNarrativeResult {
    // 8. AUDITOR AGENT: Lightweight consistency & boundary audit
    const auditReport = AuditorLightService.audit(prose, packet, matrix);

    // 9. REVISER AGENT: Auto-remediation and sanitization
    let finalProse = prose;
    let wasRevised = false;

    if (auditReport.sanitizedProse && auditReport.sanitizedProse !== prose) {
      finalProse = auditReport.sanitizedProse;
      wasRevised = true;
    }

    return {
      prose: finalProse,
      auditReport,
      wasRevised,
      remediationSummary: auditReport.remediationDirectives.length > 0 ? auditReport.remediationDirectives : undefined,
    };
  }
}
