export type EntityKind = 'npc' | 'item' | 'item_fragment' | 'status' | 'codex' | 'teammate' | 'world' | 'skill' | 'lore' | 'quest';

export interface BaseRegistryEntity {
  id: string; // Immutable Primary Key e.g., 'item_knife_m9_01', 'status_clear_mind_01'
  kind: EntityKind;
  name: string;
  aliases?: string[];
  description: string;
  tags?: string[];
  metadata?: Record<string, unknown>;
}

export interface SkillRegistryEntity extends BaseRegistryEntity {
  kind: 'skill';
  category: 'active' | 'passive' | 'buff_debuff';
  rarity?: 'F' | 'E' | 'D' | 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS';
  unlockRequirement?: string;
}

export interface ItemRegistryEntity extends BaseRegistryEntity {
  kind: 'item' | 'item_fragment';
  durability?: number;
  maxDurability?: number;
  utility?: string;
  canFragment?: boolean;
  fragmentResultIds?: string[];
}

export interface StatusRegistryEntity extends BaseRegistryEntity {
  kind: 'status';
  category: 'buff' | 'debuff' | 'neutral';
  statRequirementsToResist?: {
    mentalForce?: number;
    intelligence?: number;
    cellVitality?: number;
    immunity?: number;
    muscleStrength?: number;
  };
  conflictsWithStatusIds?: string[];
  clearsStatusIds?: string[];
  resultStatusIfOverriddenId?: string;
  defaultDurationTurns?: number;
}

export interface NpcRegistryEntity extends BaseRegistryEntity {
  kind: 'npc';
  faction?: string;
  isBoss?: boolean;
  isSubBoss?: boolean;
  threatLevel?: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' | 'HELL' | 'FRIENDLY' | 'UNKNOWN';
}

export interface TeammateRegistryEntity extends BaseRegistryEntity {
  kind: 'teammate';
  publicIdentity?: string;
  status: 'active' | 'injured' | 'incapacitated' | 'deceased';
  unlockedSkills?: string[];
}

export interface WorldRegistryEntity extends BaseRegistryEntity {
  kind: 'world';
  movieContinuityId?: string;
  hasSequelConsequences?: boolean;
  consequencesFromPrevious?: string[];
  environmentalRules?: string[];
  unlockedLocations?: string[];
}

export interface CodexRegistryEntity extends BaseRegistryEntity {
  kind: 'codex';
  confidence?: number;
  isQuestItem?: boolean;
}

export interface ActiveStatusInstance {
  statusId: string; // Matches StatusRegistryEntity.id
  name: string;
  category: 'buff' | 'debuff' | 'neutral';
  description?: string;
  appliedAtSeq: number;
  expiresAtSeq?: number;
  durationRemainingTurns?: number;
}

export interface ActiveItemInstance {
  itemId: string; // Matches ItemRegistryEntity.id
  name: string;
  kind: 'item' | 'item_fragment';
  durability: number;
  maxDurability: number;
  isBroken: boolean;
  canSalvageFragments: boolean;
}

export interface ItemSalvageResult {
  originalItemId: string;
  action: 'PURGED' | 'CONVERTED_TO_FRAGMENTS';
  reason: string;
  spawnedFragments: ActiveItemInstance[];
}
