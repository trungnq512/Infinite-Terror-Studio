export type RagChunkType =
  | 'canon_rule'
  | 'world_lore'
  | 'monster_data'
  | 'item_rule'
  | 'character_profile'
  | 'mechanic'
  | 'flavor';

export interface RagChunk {
  id: string;
  title: string;
  text: string;
  type: RagChunkType;
  tags: string[];
  entities: string[];
  worldId: string; // 'global' | 'resident-evil-1' | 'alien-1' | 'lord-god-space' | etc.
  priority: number; // 1 (low flavor) to 10 (absolute hard rule)
  isHardRule: boolean;
  tokenEstimate: number;
  updatedAt: string;
}

export interface RetrievalQuery {
  actionText: string;
  entities: string[];
  tags?: string[];
  worldId: string;
  location?: string;
  maxChunks?: number;
  tokenBudget?: number;
}

export interface ScoreBreakdown {
  keywordScore: number;
  recencyOrWorldScore: number;
  entityScore: number;
  priorityWeight: number;
  embeddingScore?: number;
}

export interface ScoredRagChunk {
  chunk: RagChunk;
  score: number;
  breakdown: ScoreBreakdown;
  included: boolean;
  exclusionReason?: string;
}
