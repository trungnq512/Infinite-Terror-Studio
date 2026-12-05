export interface RecognizedEntityModel {
  id: string;
  name: string;
  type: 'character' | 'item' | 'location' | 'concept' | 'status' | string;
  kind?: string;
  category?: string;
  tags?: string[];
  description: string;
  relationships?: Array<{
    targetId: string;
    relationType: string;
    description: string;
  }>;
}

export interface TacticalSectorModel {
  id: string;
  name: string;
  code: string;
  type: string;
  description: string;
  isCurrentLocation: boolean;
}

export interface TacticalEntityModel {
  id: string;
  name: string;
  x: number;
  y: number;
  type: string;
  isHostile: boolean;
}

export interface SkillItemModel {
  id: string;
  name: string;
  level: number;
  proficiency: number;
  unlocked: boolean;
  description: string;
}

export type SidePlotRank = 'F' | 'D' | 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS';

export const DEFAULT_SIDE_PLOT_DELTAS: Record<SidePlotRank, number> = {
  F: 0,
  D: 0,
  C: 0,
  B: 0,
  A: 0,
  S: 0,
  SS: 0,
  SSS: 0,
};

export interface ItemDurability {
  current: number;
  max: number;
}

export interface GodSystemShopItemModel {
  title: string;
  name: string;
  source: string;
  category: string; // e.g., Weapon, Bloodline, Item
  rank: string;
  rankFloor: string;
  pricePoints: number;
  priceSidePlotRank?: string; // e.g., 'B'
  rating: number; // 0-100
  ratingNote: string;
  description: string;
  progression: string;
}

export interface MissionItemModel {
  id: string;
  title: string;
  description: string;
  goal?: string;
  isMain?: boolean;
  type?: string;
  status: 'active' | 'completed' | 'failed' | string;
  rewardPoints: number;
  sidePlotDetails?: Record<SidePlotRank, number>;
  sidePlots?: Record<string, number> | string;
  reward?: string;
  failurePenalty?: string;
  deadline?: string;
  progressPercentage?: number;
}

export const CURRENT_ENVELOPE_VERSION = '3.0.0';

export interface NarrativeTurnEnvelope {
  version?: string;
  packetType?: 'turn_request' | 'turn_response' | string;
  narrative: {
    sceneDescription: string;
    dialogue?: string;
    playerAction?: string;
    godSystemAnnouncements: string[];
    choices?: string[];
    timestamp: string;
    location: string;
    stopPoint?: string;
  };
  stateDeltas: {
    staminaDelta: number;
    fatigueAccumulation: number;
    fatigueDelta?: number; // Backward-compatible alias
    rewardPointsDelta: number;
    sidePlotDeltas: Record<SidePlotRank, number>;
    statusConditionsAdded: Array<{
      id?: string;
      name: string;
      label?: string;
      description?: string;
      severity?: string;
    }>;
    statusConditionsRemoved: string[];
    itemsAdded: Array<{
      id?: string;
      name: string;
      description?: string;
      kind?: string;
      quantity?: number;
      durability?: ItemDurability | number;
    }>;
    itemsRemoved: string[];
  };
  codexEntities: {
    recognizedEntities: RecognizedEntityModel[];
  };
  tacticalMap?: {
    gridWidth: number;
    gridHeight: number;
    playerPosition: { x: number; y: number };
    sectors?: TacticalSectorModel[];
    entities: TacticalEntityModel[];
  };
  skills?: SkillItemModel[];
  missions?: MissionItemModel[];
  shopItemQueries?: GodSystemShopItemModel[];
  status: {
    turnCount: number;
    currentDangerLevel: string;
    phase: string;
  };
}

export interface EnvelopeValidationResult {
  isValid: boolean;
  envelope: NarrativeTurnEnvelope;
  errors: string[];
  warnings: string[];
  repaired: boolean;
}

export class MalformedPacketError extends Error {
  public readonly rawPayload: unknown;
  public readonly validationErrors: string[];
  public readonly fallbackEnvelope?: NarrativeTurnEnvelope;

  constructor(message: string, rawPayload: unknown, validationErrors: string[] = [], fallbackEnvelope?: NarrativeTurnEnvelope) {
    super(message);
    this.name = 'MalformedPacketError';
    this.rawPayload = rawPayload;
    this.validationErrors = validationErrors;
    this.fallbackEnvelope = fallbackEnvelope;
  }
}
