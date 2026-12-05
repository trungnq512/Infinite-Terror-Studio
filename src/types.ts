import { NPCModel } from './app/core/models/NPC.js';
import { TacticalMapData } from './app/core/models/tactical-map.js';
import { RagChunk } from './app/core/models/rag.models.js';

export type WritingStyle = 'creative_free' | 'canon_strict';
export type RagStrategy = 'hybrid' | 'agentic' | 'graph' | 'standard';
export type ContentMode = 'safe' | 'mature_subject_to_policy';
export type ThemePreference = 'dark' | 'light';
export type ProviderId = 'google' | 'cerebras' | 'openrouter';
export type ProviderCredentialState = 'missing' | 'stored' | 'valid' | 'invalid' | 'unavailable';

export interface ConfirmedMovieWorld {
  query: string;
  title: string;
  vietnameseTitle?: string;
  releaseYear: number;
  genre: string;
  description: string;
  continuityNote?: string;
  entryLocation?: string;
  timelinePosition?: string;
  coreHazard?: string;
  threatTier?: string;
  confirmedAt: string;
}

export interface MovieWorldValidationResponse {
  valid: boolean;
  reason?: string;
  title?: string;
  vietnameseTitle?: string;
  releaseYear?: number;
  genre?: string;
  description?: string;
  continuityNote?: string;
  entryLocation?: string;
  timelinePosition?: string;
  coreHazard?: string;
  threatTier?: string;
}

export interface CharacterSetupFormValue {
  name: string;
  age: number | null;
  occupation: string;
  background: string;
  bgOrigin: string;
  bgPersonality: string;
  bgTurningPoint: string;
  humanTalents: string;
  basicItems: string;
  clothing?: string;
  adultConfirmed: boolean;
  writingStyle: WritingStyle;
  isHellMode?: boolean;
  ragStrategy?: RagStrategy;
  selectedMovieWorld?: ConfirmedMovieWorld | null;
}

export interface SceneContextSnapshot {
  timeLabel: string;
  locationLabel: string;
  locationDetail?: string;
  updatedEventSeq: number;
}

export interface AttributePresentation {
  mode: 'numeric' | 'descriptive';
  base?: number;
  current?: number;
  valueLabel?: string;
  modifiers: Array<{ source: string; direction: 'up' | 'down' | 'neutral'; description: string }>;
}

export interface AssetsSummary {
  rewardPoints: number;
  sidePlotDetails: Record<'F' | 'D' | 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS', number>;
  lastUpdatedEventSeq: number;
}

export interface SidebarSnapshot {
  eventSeq: number;
  sceneContext: SceneContextSnapshot;
  character: {
    name: string;
    publicIdentity?: string;
    stamina?: { current: number; max: number };
    staminaState?: any;
    badStatuses?: string[];
    adrenalineGeneState?: any;
    geneLockTier?: number;
  };
  attributes: {
    intelligence: AttributePresentation;
    mentalForce: AttributePresentation;
    neuralReflex: AttributePresentation;
    muscleStrength: AttributePresentation;
    cellVitality: AttributePresentation;
    immunity: AttributePresentation;
  };
  assets: AssetsSummary;
  skillsSummary: { knownCount: number; lastRefreshedEventSeq?: number };
  statusSummary: {
    consciousness?: { label: string; severity?: 'neutral' | 'minor' | 'moderate' | 'severe' | 'critical' };
    mentalState?: { label: string; description?: string };
    bodyState?: { label: string; description?: string };
    activeIssueCount: number;
    highestSeverity?: 'neutral' | 'minor' | 'moderate' | 'severe' | 'critical';
    lastRefreshedEventSeq?: number;
  };
  inventorySummary: { carriedCount: number; lastUpdatedEventSeq?: number };
  codexSummary: { entryCount: number; lastOptimizedAt?: string };
  npcSummary?: { squadCount: number; nativeCount: number; lastUpdatedEventSeq?: number };
}

export interface NarrativeEntry {
  id?: string; // Canonical Event ID (e.g. `narrative_turn_${eventSeq}`)
  eventSeq: number;
  playerAction: string;
  narrative: string;
  narrativeSummary?: string; // Concise summary to prevent information overflow
  narrativeBeats?: string[]; // Significant labels for the scene (e.g. "Máu đầu tiên", "Kẻ sống sót")
  backgroundEcho?: { title: string; content: string }; // Optional flashback/echo from character background
  createdAt: string;
  openSceneRef: string;
  godSystemAnnouncement?: any;
  lordGodAnnouncement?: any;
}

export interface ProviderProfile {
  id?: string;
  profileId: string;
  label: string;
  providerId: ProviderId;
  modelId: string;
  latencyMode: 'economy' | 'balanced' | 'low_latency';
  intelligenceMode: 'auto' | 'low' | 'medium' | 'high';
  credentialState: ProviderCredentialState;
  credentialLast4?: string;
  apiKey?: string;
  revision?: number;
  updatedAt: string;
}

export interface MissionProgressEntry {
  turnSeq: number;
  title?: string;
  actionSummary: string;
  impactDescription: string;
  impactType?: 'positive' | 'negative' | 'neutral';
  progressChange?: number;
  progressPercentage: number;
  status: 'active' | 'completed' | 'failed' | 'hidden';
  timestamp?: string;
}

export interface CanonV6DerivationLedger {
  source: string;
  keptCanon: string;
  omittedCanon: string;
  convergenceTier: string;
  incompatibilities: string;
}

export interface CanonV6CatalogEntry {
  id?: string;
  name: string;
  sourceContinuity: string;
  category: string;
  rank: string;
  rankFloor: string;
  rewardPointsCost: number | string;
  sidePlotRequirement: string;
  utilityRating: number;
  progressionPath: string;
  affectedAttributes: string;
  publicFunction: string;
  energyAndOperationRequirements: string;
  interactionNotes: string;
  isSystemDerived?: boolean;
  derivationLedger?: CanonV6DerivationLedger | null;
  inquiryType?: 'shop_lookup' | 'shop_purchase' | 'upgrade';
  worldName?: string;
  turnSeq?: number;
}

export interface CanonContradictionOutcome {
  detected: boolean;
  conflictingWith: string[];
  resolution: 'fusion' | 'fatal_overload' | 'conflict' | 'none';
  reason: string;
  fusedUpgrade?: CanonV6CatalogEntry | null;
}

export interface MissionCard {
  id: string;
  title: string;
  description: string;
  goal: string;
  reward: string;
  rewardPoints?: number;
  sidePlotDetails?: Record<'F' | 'D' | 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS', number>;
  failurePenalty?: string;
  isMainMission?: boolean;
  status: 'active' | 'completed' | 'failed' | 'hidden';
  deadline?: string;
  difficulty?: string;
  progressPercentage?: number;
  worldName?: string;
  latestProgressSummary?: string;
  history?: MissionProgressEntry[];
  progressHistory?: MissionProgressEntry[];
}

export type SkillOriginType = 'talent' | 'shop_purchase' | 'self_created' | 'gene_lock';

export type CodexEntry = {
  id: string;
  name: string;
  shortName?: string;
  title?: string;
  description: string;
  kind: string;
  tags: string[];
  aliases?: string[];
  significance?: string;
  confidence?: number;
  isQuestItem?: boolean;
  status?: string;
  activationType?: 'active' | 'passive';
  durability?: { current: number; max: number } | number;
  maxDurability?: number;
  quantity?: number;
  originType?: SkillOriginType;
  derivedFromAbility?: { id?: string; name: string };
  isSelfCreated?: boolean;
  isExplicitlyUnlocked?: boolean;
  parentSkillId?: string;
  upgradesFrom?: string;
  level?: number | string;
  stage?: number | string;
  rarity?: string;
  category?: string;
  type?: string;
  source?: string;
  usageInstructions?: string;
  condition?: string;
};

export interface MovieWorldPacingBudget {
  worldName: string;
  maxTurns: number;
  currentTurns: number;
  allocatedActs: {
    act1MaxTurns: number;
    act2MaxTurns: number;
    act3MaxTurns: number;
  };
  environmentalPressureProfile: {
    urgencyVector: string;
    collapseCondition: string;
    elasticityNotes?: string;
  };
  difficultyFactorRationale?: string;
  isBudgetExhausted?: boolean;
}

export interface EpisodicSummaryChunk {
  chapterIndex: number;
  title: string;
  startEventSeq: number;
  endEventSeq: number;
  summary: string;
  keyMilestones: string[];
}

export interface CampaignSnapshot {
  id: string;
  name: string;
  worldId?: string;
  status: 'active' | 'paused' | 'resurrection_intermission' | 'dead' | 'won';
  isHellMode?: boolean;
  threatEvaluation?: any;
  ragStrategy?: RagStrategy;
  ragTelemetry?: any;
  selectedMovieWorld?: ConfirmedMovieWorld;
  worldRagChunks?: RagChunk[];
  eventSeq: number;
  sidebar: SidebarSnapshot;
  narratives: NarrativeEntry[];
  missions: MissionCard[];
  codexEntries: CodexEntry[];
  catalogEntries?: CanonV6CatalogEntry[];
  npcs?: NPCModel[];
  narrativeBeatsHistory?: string[]; // Collection of all beats across the campaign
  episodicSummaries?: EpisodicSummaryChunk[]; // Chapter milestone summaries for Tier-2 memory
  movieWorldBudget?: MovieWorldPacingBudget;
  tacticalMap?: TacticalMapData;
}

export interface CharacterSetupFileV1 {
  kind: 'it.character-setup.v1';
  payload: CharacterSetupFormValue;
}

export interface SavedCampaignFileV1 {
  kind: 'it.saved-campaign.v1';
  campaign: CampaignSnapshot;
}

export interface HostUiPreferencesV1 {
  version: 1;
  theme: ThemePreference;
  activeProviderProfileId: string | null;
  providerProfiles: ProviderProfile[];
}

export interface ModelCapabilityDescriptor {
  id?: string;
  modelId?: string;
  providerId: ProviderId;
  providerName: string;
  label?: string;
  name?: string;
  displayName?: string;
  supportsTextGeneration: boolean;
  supportsStructuredOutput: boolean;
  supportsSystemInstructions: boolean;
  supportsStreaming?: boolean;
  source?: string;
}

export interface ProviderCatalogEntry {
  providerId: ProviderId;
  providerName: string;
  modelId: string;
  modelName: string;
  supportsStreaming: boolean;
}

export interface ProviderCatalogEntryV1 {
  providerId: ProviderId;
  providerName: string;
  status: 'available' | 'unavailable';
  models: ModelCapabilityDescriptor[];
  capabilities?: ModelCapabilityDescriptor[];
  error?: string;
  technicalError?: string;
}

export interface ProviderCatalogResponseV1 {
  version: 1;
  providers: ProviderCatalogEntryV1[];
}

export interface InitializeCampaignResult {
  campaign: CampaignSnapshot;
}

export interface TurnResponse {
  campaign: CampaignSnapshot;
}

export const HOST_UI_PREFERENCES_KEY = 'it.host-ui.v1.preferences';
export const STORY_MEMORY_KEY = 'it.story-memory.v1';
