/**
 * Infinite Terror Studio - OOP Domain Entities & Universal Data Models
 * Follows strict Object-Oriented Programming (OOP) principles: Encapsulation, Invariants, Type Safety.
 */

export type SidePlotRank = 'F' | 'D' | 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS';

export const ALL_SIDE_PLOT_RANKS: readonly SidePlotRank[] = [
  'F', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS'
] as const;

/**
 * Default safe zero-initialized side plot details for all 8 ranks.
 * Prevents undefined access or randomized defaults.
 */
export const INITIAL_SIDE_PLOT_DETAILS: Record<SidePlotRank, number> = {
  F: 0,
  D: 0,
  C: 0,
  B: 0,
  A: 0,
  S: 0,
  SS: 0,
  SSS: 0,
};

export function createSafeSidePlotDetails(
  input?: Partial<Record<SidePlotRank, number>> | Record<string, number> | null
): Record<SidePlotRank, number> {
  const result: Record<SidePlotRank, number> = { ...INITIAL_SIDE_PLOT_DETAILS };
  if (!input || typeof input !== 'object') {
    return result;
  }
  for (const rank of ALL_SIDE_PLOT_RANKS) {
    const val = Number((input as any)[rank]);
    result[rank] = Number.isFinite(val) && val >= 0 ? Math.floor(val) : 0;
  }
  return result;
}

/* =========================================================================
   1. ITEM ENTITY (UNIVERSAL CONSUMPTION & INVENTORY MODEL)
   ========================================================================= */

export type ItemCategory =
  | 'weapon'
  | 'ammo'
  | 'consumable'
  | 'medical'
  | 'survival'
  | 'quest'
  | 'special'
  | 'upgrade';

export interface ItemDurability {
  current: number;
  max: number;
}

export interface ItemData {
  id: string;
  name: string;
  description: string;
  category: ItemCategory | string;
  rarity?: string; // Mundane, D, C, B, A, S
  quantity?: number;
  isConsumable?: boolean;
  currentCapacity?: number; // For liquids, sprays, battery charges
  maxCapacity?: number;
  capacityUnit?: string; // 'viên', 'mũi tên', 'lít', 'ngụm', '%', 'lượt xịt', 'lá bùa', 'liều'
  durability?: ItemDurability | number;
  linkedParentItemId?: string; // e.g. Ammo linked to a specific firearm, arrows linked to bow
  isQuestItem?: boolean;
  tags?: string[];
}

export class Item {
  private _id: string;
  private _name: string;
  private _description: string;
  private _category: string;
  private _rarity: string;
  private _quantity: number;
  private _isConsumable: boolean;
  private _currentCapacity: number;
  private _maxCapacity: number;
  private _capacityUnit: string;
  private _durability: ItemDurability;
  private _linkedParentItemId?: string;
  private _isQuestItem: boolean;
  private _tags: string[];

  constructor(data: Partial<ItemData> & { name: string }) {
    this._id = data.id || `item_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    this._name = data.name.trim();
    this._description = data.description || '';
    this._category = data.category || 'survival';
    this._rarity = data.rarity || 'D';
    this._quantity = Math.max(1, Number(data.quantity) || 1);
    this._isConsumable = data.isConsumable ?? this.inferIsConsumable(this._name, this._category);
    this._capacityUnit = data.capacityUnit || this.inferCapacityUnit(this._name, this._category);
    this._maxCapacity = Math.max(0, Number(data.maxCapacity) || (this._isConsumable ? 100 : 0));
    this._currentCapacity = Math.max(
      0,
      Math.min(this._maxCapacity, Number(data.currentCapacity ?? this._maxCapacity))
    );

    if (typeof data.durability === 'object' && data.durability !== null) {
      this._durability = {
        current: Math.max(0, Number(data.durability.current) || 100),
        max: Math.max(1, Number(data.durability.max) || 100),
      };
    } else if (typeof data.durability === 'number') {
      this._durability = {
        current: Math.max(0, data.durability),
        max: 100,
      };
    } else {
      this._durability = { current: 100, max: 100 };
    }

    this._linkedParentItemId = data.linkedParentItemId;
    this._isQuestItem = Boolean(data.isQuestItem);
    this._tags = Array.isArray(data.tags) ? [...data.tags] : [];
  }

  get id(): string { return this._id; }
  get name(): string { return this._name; }
  get description(): string { return this._description; }
  get category(): string { return this._category; }
  get rarity(): string { return this._rarity; }
  get quantity(): number { return this._quantity; }
  get isConsumable(): boolean { return this._isConsumable; }
  get currentCapacity(): number { return this._currentCapacity; }
  get maxCapacity(): number { return this._maxCapacity; }
  get capacityUnit(): string { return this._capacityUnit; }
  get durability(): ItemDurability { return { ...this._durability }; }
  get linkedParentItemId(): string | undefined { return this._linkedParentItemId; }
  get isQuestItem(): boolean { return this._isQuestItem; }
  get tags(): string[] { return [...this._tags]; }

  /**
   * Consumes a specific amount of the item (e.g. bullets, sips of water, sprays, talismans).
   * Returns true if consumption was successful, false if depleted.
   */
  public consume(amount: number = 1): boolean {
    if (this._maxCapacity > 0) {
      if (this._currentCapacity >= amount) {
        this._currentCapacity -= amount;
        return true;
      }
      if (this._quantity > 1) {
        this._quantity -= 1;
        this._currentCapacity = this._maxCapacity - (amount - this._currentCapacity);
        return true;
      }
      this._currentCapacity = 0;
      return false;
    }

    if (this._quantity >= amount) {
      this._quantity -= amount;
      return true;
    }
    return false;
  }

  public addQuantity(amount: number): void {
    if (amount > 0) {
      this._quantity += Math.floor(amount);
    }
  }

  public toJSON(): ItemData {
    return {
      id: this._id,
      name: this._name,
      description: this._description,
      category: this._category,
      rarity: this._rarity,
      quantity: this._quantity,
      isConsumable: this._isConsumable,
      currentCapacity: this._currentCapacity,
      maxCapacity: this._maxCapacity,
      capacityUnit: this._capacityUnit,
      durability: { ...this._durability },
      linkedParentItemId: this._linkedParentItemId,
      isQuestItem: this._isQuestItem,
      tags: [...this._tags],
    };
  }

  private inferIsConsumable(name: string, category: string): boolean {
    const n = name.toLowerCase();
    const c = category.toLowerCase();
    if (c === 'ammo' || c === 'medical' || c === 'consumable') return true;
    return (
      n.includes('đạn') ||
      n.includes('tên') ||
      n.includes('bình nước') ||
      n.includes('nước khoáng') ||
      n.includes('bình xịt') ||
      n.includes('hơi cay') ||
      n.includes('bùa') ||
      n.includes('phù chú') ||
      n.includes('thuốc') ||
      n.includes('băng gạc') ||
      n.includes('huyết thanh') ||
      n.includes('lương khô') ||
      n.includes('pin')
    );
  }

  private inferCapacityUnit(name: string, category: string): string {
    const n = name.toLowerCase();
    if (n.includes('nước')) return 'lít';
    if (n.includes('xịt')) return 'lượt xịt';
    if (n.includes('đạn')) return 'viên';
    if (n.includes('tên')) return 'mũi tên';
    if (n.includes('bùa') || n.includes('phù')) return 'lá bùa';
    if (n.includes('thuốc') || n.includes('huyết thanh')) return 'liều';
    if (n.includes('băng gạc')) return 'cuộn';
    return 'cái';
  }
}

/* =========================================================================
   2. GOD SYSTEM ANNOUNCEMENT (UNIFIED JSON MODEL & ASSET DEDUPLICATION)
   ========================================================================= */

export type GodAnnouncementType =
  | 'reward'
  | 'purchase'
  | 'mission'
  | 'warning'
  | 'info'
  | 'penalty';

export interface GodAnnouncementData {
  id: string;
  message: string;
  type: GodAnnouncementType;
  rewardPoints?: number;
  sidePlotDetails: Record<SidePlotRank, number>;
  timestamp?: number;
}

export class GodAnnouncement {
  private _id: string;
  private _message: string;
  private _type: GodAnnouncementType;
  private _rewardPoints: number;
  private _sidePlotDetails: Record<SidePlotRank, number>;
  private _timestamp: number;

  constructor(data: Partial<GodAnnouncementData> & { message: string }) {
    this._id = data.id || `ann_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    this._message = data.message.trim();
    this._type = data.type || this.inferType(this._message);
    this._rewardPoints = Math.max(0, Number(data.rewardPoints) || 0);
    this._sidePlotDetails = createSafeSidePlotDetails(data.sidePlotDetails);
    this._timestamp = Number(data.timestamp) || Date.now();
  }

  get id(): string { return this._id; }
  get message(): string { return this._message; }
  get type(): GodAnnouncementType { return this._type; }
  get rewardPoints(): number { return this._rewardPoints; }
  get sidePlotDetails(): Record<SidePlotRank, number> { return { ...this._sidePlotDetails }; }
  get timestamp(): number { return this._timestamp; }

  public toJSON(): GodAnnouncementData {
    return {
      id: this._id,
      message: this._message,
      type: this._type,
      rewardPoints: this._rewardPoints,
      sidePlotDetails: { ...this._sidePlotDetails },
      timestamp: this._timestamp,
    };
  }

  private inferType(msg: string): GodAnnouncementType {
    const m = msg.toLowerCase();
    if (m.includes('mua') || m.includes('đổi') || m.includes('khấu trừ') || m.includes('tiêu hao')) {
      return 'purchase';
    }
    if (m.includes('thưởng') || m.includes('hoàn thành') || m.includes('tiêu diệt') || m.includes('nhận')) {
      return 'reward';
    }
    if (m.includes('cảnh báo') || m.includes('nguy hiểm') || m.includes('xóa sổ')) {
      return 'warning';
    }
    if (m.includes('nhiệm vụ') || m.includes('mục tiêu')) {
      return 'mission';
    }
    if (m.includes('phạt') || m.includes('trừ điểm')) {
      return 'penalty';
    }
    return 'info';
  }
}

/* =========================================================================
   3. PLAYER ASSETS (DETERMINISTIC IDEMPOTENT ASSET STATE)
   ========================================================================= */

export class PlayerAssets {
  private _rewardPoints: number;
  private _sidePlotDetails: Record<SidePlotRank, number>;
  private _appliedAnnouncementIds: Set<string>;

  constructor(initialData?: {
    rewardPoints?: number;
    sidePlotDetails?: Partial<Record<SidePlotRank, number>>;
    appliedAnnouncementIds?: string[] | Set<string>;
  }) {
    this._rewardPoints = Math.max(0, Number(initialData?.rewardPoints) || 0);
    this._sidePlotDetails = createSafeSidePlotDetails(initialData?.sidePlotDetails);
    this._appliedAnnouncementIds = new Set(initialData?.appliedAnnouncementIds || []);
  }

  get rewardPoints(): number { return this._rewardPoints; }
  get sidePlotDetails(): Record<SidePlotRank, number> { return { ...this._sidePlotDetails }; }
  get appliedAnnouncementIds(): string[] { return Array.from(this._appliedAnnouncementIds); }

  public hasAppliedAnnouncement(id: string): boolean {
    return this._appliedAnnouncementIds.has(id);
  }

  /**
   * Applies a God System Announcement ONLY ONCE based on announcement ID.
   * Modifies assets only if announcement type is 'reward' (increase) or 'purchase' (decrease).
   * Returns true if applied, false if already processed or not financial.
   */
  public applyAnnouncement(ann: GodAnnouncement | GodAnnouncementData): boolean {
    if (this._appliedAnnouncementIds.has(ann.id)) {
      return false; // Prevent duplicate asset adjustments
    }

    let modified = false;

    if (ann.type === 'reward') {
      if (ann.rewardPoints && ann.rewardPoints > 0) {
        this._rewardPoints += ann.rewardPoints;
        modified = true;
      }
      for (const rank of ALL_SIDE_PLOT_RANKS) {
        const delta = ann.sidePlotDetails[rank] || 0;
        if (delta > 0) {
          this._sidePlotDetails[rank] += delta;
          modified = true;
        }
      }
    } else if (ann.type === 'purchase') {
      if (ann.rewardPoints && ann.rewardPoints > 0) {
        this._rewardPoints = Math.max(0, this._rewardPoints - ann.rewardPoints);
        modified = true;
      }
      for (const rank of ALL_SIDE_PLOT_RANKS) {
        const delta = ann.sidePlotDetails[rank] || 0;
        if (delta > 0) {
          this._sidePlotDetails[rank] = Math.max(0, this._sidePlotDetails[rank] - delta);
          modified = true;
        }
      }
    }

    this._appliedAnnouncementIds.add(ann.id);
    return modified;
  }

  public toJSON() {
    return {
      rewardPoints: this._rewardPoints,
      sidePlotDetails: { ...this._sidePlotDetails },
      appliedAnnouncementIds: Array.from(this._appliedAnnouncementIds),
    };
  }
}

/* =========================================================================
   4. CANONICAL ATTRIBUTES & NPC POWER SYSTEM
   ========================================================================= */

export interface CanonicalAttributes {
  intelligence: { current: number; max?: number };  // Trí lực
  mentalForce: { current: number; max?: number };   // Tinh thần lực
  neuralReflex: { current: number; max?: number };  // Phản xạ thần kinh
  muscleStrength: { current: number; max?: number };// Sức mạnh cơ bắp
  cellVitality: { current: number; max?: number };  // Tế bào hoạt lực
  immunity: { current: number; max?: number };      // Miễn dịch lực
}

export const DEFAULT_CANONICAL_ATTRIBUTES: CanonicalAttributes = {
  intelligence: { current: 20, max: 20 },
  mentalForce: { current: 20, max: 20 },
  neuralReflex: { current: 20, max: 20 },
  muscleStrength: { current: 20, max: 20 },
  cellVitality: { current: 20, max: 20 },
  immunity: { current: 20, max: 20 },
};

export interface NpcPowerSystem {
  nativeSystemName: string;         // e.g. "Tu Tiên Tiên Hiệp", "Dị Năng Biến Dị", "Cyborg Khoa Kỹ"
  nativeRealmOrTier: string;        // e.g. "Hóa Thần Kỳ (Sơ Kỳ)", "Level 5 Esper", "Tầng 4 Nano-Augmented"
  geneLockEquivalentTier: number;   // 0 - 5 (Quy đổi tương đương Cơ Nhân Tỏa)
  geneLockEquivalentLabel: string;  // e.g. "Tương đương Cơ Nhân Tỏa Tầng 3"
  powerScaleSummary: string;
  attributes: CanonicalAttributes;  // 6 canonical stats
}

/* =========================================================================
   4.1. ADRENALINE SURGE & GENE UNLOCK PROGRESSION
   ========================================================================= */

export type AdrenalineIncidentSeverity = 'minor' | 'major' | 'critical' | 'deathly-survival';

export interface AdrenalineIncidentLog {
  turnSeq: number;
  severity: AdrenalineIncidentSeverity;
  baseGain: number;       // e.g. 3%, 8%, 15%, 22%
  staminaBonus: number;   // e.g. +5% if <=25%, +1% if 25-75%, 0% if >75%
  totalGain: number;      // 0 if stamina > 75%, or base + bonus
  context: string;        // Brief circumstance of mortal danger
  timestamp?: string;
}

export interface AdrenalineGeneState {
  isSurgeActive: boolean;                // Đang trong trạng thái bùng nổ adrenaline lượt này
  activeSurgeRoundsRemaining?: number;
  activeSurgeEffect?: {
    temporaryStrengthBoost?: number;
    temporaryReflexBoost?: number;
    description?: string;
  };
  geneUnlockTier: number;                 // Tầng Cơ Nhân Tỏa vĩnh viễn (0 - 5)
  geneUnlockProgressPercentage: number;  // 0% - 100% tiến trình đột phá tầng kế tiếp
  totalIncidentsCount: number;           // Tổng số lần bùng nổ sinh tử đã ghi nhận
  lastIncidentSeverity?: AdrenalineIncidentSeverity;
  lastIncidentGain?: number;
  lastIncidentNote?: string;
  dangerStreak: number;                  // Số lượt liên tục trong tình trạng nguy hiểm
  incidentHistory: AdrenalineIncidentLog[];
}

export const INITIAL_ADRENALINE_GENE_STATE: AdrenalineGeneState = {
  isSurgeActive: false,
  activeSurgeRoundsRemaining: 0,
  geneUnlockTier: 0,
  geneUnlockProgressPercentage: 0,
  totalIncidentsCount: 0,
  dangerStreak: 0,
  incidentHistory: [],
};

export function createSafeAdrenalineGeneState(input?: Partial<AdrenalineGeneState> | null): AdrenalineGeneState {
  if (!input || typeof input !== 'object') {
    return { ...INITIAL_ADRENALINE_GENE_STATE, incidentHistory: [] };
  }
  return {
    isSurgeActive: Boolean(input.isSurgeActive),
    activeSurgeRoundsRemaining: Math.max(0, Number(input.activeSurgeRoundsRemaining) || 0),
    activeSurgeEffect: input.activeSurgeEffect ? { ...input.activeSurgeEffect } : undefined,
    geneUnlockTier: Math.max(0, Math.min(5, Number(input.geneUnlockTier) || 0)),
    geneUnlockProgressPercentage: Math.max(0, Math.min(100, Number(input.geneUnlockProgressPercentage) || 0)),
    totalIncidentsCount: Math.max(0, Number(input.totalIncidentsCount) || 0),
    lastIncidentSeverity: input.lastIncidentSeverity,
    lastIncidentGain: typeof input.lastIncidentGain === 'number' ? input.lastIncidentGain : undefined,
    lastIncidentNote: input.lastIncidentNote,
    dangerStreak: Math.max(0, Number(input.dangerStreak) || 0),
    incidentHistory: Array.isArray(input.incidentHistory) ? [...input.incidentHistory] : [],
  };
}

/* =========================================================================
   5. MISSION & PROGRESSION TIMELINE ENTITY
   ========================================================================= */

export interface MissionMilestone {
  turnSeq: number;
  title: string;
  impact: string;
  progressPercentage?: number;
  type: 'start' | 'progress' | 'complete' | 'fail';
  timestamp?: string;
}

export class Mission {
  private _id: string;
  private _title: string;
  private _goal: string;
  private _description: string;
  private _isMain: boolean;
  private _status: 'active' | 'completed' | 'failed' | 'hidden';
  private _rewardPoints: number;
  private _sidePlotDetails: Record<SidePlotRank, number>;
  private _deadline?: string;
  private _progressPercentage: number;
  private _history: MissionMilestone[];

  constructor(data: {
    id?: string;
    title: string;
    goal: string;
    description?: string;
    isMain?: boolean;
    status?: string;
    rewardPoints?: number;
    sidePlotDetails?: Record<string, number>;
    deadline?: string;
    progressPercentage?: number;
    history?: MissionMilestone[];
  }) {
    this._id = data.id || `mission_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    this._title = data.title.trim();
    this._goal = data.goal || data.title;
    this._description = data.description || '';
    this._isMain = Boolean(data.isMain);
    this._status = (data.status as any) || 'active';
    this._rewardPoints = Math.max(0, Number(data.rewardPoints) || 0);
    this._sidePlotDetails = createSafeSidePlotDetails(data.sidePlotDetails);
    this._deadline = data.deadline;
    this._progressPercentage = Math.max(0, Math.min(100, Number(data.progressPercentage) || 0));
    this._history = Array.isArray(data.history) ? [...data.history] : [];
  }

  get id(): string { return this._id; }
  get title(): string { return this._title; }
  get goal(): string { return this._goal; }
  get description(): string { return this._description; }
  get isMain(): boolean { return this._isMain; }
  get status(): 'active' | 'completed' | 'failed' | 'hidden' { return this._status; }
  get rewardPoints(): number { return this._rewardPoints; }
  get sidePlotDetails(): Record<SidePlotRank, number> { return { ...this._sidePlotDetails }; }
  get deadline(): string | undefined { return this._deadline; }
  get progressPercentage(): number { return this._progressPercentage; }
  get history(): MissionMilestone[] { return [...this._history]; }

  public addMilestone(milestone: MissionMilestone): void {
    this._history.push(milestone);
    if (milestone.progressPercentage !== undefined) {
      this._progressPercentage = Math.max(0, Math.min(100, milestone.progressPercentage));
      if (this._progressPercentage >= 100) {
        this._status = 'completed';
      }
    }
  }

  public toJSON() {
    return {
      id: this._id,
      title: this._title,
      goal: this._goal,
      description: this._description,
      isMain: this._isMain,
      status: this._status,
      rewardPoints: this._rewardPoints,
      sidePlotDetails: { ...this._sidePlotDetails },
      deadline: this._deadline,
      progressPercentage: this._progressPercentage,
      history: [...this._history],
    };
  }
}
