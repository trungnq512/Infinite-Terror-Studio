import { CampaignSnapshot, CodexEntry, MissionCard, NarrativeEntry } from '../../types.js';
import { RollingArcPlan, RollingArcPlanner } from './rolling-arc-planner.js';
import { HierarchicalContext, HierarchicalArcCompressor } from './hierarchical-arc-compressor.js';
import { ModularRule, ModularRulesEngine } from './modular-rules.engine.js';

export type StoryThreadStatus = 'open' | 'progressing' | 'blocked' | 'resolved' | 'abandoned';
export type ForeshadowingStatus = 'introduced' | 'active' | 'progressed' | 'resolved' | 'abandoned';

export interface StoryThreadV1 { id: string; title: string; status: StoryThreadStatus; priority: number; introducedAtEventSeq: number; lastProgressEventSeq: number; relatedEntityIds: string[]; nextExpectedProgress?: string; }
export interface ForeshadowingRecordV1 { id: string; clue: string; status: ForeshadowingStatus; importance: number; introducedAtEventSeq: number; relatedEntityIds: string[]; expectedPayoff?: string; }
export interface TimelineEventV1 { id: string; eventSeq: number; inWorldTime: string; location: string; actorIds: string[]; eventType: 'turn' | 'mission' | 'state_change'; summary: string; causalEventIds: string[]; }
export interface CharacterSnapshotV1 { entityId: string; name: string; role: 'player' | 'npc'; location: string; condition: string; emotionalState: string; goals: string[]; lastAppearanceEventSeq: number; appearanceCount: number; }

/** Canonical runtime projection. Persisted StoryState will replace this adapter in the save-schema phase. */
export interface StoryStateV1 {
  schemaVersion: 1;
  campaignId: string;
  eventSeq: number;
  progression: { volume: number; arc: number; chapter: number };
  currentScene: { location: string; time: string; pressure?: string };
  player: CharacterSnapshotV1;
  characters: CharacterSnapshotV1[];
  missions: MissionCard[];
  inventory: CodexEntry[];
  skills: CodexEntry[];
  statuses: CodexEntry[];
  foundations: CodexEntry[];
  recentEvents: NarrativeEntry[];
  timeline: TimelineEventV1[];
  storyThreads: StoryThreadV1[];
  foreshadowing: ForeshadowingRecordV1[];
  rollingArcPlan?: RollingArcPlan;
  hierarchicalContext?: HierarchicalContext;
  activeModularRules?: ModularRule[];
}

export interface NarrativeContractV1 {
  schemaVersion: 1;
  objective: string;
  route: string;
  requiredLocation: string;
  requiredCharacters: string[];
  requiredBeats: string[];
  forbiddenMoves: string[];
  continuityChecks: string[];
  activeThreadIds: string[];
  activeForeshadowingIds: string[];
  minimumNarrativeCharacters: number;
  hookGoal: string;
  rollingAct?: string;
  rollingObjective?: string;
  earlyClimaxEnforced?: boolean;
  arbitrationChecklist?: string[];
}

export interface ContextPackV1 {
  schemaVersion: 1;
  state: Pick<StoryStateV1, 'currentScene' | 'player' | 'missions' | 'inventory' | 'skills' | 'statuses'>;
  contract: NarrativeContractV1;
  recentEvents: Array<Pick<TimelineEventV1, 'eventSeq' | 'location' | 'summary'>>;
  activeThreads: StoryThreadV1[];
  activeForeshadowing: ForeshadowingRecordV1[];
  selectedLore: string[];
  tokenBudget: { mandatory: number; highPriority: number; optional: number };
  exclusions: string[];
  rollingArcPlan?: RollingArcPlan;
  hierarchicalSummary?: string;
  modularRulesPrompt?: string;
}

export interface StoryStateDeltaV1 { schemaVersion: 1; baseEventSeq: number; fatigueChange: number; missionUpdates: Array<{ id: string; status: 'active' | 'completed' | 'failed' }>; codexAdds: Array<{ name: string; kind: string }>; codexRemovals: string[]; npcUpdates: Array<{ npcId?: string; npcName?: string; trustChange?: number; affectionChange?: number; status?: string }>; }
export interface ValidationIssueV1 { code: string; message: string; }
export interface NarrativeValidationResultV1 { valid: boolean; issues: ValidationIssueV1[]; }

export function projectStoryState(campaign: CampaignSnapshot): StoryStateV1 {
  const scene = campaign.sidebar?.sceneContext;
  const location = scene?.locationLabel || 'Bối cảnh chưa xác định';
  const playerName = campaign.sidebar?.character?.name || campaign.name;
  const narratives = campaign.narratives || [];
  const recentEvents = narratives.slice(-4);
  const activeMissions = (campaign.missions || []).filter((mission) => mission.status === 'active');
  const npcSnapshots = (campaign.npcs || []).map((npc) => ({
    entityId: npc.npcId,
    name: npc.npcName,
    role: 'npc' as const,
    location,
    condition: npc.status || 'active',
    emotionalState: npc.psychologicalState || 'unknown',
    goals: [],
    lastAppearanceEventSeq: campaign.eventSeq,
    appearanceCount: narratives.filter((entry) => (entry.narrative || '').toLowerCase().includes((npc.npcName || '').toLowerCase())).length,
  }));

  const rollingArcPlan = new RollingArcPlanner().plan(campaign);
  const hierarchicalContext = new HierarchicalArcCompressor().compress(
    campaign.narratives || [],
    campaign.eventSeq || 1,
    campaign.missions || [],
    campaign.codexEntries || []
  );
  const activeModularRules = ModularRulesEngine.getInstance().getRules({
    isHellMode: !!campaign.isHellMode,
  });

  return {
    schemaVersion: 1,
    campaignId: campaign.id,
    eventSeq: campaign.eventSeq,
    progression: {
      volume: 1,
      arc: rollingArcPlan.compass.currentAct === 'act_1_incursion' ? 1 : rollingArcPlan.compass.currentAct === 'act_2_escalation' ? 2 : 3,
      chapter: Math.max(1, Math.ceil(campaign.eventSeq / 10)),
    },
    currentScene: { location, time: scene?.timeLabel || 'Ngày 1 - 00:00', pressure: scene?.locationDetail },
    player: {
      entityId: 'player:' + campaign.id,
      name: playerName,
      role: 'player',
      location,
      condition: campaign.sidebar?.statusSummary?.bodyState?.label || 'Khỏe mạnh',
      emotionalState: campaign.sidebar?.statusSummary?.mentalState?.label || 'Tỉnh táo',
      goals: activeMissions.map((mission) => mission.goal),
      lastAppearanceEventSeq: campaign.eventSeq,
      appearanceCount: narratives.length,
    },
    characters: npcSnapshots,
    missions: campaign.missions || [],
    inventory: (campaign.codexEntries || []).filter((entry) => entry.kind === 'item'),
    skills: (campaign.codexEntries || []).filter((entry) => entry.kind === 'skill'),
    statuses: (campaign.codexEntries || []).filter((entry) => entry.kind === 'status'),
    foundations: (campaign.codexEntries || []).filter((entry) => entry.kind === 'foundation'),
    recentEvents,
    timeline: recentEvents.map((entry) => ({
      id: 'timeline:' + entry.eventSeq,
      eventSeq: entry.eventSeq,
      inWorldTime: scene?.timeLabel || '',
      location,
      actorIds: ['player:' + campaign.id],
      eventType: 'turn' as const,
      summary: entry.narrativeSummary || String(entry.narrative || '').slice(0, 500),
      causalEventIds: entry.eventSeq > 1 ? ['timeline:' + (entry.eventSeq - 1)] : [],
    })),
    storyThreads: activeMissions.map((mission) => ({
      id: 'mission:' + mission.id,
      title: mission.title,
      status: 'open' as const,
      priority: mission.isMainMission ? 10 : 6,
      introducedAtEventSeq: 0,
      lastProgressEventSeq: campaign.eventSeq,
      relatedEntityIds: [mission.id],
      nextExpectedProgress: mission.goal,
    })),
    foreshadowing: (rollingArcPlan.vision.foreshadowingSeeds || []).map((seed, idx) => ({
      id: `fore-${campaign.eventSeq}-${idx}`,
      clue: seed,
      status: 'active' as const,
      importance: 7,
      introducedAtEventSeq: campaign.eventSeq,
      relatedEntityIds: [],
    })),
    rollingArcPlan,
    hierarchicalContext,
    activeModularRules,
  };
}
