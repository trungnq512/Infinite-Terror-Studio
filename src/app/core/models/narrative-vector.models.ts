export type NarrativeVectorChunkType =
  | 'narrative_turn'
  | 'player_action'
  | 'episodic_arc'
  | 'memory_fact'
  | 'codex_discovery'
  | 'world_lore_rag';

export interface NarrativeVectorChunk {
  id: string;
  campaignId: string;
  eventSeq: number;
  endEventSeq?: number;
  type: NarrativeVectorChunkType;
  title: string;
  text: string;
  embedding: number[];
  entities: string[];
  location?: string;
  worldId?: string;
  tokenEstimate: number;
  createdAt: string;
  updatedAt: string;
}

export interface VectorMemoryQuery {
  campaignId: string;
  queryText: string;
  entities?: string[];
  activeWindowMinSeq?: number;
  topK?: number;
  minSimilarity?: number;
  tokenBudget?: number;
}

export interface ScoredVectorMemory {
  chunk: NarrativeVectorChunk;
  similarity: number;
  combinedScore: number;
  isOutsideSlidingWindow: boolean;
  reason?: string;
}
