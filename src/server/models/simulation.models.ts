import { ActionRelationshipInterpretation, CharacterPersonality } from './relationship.models.js';
import { ScenarioJsonProcessorService } from '../services/scenario-json-processor.service.js';
import { CanonContradictionOutcome, CanonV6CatalogEntry, SkillOriginType } from '../../types.js';

export interface SimulationNpcUpdateModel {
  npcId?: string;
  npcName?: string;
  npcType?: 'squad_teammate' | 'native_npc';
  trustChange?: number;
  affectionChange?: number;
  trust?: number;
  affection?: number;
  respectChange?: number;
  attractionChange?: number;
  familiarityChange?: number;
  resentmentChange?: number;
  description?: string;
  skills?: string[];
  archetype?: string;
  psychologicalState?: string;
  personality?: CharacterPersonality;
  status?: 'active' | 'injured' | 'separated' | 'deceased' | 'inactive';
  actionSummary?: string;
  equipment?: string[];
  relationshipInterpretation?: ActionRelationshipInterpretation;
}

export interface SimulationMissionDeltaModel {
  update: Array<{
    id: string;
    title?: string;
    status?: 'active' | 'completed' | 'failed';
    progressPercentage?: number;
    progressChange?: number;
    actionSummary?: string;
    impactDescription?: string;
    impactType?: 'positive' | 'negative' | 'neutral';
    rewardClaimed?: boolean;
  }>;
  add: Array<{
    id?: string;
    title: string;
    description?: string;
    goal: string;
    reward: string;
    failurePenalty?: string;
    penalty?: string;
    deadline?: string;
    isMainMission?: boolean;
    status?: 'active' | 'completed' | 'failed';
    progressPercentage?: number;
  }>;
}

export interface SimulationCodexDeltaModel {
  add: Array<{
    id?: string;
    name: string;
    shortName?: string;
    title?: string;
    description: string;
    kind: string;
    quantity?: number;
    tags?: string[];
    severity?: string;
    originType?: SkillOriginType;
    derivedFromAbilityId?: string;
    derivedFromAbilityName?: string;
    isSelfCreated?: boolean;
    isExplicitlyUnlocked?: boolean;
    parentSkillId?: string;
    upgradesFrom?: string;
    replacesName?: string;
    level?: number | string;
    stage?: number | string;
    rarity?: string;
    activationType?: 'active' | 'passive';
    source?: string;
    usageInstructions?: string;
    condition?: string;
  }>;
  remove?: string[];
}

export interface SimulationSidebarDeltaModel {
  fatigueChange?: number;
  staminaChange?: number;
  rewardPointsChange?: number;
  sidePlotChange?: Record<string, number>;
  mentalState?: { label: string; description?: string };
  bodyState?: { label: string; description?: string };
  newStatuses?: Array<{ name: string; label?: string; description?: string; severity?: string }>;
  badStatuses?: string[];
  removedStatusNames?: string[];
  removedStatusLabels?: string[];
  removedItems?: string[];
  attributeChanges?: Record<string, number>;
  npcUpdates?: SimulationNpcUpdateModel[];
  relationshipInterpretations?: ActionRelationshipInterpretation[];
  sceneContext?: {
    time?: string;
    timeLabel?: string;
    place?: string;
    locationLabel?: string;
    deadline?: string;
  };
  time?: string;
  place?: string;
  deadline?: string;
  geneLockTier?: number;
}

export interface SimulationActionClassificationModel {
  type: 'progression' | 'minor' | 'inquiry';
  turnCost: number;
  wasteOpportunityAssessment?: string;
  environmentalPressing: string;
  softElasticityAdjustment?: number;
  rationale?: string;
}

export interface SimulationTurnBudgetDeltaModel {
  worldName?: string;
  maxTurns?: number;
  currentTurns?: number;
  allocatedActs?: {
    act1MaxTurns: number;
    act2MaxTurns: number;
    act3MaxTurns: number;
  };
  environmentalPressureProfile?: {
    urgencyVector: string;
    collapseCondition: string;
    elasticityNotes?: string;
  };
  difficultyFactorRationale?: string;
  isBudgetExhausted?: boolean;
  hardDeathTriggered?: boolean;
  hardDeathReason?: string;
}

export interface SimulationTurnResultModel {
  eventSummary: string;
  actionConsequences: string;
  suggestedAction: string;
  lordGodAnnouncement?: string | null;
  godSystemAnnouncement?: string | null;
  sidebarDelta: SimulationSidebarDeltaModel;
  missionDelta: SimulationMissionDeltaModel;
  codexDelta: SimulationCodexDeltaModel;
  catalogEntries?: CanonV6CatalogEntry[];
  contradictionOutcome?: CanonContradictionOutcome | null;
  relationshipInterpretations?: ActionRelationshipInterpretation[];
  actionClassification?: SimulationActionClassificationModel;
  turnBudgetDelta?: SimulationTurnBudgetDeltaModel;
}

export class SimulationModelParser {
  /**
   * Robustly parses and normalizes the JSON output of the Pass 1 Simulation Turn.
   */
  public static parse(raw: any): SimulationTurnResultModel {
    if (!raw || typeof raw !== 'object') {
      throw new Error('Simulation output must be a valid JSON object.');
    }
    return ScenarioJsonProcessorService.normalizeSimulationResult(raw);
  }
}
