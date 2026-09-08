import { ActionRelationshipInterpretation, CharacterPersonality } from './relationship.models.js';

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
  status?: 'active' | 'injured' | 'separated' | 'deceased';
  actionSummary?: string;
  equipment?: string[];
  relationshipInterpretation?: ActionRelationshipInterpretation;
}

export interface SimulationMissionDeltaModel {
  update: Array<{
    id: string;
    status: 'active' | 'completed' | 'failed';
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
  }>;
  remove?: string[];
}

export interface SimulationSidebarDeltaModel {
  fatigueChange?: number;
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
  relationshipInterpretations?: ActionRelationshipInterpretation[];
}

export class SimulationModelParser {
  /**
   * Robustly parses and normalizes the JSON output of the Pass 1 Simulation Turn.
   */
  public static parse(raw: any): SimulationTurnResultModel {
    if (!raw || typeof raw !== 'object') {
      throw new Error('Simulation output must be a valid JSON object.');
    }

    const eventSummary = String(raw.eventSummary || raw.summary || raw.actionSummary || 'Hành động đã được thực hiện.').trim();
    const actionConsequences = String(raw.actionConsequences || raw.consequences || raw.result || 'Môi trường xung quanh có biến chuyển.').trim();
    const suggestedAction = String(raw.suggestedAction || raw.suggestion || 'Quan sát tình huống và quyết định tiếp theo.').trim();
    const lordGodAnnouncement = raw.lordGodAnnouncement || raw.godSystemAnnouncement || null;

    const sidebarDelta: SimulationSidebarDeltaModel = raw.sidebarDelta && typeof raw.sidebarDelta === 'object'
      ? raw.sidebarDelta
      : {};

    const missionDeltaRaw = raw.missionDelta && typeof raw.missionDelta === 'object' ? raw.missionDelta : {};
    const missionDelta: SimulationMissionDeltaModel = {
      update: Array.isArray(missionDeltaRaw.update) ? missionDeltaRaw.update : [],
      add: Array.isArray(missionDeltaRaw.add) ? missionDeltaRaw.add : [],
    };

    const codexDeltaRaw = raw.codexDelta && typeof raw.codexDelta === 'object' ? raw.codexDelta : {};
    const codexDelta: SimulationCodexDeltaModel = {
      add: Array.isArray(codexDeltaRaw.add) ? codexDeltaRaw.add : [],
      remove: Array.isArray(codexDeltaRaw.remove) ? codexDeltaRaw.remove : [],
    };

    // If discoveredCodex exists on root or sidebarDelta, merge into codexDelta
    if (Array.isArray(raw.discoveredCodex)) {
      codexDelta.add.push(...raw.discoveredCodex);
    }
    if (Array.isArray((sidebarDelta as any).discoveredCodex)) {
      codexDelta.add.push(...(sidebarDelta as any).discoveredCodex);
    }

    const relationshipInterpretations = Array.isArray(raw.relationshipInterpretations)
      ? raw.relationshipInterpretations
      : (Array.isArray(sidebarDelta.relationshipInterpretations) ? sidebarDelta.relationshipInterpretations : undefined);

    return {
      eventSummary,
      actionConsequences,
      suggestedAction,
      lordGodAnnouncement: typeof lordGodAnnouncement === 'string' && lordGodAnnouncement.trim().length > 0 ? lordGodAnnouncement.trim() : null,
      godSystemAnnouncement: typeof lordGodAnnouncement === 'string' && lordGodAnnouncement.trim().length > 0 ? lordGodAnnouncement.trim() : null,
      sidebarDelta,
      missionDelta,
      codexDelta,
      relationshipInterpretations,
    };
  }
}
