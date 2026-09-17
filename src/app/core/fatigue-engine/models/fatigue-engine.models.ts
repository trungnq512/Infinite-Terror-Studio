export type ActivityClassification =
  | 'SLEEPING'
  | 'RESTING'
  | 'PASSIVE'
  | 'SEDENTARY'
  | 'LIGHT_ACTIVITY'
  | 'MODERATE_ACTIVITY'
  | 'HEAVY_ACTIVITY'
  | 'EXTREME_ACTIVITY';

export type InfluenceCategory =
  | 'PHYSICAL'               // Blunt trauma, cuts, fractures, burns, sprains, blood loss
  | 'NON_PHYSICAL'           // Magical pressure, energy drain, aura, supernatural suppression
  | 'MENTAL_PSYCHOLOGICAL'   // Fear, panic, extreme focus, anxiety, trauma
  | 'TOXIC_CHEMICAL'         // Poison, gas, drugs, venom, alcohol
  | 'ENVIRONMENTAL'          // Extreme heat/cold, altitude, toxic air, noise
  | 'MEDICAL_PHYSIOLOGICAL'   // Fever, illness, dehydration, infection, sleep deprivation
  | 'SUPERNATURAL_ABNORMAL';  // Curse, life drain, spatial anomaly

export type ConditionType = 'INSTANT' | 'TEMPORARY' | 'PERSISTENT' | 'PERMANENT';
export type ConditionSeverity = 'minor' | 'moderate' | 'severe' | 'critical';
export type StackingMode = 'ADDITIVE' | 'MULTIPLICATIVE' | 'HIGHEST_ONLY' | 'LOWEST_ONLY' | 'DIMINISHING';

export interface PersistentCondition {
  id: string;
  name: string;
  category: InfluenceCategory;
  type: ConditionType;
  severity: ConditionSeverity;
  durationMinutes?: number | null; // Null if permanent/untreated
  source?: string;
  active: boolean;
  isNew?: boolean; // Applies immediateImpact ONCE on creation, then set to false

  immediateImpact?: Partial<StaminaComponents>; // Applied ONCE on creation
  ongoingLoadPerMin?: Partial<StaminaComponents>; // Applied per minute
  activityAccumulationMultiplier?: number; // e.g. 1.4 = +40% activity stamina cost
  recoveryMultiplier?: Partial<Record<keyof StaminaComponents, number>>; // e.g. { physical: 0.5 }
  stackingMode?: StackingMode;
  description?: string;
}

export interface EnvironmentContext {
  isDangerZone?: boolean;
  temperatureCelsius?: number; // Normal is ~20°C. >35°C or <0°C adds environmental load
  airQuality?: 'NORMAL' | 'POOR' | 'TOXIC' | 'VACUUM';
  noiseLevel?: 'QUIET' | 'MODERATE' | 'LOUD' | 'DEAFENING';
  supernaturalPressure?: number; // 0 to 10 scale of magical/aura pressure
}

export interface ExternalEvent {
  name: string;
  category: InfluenceCategory;
  immediateImpact?: Partial<StaminaComponents>;
  condition?: PersistentCondition;
}

export interface StaminaComponents {
  physical: number;       // Physical exertion load
  mental: number;         // Cognitive / mental focus load
  neuromuscular: number;  // Reflex, motor precision, explosive output load
  stress: number;         // Psychological strain, fear & adrenaline wear
  [key: string]: number;  // Extensible for future components
}

export interface PhysiologicalProfile {
  recoveryCapacity: number;          // Base overall recovery capacity multiplier (1.0 = normal human)
  physicalRecoveryRate: number;      // Physical recovery rate per minute
  neuromuscularRecoveryRate: number;// Neuromuscular recovery rate per minute
  mentalRecoveryRate: number;        // Mental recovery rate per minute
  stressRecoveryRate: number;        // Stress recovery rate per minute
  sleepRecoveryMultiplier: number;   // Multiplier during SLEEPING
  passiveRecoveryMultiplier: number; // Multiplier during PASSIVE/RESTING
  conditioning: number;              // Conditioning level (0.5 = sedentary, 1.0 = fit, 2.0 = elite athlete)
  maxCapacity?: number;              // Tailored operational capacity threshold reference
}

export interface ActivityTimeSegment {
  activity: ActivityClassification;
  durationMinutes: number;
  intensity?: number; // Intensity factor (default 1.0)
}

export interface StaminaState {
  totalLoad: number; // Composite Exhaustion derived from components
  currentStamina: number; // The actual stamina value (Max - totalLoad)
  maxCapacity?: number; // Operational capacity threshold reference (e.g. 100)
  components: StaminaComponents;
  recovery: {
    ratePer10m: number; // Calculated net change over 10 minutes
    mode: ActivityClassification;
    estimatedRecoveryTimeMinutes: number;
  };
  activity: {
    classification: ActivityClassification;
    intensityLabel: string;
  };
  activeConditions?: PersistentCondition[];
  activeInfluencesSummary?: string[]; // Readable list of active conditions & environmental loads
  physiologicalProfile?: PhysiologicalProfile;
  lastReasoning?: string;
  lastUpdatedTimestamp?: string;
}

export interface StaminaUpdateInput {
  previousState?: StaminaState;
  previousStaminaValue?: { current: number; max: number };
  targetStamina?: number;
  reasoning?: string;
  componentsOverride?: StaminaComponents;
  elapsedTimeMinutes: number;
  activity?: ActivityClassification;
  activitySegments?: ActivityTimeSegment[];
  externalConditions?: PersistentCondition[];
  newExternalEvents?: ExternalEvent[];
  environment?: EnvironmentContext;
  character?: {
    attributes?: Record<string, any>;
    occupation?: string;
    background?: string;
    conditioning?: number;
    badStatuses?: string[]; // Statuses from character state
  };
  recentHistory?: {
    recentExertionMinutes?: number;
    lastHeavyActivityTimestamp?: number;
  };
}
