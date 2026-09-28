import { RagChunk, ScoredRagChunk } from './rag.models.js';
import { StructuredMemoryRecord } from './story-memory.models.js';
import { ScoredVectorMemory } from './narrative-vector.models.js';

export const CORE_SYSTEM_PROMPT_VERSION = 'v2.1.0-vector-supplemented-narrative';

export interface AuthoritativeStateSnapshot {
  player: {
    name: string;
    publicIdentity?: string;
    fatigue: { current: number; max: number };
  };
  scene: {
    worldId: string;
    locationLabel: string;
    locationDetail?: string;
    timeLabel: string;
    currentPressure?: string;
  };
  activeMissions: Array<{
    id: string;
    title: string;
    goal: string;
    reward: string;
    status: string;
  }>;
  carriedInventory: Array<{
    name: string;
    description?: string;
  }>;
  activeStatuses: Array<{
    name: string;
    severity?: string;
    description?: string;
  }>;
  assets: {
    rewardPoints: number;
    sidePlotDetails: Record<string, number>;
  };
  unresolvedConsequences?: string[];
}

export interface SectionTokenCount {
  name: 'system' | 'state' | 'lore' | 'memory' | 'recent_turns' | 'player_action' | 'vector_memory';
  estimatedTokens: number;
  budgetTokens: number;
  trimmedCount?: number;
}

export interface TokenReport {
  estimatedTotalTokens: number;
  maxInputBudget: number;
  maxOutputTokens: number;
  sections: SectionTokenCount[];
  trimmedItems: string[];
}

export interface ContextDebugMetadata {
  corePromptVersion: string;
  stablePrefixHash: string;
  isCacheEligible: boolean;
  modelId: string;
  maxOutputTokens: number;
  selectedChunks: Array<{
    id: string;
    title: string;
    score: number;
    tokens: number;
  }>;
  excludedChunks: Array<{
    id: string;
    title: string;
    reason: string;
  }>;
  selectedMemories: Array<{
    id: string;
    title: string;
    type: string;
    certainty: string;
    tokens: number;
  }>;
  supplementaryVectorMemories?: Array<{
    id: string;
    title: string;
    eventSeq: number;
    similarity: number;
    combinedScore: number;
    isOutsideSlidingWindow: boolean;
  }>;
  trimmedSections: string[];
  assembledAt: string;
}

export interface AssembledContext {
  stableSystemInstruction: string;
  authoritativeStateSnapshotJson: string;
  retrievedLoreText: string;
  memorySummariesText: string;
  recentTurnWindowText: string;
  supplementaryVectorContext?: string;
  supplementaryVectorMemories?: ScoredVectorMemory[];
  currentPlayerAction: string;
  fullAssembledText: string;
  tokenReport: TokenReport;
  debugMetadata: ContextDebugMetadata;
  resolvedStoryPacket?: any;
  ragMs?: number;
  graphMs?: number;
  contextAssemblyMs?: number;
}

export interface StatePatch {
  fatigueChange: number;
  rewardPointsChange: number;
  sidePlotChange?: Record<string, number>;
  mentalState?: { label: string; description: string };
  bodyState?: { label: string; description: string };
  newStatuses?: Array<{ name: string; description?: string; severity?: 'neutral' | 'minor' | 'moderate' | 'severe' | 'critical' }>;
  removedStatusNames?: string[];
  removedItems?: string[];
  missionUpdates?: Array<{ id: string; status: 'active' | 'completed' | 'failed'; rewardClaimed?: boolean }>;
  newMissions?: Array<{ id?: string; title: string; goal: string; reward: string; description?: string }>;
  discoveredCodex?: Array<{ name: string; description: string; kind?: string }>;
}

export interface TurnExecutionResponse {
  narrative: string;
  statePatch: StatePatch;
  godSystemAnnouncement?: any;
  lordGodAnnouncement?: any;
  metadata?: Record<string, unknown>;
}
