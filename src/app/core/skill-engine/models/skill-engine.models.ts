/**
 * Skill Engine Models & Type Definitions
 * 
 * Defines the core ontology for:
 * - Talent, Trait, Knowledge, Capability, Skill, Proficiency, and Potential.
 * - Six Attributes affinity vector.
 * - Human Capability Validation & World Capability Rules.
 * - Provenance, Evolution, and Acquisition records.
 */

export type ProficiencyLevel =
  | 'NONE'
  | 'BASIC'
  | 'FAMILIAR'
  | 'COMPETENT'
  | 'PROFICIENT'
  | 'EXPERT'
  | 'MASTER';

export type CapabilityType =
  | 'TALENT'
  | 'TRAIT'
  | 'KNOWLEDGE'
  | 'CAPABILITY'
  | 'SKILL';

export type CapabilityCategory =
  | 'PHYSICAL'
  | 'SENSORY'
  | 'COGNITIVE'
  | 'MEMORY'
  | 'MOTOR'
  | 'SOCIAL'
  | 'EMOTIONAL'
  | 'LINGUISTIC'
  | 'CREATIVE'
  | 'TECHNICAL'
  | 'PROFESSIONAL'
  | 'PERCEPTUAL'
  | 'BEHAVIORAL'
  | 'NEUROLOGICAL'
  | 'MARTIAL'
  | 'GENETIC'
  | 'SUPERNATURAL';

export type CapabilityOrigin =
  | 'STARTING'
  | 'ACQUIRED'
  | 'AWAKENED'
  | 'EVOLVED'
  | 'GRANTED'
  | 'DISCOVERED';

export type CapabilityPhase = 1 | 2;

export type CapabilityRarity =
  | 'COMMON'
  | 'UNCOMMON'
  | 'RARE'
  | 'EXTREMELY_RARE'
  | 'IMPOSSIBLE';

export type ValidationStatus =
  | 'VALID'
  | 'VALID_AFTER_NORMALIZATION'
  | 'INVALID'
  | 'UNCERTAIN';

export type AcquisitionSourceType =
  | 'TRAINING'
  | 'PRACTICE'
  | 'TEACHER'
  | 'BOOK'
  | 'OBSERVATION'
  | 'QUEST'
  | 'SHOP'
  | 'ITEM'
  | 'EXPERIMENT'
  | 'DISCOVERY'
  | 'EVENT'
  | 'AWAKENING'
  | 'GRANTED'
  | 'EVOLVED'
  | 'DISCOVERED';

export interface AcquisitionResult {
  success: boolean;
  skill?: SkillCapabilityModel;
  validation: ValidationResult;
  reason?: string;
}

/**
 * Six Attributes Vector supported by the Skill Engine:
 * Strength, Spirit, Dexterity, Luck, Insight, Soul.
 */
export interface SixAttributesVector {
  strength: number;
  spirit: number;
  dexterity: number;
  luck: number;
  insight: number;
  soul: number;
}

/**
 * Attribute Affinity Weights (sum to ~1.0 or normalized).
 */
export interface AttributeAffinityVector {
  strength: number;
  spirit: number;
  dexterity: number;
  luck: number;
  insight: number;
  soul: number;
}

/**
 * Detailed provenance tracking why and how this capability exists.
 */
export interface CapabilityProvenance {
  origin: CapabilityOrigin;
  source?: string;
  acquiredAt?: string;
  evidence: string[];
  narrativeAnchor?: string;
}

/**
 * Validation result emitted by Human or World Capability Validators.
 */
export interface ValidationResult {
  status: ValidationStatus;
  classification: CapabilityRarity;
  basis: string[];
  reason?: string;
  normalized: boolean;
  original?: string;
  normalizedDescription?: string;
  confidence: number;
}

/**
 * Unified Skill / Capability domain model.
 */
export interface SkillCapabilityModel {
  id: string;
  name: string;
  originalName?: string;
  type: CapabilityType;
  category: CapabilityCategory;
  origin: CapabilityOrigin;
  phase: CapabilityPhase;

  proficiency: ProficiencyLevel;
  mastery: number; // 0.0 to 1.0 within the current proficiency level
  potential: ProficiencyLevel;

  rarity: CapabilityRarity;
  isLatent?: boolean;

  attributes: AttributeAffinityVector;

  description: string;
  normalizedDescription?: string;

  mechanics: string[];
  limitations: string[];
  requirements: string[];
  evidence: string[];

  validation: ValidationResult;

  potentialDevelopment: string[];
  evolutionChain?: string[];

  createdAt: string;
  updatedAt: string;
}

/**
 * World Capability Rules used for Phase 2 validation.
 */
export interface WorldCapabilityRules {
  supernatural: boolean;
  magic: boolean;
  teleportation: boolean;
  flight: boolean;
  psychicAbilities: boolean;
  soulManipulation: boolean;
  cybernetics?: boolean;
  geneModification?: boolean;
  allowedTiers?: string[];
  allowedSources?: AcquisitionSourceType[];
  specialRestrictions?: string[];
}

/**
 * Acquisition event structure for Phase 2.
 */
export interface AcquisitionEvent {
  source: AcquisitionSourceType;
  sourceName: string;
  intendedCapabilityName: string;
  description?: string;
  evidence?: string;
  contextNarrative?: string;
  timestamp?: string;
  rawPayload?: Record<string, unknown>;
}

/**
 * Character Context passed to Phase 1 Inference.
 */
export interface CharacterInferenceContext {
  name: string;
  age?: number;
  occupation: string;
  background: string;
  bgOrigin?: string;
  bgPersonality?: string;
  bgTurningPoint?: string;
  humanTalents?: string;
  basicItems?: string;
  clothing?: string;
  attributes?: Partial<SixAttributesVector> | Record<string, number>;
  knowledge?: string[];
  lifeExperiences?: string[];
}

/**
 * Candidate capability proposed prior to validation & normalization.
 */
export interface CandidateCapability {
  name: string;
  type: CapabilityType;
  category?: CapabilityCategory;
  description: string;
  evidence: string[];
  suggestedProficiency?: ProficiencyLevel;
  suggestedPotential?: ProficiencyLevel;
  affinity?: Partial<AttributeAffinityVector>;
  rarity?: CapabilityRarity;
}
