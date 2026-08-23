export type MemoryFactCertainty = 'confirmed' | 'rumor_uncertain' | 'player_assumption';

export type MemoryRecordType =
  | 'permanent_fact'
  | 'character_relationship'
  | 'unresolved_thread'
  | 'world_change'
  | 'mission_history'
  | 'recent_scene_summary';

export interface StructuredMemoryRecord {
  id: string;
  type: MemoryRecordType;
  title: string;
  content: string;
  certainty: MemoryFactCertainty;
  relatedEntities: string[];
  relatedMissions: string[];
  relatedLocations: string[];
  worldId: string;
  sourceTurnRange: {
    startSeq: number;
    endSeq: number;
  };
  createdAt: string;
  updatedAt: string;
  tokenEstimate: number;
  relevanceScore?: number;
}

export interface CampaignMemoryStore {
  campaignId: string;
  permanentFacts: StructuredMemoryRecord[];
  characterRelationships: StructuredMemoryRecord[];
  unresolvedThreads: StructuredMemoryRecord[];
  worldChanges: StructuredMemoryRecord[];
  missionHistory: StructuredMemoryRecord[];
  recentSceneSummary: StructuredMemoryRecord | null;
  lastSummarizedSeq: number;
  totalRawTurnsSinceSummary: number;
}

export interface MemoryQuery {
  actionText: string;
  entities: string[];
  missionIds: string[];
  location: string;
  worldId: string;
  maxRecords?: number;
  tokenBudget?: number;
}
