export type RagChunkType =
  | 'canon_rule'
  | 'world_lore'
  | 'monster_data'
  | 'item_rule'
  | 'character_profile'
  | 'mechanic'
  | 'flavor'
  | 'contract'
  | 'system_prompt'
  | 'genesis_canon'
  | 'native_npc'
  | 'native_item'
  | 'plot_timeline';

export interface RagGraphEdge {
  targetId: string;
  relation:
    | 'constrains'
    | 'enforces'
    | 'elaborates'
    | 'depends_on'
    | 'causes'
    | 'grounds_in'
    | 'precedes'
    | 'scales_with'
    | 'relates_to';
  weight: number; // 0.1 to 1.0
}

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
  graphEdges?: RagGraphEdge[];
  sourceFile?: string;
}

export type RagStrategyType = 'hybrid' | 'agentic' | 'graph' | 'standard';

export interface RetrievalQuery {
  actionText: string;
  entities: string[];
  tags?: string[];
  worldId: string;
  location?: string;
  maxChunks?: number;
  tokenBudget?: number;
  strategy?: RagStrategyType;
}

export interface ScoreBreakdown {
  keywordScore: number;
  recencyOrWorldScore: number;
  entityScore: number;
  priorityWeight: number;
  graphHopBonus?: number;
  agenticRelevanceBonus?: number;
  embeddingScore?: number;
}

export interface ScoredRagChunk {
  chunk: RagChunk;
  score: number;
  breakdown: ScoreBreakdown;
  included: boolean;
  exclusionReason?: string;
  traversalPath?: string[];
}

export interface GenesisRagResult {
  strategy: RagStrategyType;
  selectedChunks: ScoredRagChunk[];
  simulationPromptBlock: string;
  openingWriterFacts: string[];
  telemetry: {
    totalEvaluated: number;
    selectedCount: number;
    graphHops: number;
    seedEntities: string[];
    facetsCovered: string[];
    executionTimeMs: number;
    tokenEstimate: number;
  };
}
