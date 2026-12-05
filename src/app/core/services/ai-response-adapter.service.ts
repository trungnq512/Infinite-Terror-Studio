import { Injectable } from '@angular/core';
import {
  NarrativeTurnEnvelope,
  EnvelopeValidationResult,
  MalformedPacketError,
  RecognizedEntityModel,
  TacticalSectorModel,
  TacticalEntityModel,
  SkillItemModel,
  MissionItemModel,
  SidePlotRank,
  DEFAULT_SIDE_PLOT_DELTAS,
  ItemDurability,
  CURRENT_ENVELOPE_VERSION,
  GodSystemShopItemModel,
} from '../models/narrative-turn-envelope.model.js';
import { CampaignSnapshot } from '../../../types.js';
import { NarrativeTurnAdapterService } from './narrative-turn-adapter.service.js';
import { MissionUtil } from '../models/mission.js';
import { SidePlotConsolidatorUtil } from '../utils/side-plot-consolidator.util.js';

@Injectable({
  providedIn: 'root',
})
export class AIResponseAdapter {
  /**
   * Adapts a raw AI response payload (string, object, or unknown) into a validated
   * NarrativeTurnEnvelope structure, reporting errors, warnings, and repair diagnostics.
   */
  public adapt(rawPayload: unknown): EnvelopeValidationResult {
    return AIResponseAdapter.adapt(rawPayload);
  }

  /**
   * Static implementation of adapt to allow direct functional invocation.
   */
  public static adapt(rawPayload: unknown): EnvelopeValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];
    let repaired = false;

    // 1. Parse JSON safely from string or extract object
    let parsedObject: any = null;

    if (rawPayload === null || rawPayload === undefined) {
      errors.push('Raw payload is null or undefined.');
      return {
        isValid: false,
        envelope: this.createFallbackEnvelope('Payload rỗng hoặc không có dữ liệu.'),
        errors,
        warnings,
        repaired: false,
      };
    }

    if (typeof rawPayload === 'string') {
      const parseResult = this.tryParseJsonString(rawPayload);
      parsedObject = parseResult.data;
      if (parseResult.repaired) {
        repaired = true;
        warnings.push(...parseResult.warnings);
      }
      if (parseResult.error) {
        errors.push(`JSON parse error: ${parseResult.error}`);
      }
    } else if (typeof rawPayload === 'object') {
      parsedObject = rawPayload;
    } else {
      errors.push(`Unsupported payload type: ${typeof rawPayload}`);
    }

    if (!parsedObject || typeof parsedObject !== 'object' || Array.isArray(parsedObject)) {
      errors.push('Payload cannot be interpreted as a JSON object.');
      return {
        isValid: false,
        envelope: this.createFallbackEnvelope(
          typeof rawPayload === 'string' ? rawPayload.slice(0, 500) : 'Lỗi định dạng gói tin AI.'
        ),
        errors,
        warnings,
        repaired,
      };
    }

    // 2. Normalize and validate sections
    const version = String(parsedObject.version || CURRENT_ENVELOPE_VERSION);
    const packetType = String(parsedObject.packetType || 'turn_response');

    const narrative = this.validateAndFillNarrative(parsedObject.narrative || parsedObject, errors, warnings);
    const stateDeltas = this.validateAndFillStateDeltas(
      parsedObject.stateDeltas || parsedObject.state_deltas || parsedObject.sidebarDelta || parsedObject,
      errors,
      warnings
    );
    const codexEntities = this.validateAndFillCodexEntities(
      parsedObject.codexEntities || parsedObject.codex_entities || parsedObject.codexDelta || parsedObject,
      errors,
      warnings
    );
    const shopItemQueries = this.validateAndFillShopItemQueries(parsedObject, warnings);
    if (shopItemQueries.length > 0) {
      for (const item of shopItemQueries) {
        narrative.godSystemAnnouncements.push(`> [${item.name}]`);
        const priceStr = item.priceSidePlotRank ? `${item.pricePoints} PT + 1 Chi tiết phụ tuyến cấp ${item.priceSidePlotRank}` : `${item.pricePoints} PT`;
        const upgradeEntity: RecognizedEntityModel & { kind?: string; category?: string } = {
          id: `upgrade-${item.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
          name: item.name,
          type: 'upgrade',
          kind: 'upgrade',
          category: item.category || 'Upgrade',
          description: `【${item.title}】\nName: ${item.name}\nSource: ${item.source}\nCategory: ${item.category}\nRank: ${item.rank}\nRank floor: ${item.rankFloor}\nPrice: ${priceStr}\nRating: ${item.rating} / 100\nRating Note: ${item.ratingNote}\nDescription: ${item.description}\nProgression: ${item.progression}\n====`,
        };
        if (!codexEntities.recognizedEntities.some(e => e.name.toLowerCase() === item.name.toLowerCase())) {
          codexEntities.recognizedEntities.push(upgradeEntity as RecognizedEntityModel);
        }
      }
    }
    const tacticalMap = this.validateAndFillTacticalMap(
      parsedObject.tacticalMap || parsedObject.tactical_map,
      errors,
      warnings
    );
    const skills = this.validateAndFillSkills(parsedObject.skills, warnings);
    const missions = this.validateAndFillMissions(
      parsedObject.missions || parsedObject.missionDelta,
      warnings
    );
    const status = this.validateAndFillStatus(parsedObject.status, warnings);

    const envelope: NarrativeTurnEnvelope = {
      version,
      packetType,
      narrative,
      stateDeltas,
      codexEntities,
      tacticalMap,
      skills,
      missions,
      status,
    };

    const isValid = errors.length === 0;

    return {
      isValid,
      envelope,
      errors,
      warnings,
      repaired: repaired || warnings.length > 0,
    };
  }

  /**
   * High-level helper: validates raw payload and returns NarrativeTurnEnvelope.
   * If throwOnMalformed is true and payload cannot produce a valid narrative, throws MalformedPacketError.
   */
  public parseAndValidate(rawPayload: unknown, throwOnMalformed: boolean = true): NarrativeTurnEnvelope {
    return AIResponseAdapter.parseAndValidate(rawPayload, throwOnMalformed);
  }

  public static parseAndValidate(rawPayload: unknown, throwOnMalformed: boolean = true): NarrativeTurnEnvelope {
    const result = this.adapt(rawPayload);
    if (throwOnMalformed && !result.isValid) {
      throw new MalformedPacketError(
        `AI Response failed validation: ${result.errors.join('; ')}`,
        rawPayload,
        result.errors,
        result.envelope
      );
    }
    return result.envelope;
  }

  /**
   * Alias method for fromAIResponse.
   */
  public fromAIResponse(rawPayload: unknown): EnvelopeValidationResult {
    return AIResponseAdapter.adapt(rawPayload);
  }

  public static fromAIResponse(rawPayload: unknown): EnvelopeValidationResult {
    return this.adapt(rawPayload);
  }

  /**
   * Builds an identical NarrativeTurnEnvelope representing the AI Turn Request
   * from the current campaign state and player action.
   */
  public toAIRequest(campaign: CampaignSnapshot, playerAction: string): NarrativeTurnEnvelope {
    return AIResponseAdapter.toAIRequest(campaign, playerAction);
  }

  public static toAIRequest(campaign: CampaignSnapshot, playerAction: string): NarrativeTurnEnvelope {
    const prevSidebar = (campaign.sidebar || {}) as any;
    const sceneContext = prevSidebar.sceneContext || {};
    const recentNarratives = campaign.narratives || [];
    const lastNarrative = recentNarratives.length > 0 ? recentNarratives[recentNarratives.length - 1] : null;

    // Map existing codex entries to recognized entities
    const recognizedEntities: RecognizedEntityModel[] = (campaign.codexEntries || []).map((entry: any) => ({
      id: entry.id,
      name: entry.name,
      type: entry.kind || 'concept',
      description: entry.description || '',
      relationships: entry.relationships ? entry.relationships : undefined,
    }));

    // Map skills from campaign.skills or codexEntries
    const skillsList = (campaign as any).skills || (campaign.codexEntries || []).filter((e: any) => e.kind === 'skill');
    const skills: SkillItemModel[] = skillsList.map((s: any, idx: number) => ({
      id: s.id || `skill-${idx + 1}`,
      name: s.name,
      level: s.level || 1,
      proficiency: s.proficiency || 0,
      unlocked: s.unlocked !== undefined ? Boolean(s.unlocked) : true,
      description: s.description || '',
    }));

    // Map missions
    const missions: MissionItemModel[] = (campaign.missions || []).map((m) => {
      const spDetails: Record<SidePlotRank, number> = {
        F: m.sidePlotDetails?.F || 0,
        D: m.sidePlotDetails?.D || 0,
        C: m.sidePlotDetails?.C || 0,
        B: m.sidePlotDetails?.B || 0,
        A: m.sidePlotDetails?.A || 0,
        S: m.sidePlotDetails?.S || 0,
        SS: m.sidePlotDetails?.SS || 0,
        SSS: m.sidePlotDetails?.SSS || 0,
      };

      return {
        id: m.id,
        title: m.title,
        description: m.description || m.goal || '',
        goal: m.goal || m.description || '',
        isMain: m.isMainMission !== undefined ? m.isMainMission : (m as any).isMain,
        type: m.isMainMission || (m as any).isMain ? 'main' : 'side',
        status: m.status || 'active',
        reward: m.reward,
        rewardPoints: (m as any).rewardPoints || 0,
        sidePlotDetails: spDetails,
        failurePenalty: m.failurePenalty,
        deadline: m.deadline || undefined,
        progressPercentage: m.progressPercentage,
      };
    });

    const mapData = campaign.tacticalMap as any;
    const tacticalMap = mapData
      ? {
          gridWidth: mapData.gridWidth || 880,
          gridHeight: mapData.gridHeight || 540,
          playerPosition: mapData.playerPosition || mapData.playerCoordinates || { x: 440, y: 270 },
          sectors: mapData.sectors || [],
          entities: mapData.entities || [],
        }
      : undefined;

    const announcements: string[] = [];
    if (lastNarrative?.godSystemAnnouncement) {
      announcements.push(String(lastNarrative.godSystemAnnouncement));
    } else if (lastNarrative?.lordGodAnnouncement) {
      announcements.push(String(lastNarrative.lordGodAnnouncement));
    }

    return {
      version: CURRENT_ENVELOPE_VERSION,
      packetType: 'turn_request',
      narrative: {
        sceneDescription: lastNarrative ? lastNarrative.narrative : 'Khởi đầu chiến dịch.',
        dialogue: undefined,
        playerAction: playerAction.trim(),
        godSystemAnnouncements: announcements,
        choices: [],
        timestamp: sceneContext.timeLabel || 'Ngày 1 - 00:05',
        location: sceneContext.locationLabel || campaign.name || 'Bối cảnh',
        stopPoint: undefined,
      },
      stateDeltas: {
        staminaDelta: 0,
        fatigueAccumulation: 0,
        rewardPointsDelta: 0,
        sidePlotDeltas: { ...DEFAULT_SIDE_PLOT_DELTAS },
        statusConditionsAdded: [],
        statusConditionsRemoved: [],
        itemsAdded: [],
        itemsRemoved: [],
      },
      codexEntities: {
        recognizedEntities,
      },
      tacticalMap,
      skills,
      missions,
      status: {
        turnCount: campaign.eventSeq || 1,
        currentDangerLevel: (campaign as any).threatEvaluation?.threatLevel || 'Chuẩn',
        phase: campaign.status || 'active',
      },
    };
  }

  /**
   * Applies a validated NarrativeTurnEnvelope to a CampaignSnapshot.
   */
  public applyEnvelopeToCampaign(
    campaign: CampaignSnapshot,
    envelope: NarrativeTurnEnvelope,
    playerActionText: string = ''
  ): CampaignSnapshot {
    return AIResponseAdapter.applyEnvelopeToCampaign(campaign, envelope, playerActionText);
  }

  public static applyEnvelopeToCampaign(
    campaign: CampaignSnapshot,
    envelope: NarrativeTurnEnvelope,
    playerActionText: string = ''
  ): CampaignSnapshot {
    return NarrativeTurnAdapterService.adaptAndFill(campaign, envelope, playerActionText);
  }

  // ==================== INTERNAL VALIDATION & EXTRACTION HELPERS ====================

  /**
   * Attempts to parse raw JSON string with automated markdown stripping and common repair strategies.
   */
  private static tryParseJsonString(rawStr: string): { data: any; repaired: boolean; warnings: string[]; error?: string } {
    const warnings: string[] = [];
    let repaired = false;

    let clean = rawStr.trim();

    // 1. Strip markdown fences if present
    if (clean.startsWith('```') || clean.includes('```')) {
      const match = clean.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
      if (match && match[1]) {
        clean = match[1].trim();
        repaired = true;
        warnings.push('Stripped markdown code fences from JSON payload.');
      } else {
        clean = clean.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
        repaired = true;
      }
    }

    // 2. Try direct parse
    try {
      const parsed = JSON.parse(clean);
      return { data: parsed, repaired, warnings };
    } catch (initialErr: any) {
      // 3. Attempt repairs: remove trailing commas, strip invisible control characters
      try {
        let fixed = clean.replace(/,\s*([}\]])/g, '$1');
        fixed = fixed.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');
        fixed = fixed.replace(/,\s*$/g, '');

        // If brackets or braces are unbalanced due to truncation, close them
        const openBraces = (fixed.match(/\{/g) || []).length;
        const closeBraces = (fixed.match(/\}/g) || []).length;
        if (openBraces > closeBraces) {
          fixed += '}'.repeat(openBraces - closeBraces);
          repaired = true;
          warnings.push('Repaired truncated JSON by balancing closing braces.');
        }

        const openBrackets = (fixed.match(/\[/g) || []).length;
        const closeBrackets = (fixed.match(/\]/g) || []).length;
        if (openBrackets > closeBrackets) {
          fixed += ']'.repeat(openBrackets - closeBrackets);
          repaired = true;
          warnings.push('Repaired truncated JSON by balancing closing brackets.');
        }

        const parsed = JSON.parse(fixed);
        return { data: parsed, repaired: true, warnings };
      } catch (secondErr: any) {
        return {
          data: null,
          repaired,
          warnings,
          error: initialErr?.message || 'Không thể phân tích cú pháp JSON.',
        };
      }
    }
  }

  /**
   * Validates and fills the narrative section.
   */
  private static validateAndFillNarrative(
    raw: any,
    errors: string[],
    warnings: string[]
  ): NarrativeTurnEnvelope['narrative'] {
    if (!raw || typeof raw !== 'object') {
      errors.push('Section "narrative" is missing or not an object.');
      return {
        sceneDescription: typeof raw === 'string' ? raw : 'Nội dung cốt truyện.',
        godSystemAnnouncements: [],
        choices: [],
        timestamp: 'Ngày 1 - 00:05',
        location: 'Bối cảnh',
      };
    }

    const sceneDescription = String(
      raw.sceneDescription || raw.prose || raw.narrative || raw.story || raw.text || ''
    ).trim();

    if (!sceneDescription) {
      errors.push('Missing "sceneDescription" in narrative section.');
    }

    const dialogue = raw.dialogue ? String(raw.dialogue) : undefined;
    const playerAction = raw.playerAction ? String(raw.playerAction) : undefined;
    const stopPoint = raw.stopPoint ? String(raw.stopPoint) : undefined;

    let godSystemAnnouncements: string[] = [];
    if (Array.isArray(raw.godSystemAnnouncements)) {
      godSystemAnnouncements = raw.godSystemAnnouncements.map((a: any) => String(a || '').trim()).filter(Boolean);
    } else if (raw.godSystemAnnouncement || raw.lordGodAnnouncement) {
      const ann = String(raw.godSystemAnnouncement || raw.lordGodAnnouncement || '').trim();
      if (ann) godSystemAnnouncements = [ann];
    }

    const choices: string[] = Array.isArray(raw.choices)
      ? raw.choices.map((c: any) => String(c || '').trim()).filter(Boolean)
      : [];

    const timestamp = String(raw.timestamp || raw.timeLabel || 'Ngày 1 - 00:05').trim();
    const location = String(raw.location || raw.locationLabel || 'Bối cảnh').trim();

    return {
      sceneDescription: sceneDescription || '(Không có nội dung tự sự)',
      dialogue,
      playerAction,
      godSystemAnnouncements,
      choices,
      timestamp,
      location,
      stopPoint,
    };
  }

  /**
   * Validates and fills state deltas.
   */
  private static validateAndFillStateDeltas(
    raw: any,
    _errors: string[],
    warnings: string[]
  ): NarrativeTurnEnvelope['stateDeltas'] {
    if (!raw || typeof raw !== 'object') {
      warnings.push('Section "stateDeltas" is missing; initialized with zeros.');
      raw = {};
    }

    const staminaDelta = this.toNumber(raw.staminaDelta ?? raw.staminaChange, 0);
    const fatigueAccumulation = this.toNumber(raw.fatigueAccumulation ?? raw.fatigueDelta ?? raw.fatigueChange, 0);
    const rewardPointsDelta = this.toNumber(raw.rewardPointsDelta ?? raw.rewardPointsChange, 0);

    const sidePlotDeltas: Record<SidePlotRank, number> = { ...DEFAULT_SIDE_PLOT_DELTAS };
    const rawSidePlots = raw.sidePlotDeltas || raw.sidePlotChange || {};
    if (rawSidePlots && typeof rawSidePlots === 'object') {
      const validRanks: SidePlotRank[] = ['F', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];
      for (const rank of validRanks) {
        if (rawSidePlots[rank] !== undefined) {
          sidePlotDeltas[rank] = this.toNumber(rawSidePlots[rank], 0);
        }
      }
    }

    const statusConditionsAdded: NarrativeTurnEnvelope['stateDeltas']['statusConditionsAdded'] = [];
    const rawStatusesAdded = raw.statusConditionsAdded || raw.newStatuses;
    if (Array.isArray(rawStatusesAdded)) {
      for (const st of rawStatusesAdded) {
        if (typeof st === 'string') {
          statusConditionsAdded.push({ name: st, description: `Trạng thái: ${st}` });
        } else if (st && typeof st === 'object') {
          statusConditionsAdded.push({
            id: st.id ? String(st.id) : undefined,
            name: String(st.name || st.label || 'Trạng thái'),
            label: st.label ? String(st.label) : undefined,
            description: st.description ? String(st.description) : undefined,
            severity: st.severity ? String(st.severity) : undefined,
          });
        }
      }
    }

    const statusConditionsRemoved: string[] = Array.isArray(
      raw.statusConditionsRemoved || raw.removedStatusNames || raw.removedStatuses
    )
      ? (raw.statusConditionsRemoved || raw.removedStatusNames || raw.removedStatuses).map(String)
      : [];

    const itemsAdded: NarrativeTurnEnvelope['stateDeltas']['itemsAdded'] = [];
    const rawItemsAdded = raw.itemsAdded || raw.newItems;
    if (Array.isArray(rawItemsAdded)) {
      for (const it of rawItemsAdded) {
        if (typeof it === 'string') {
          itemsAdded.push({ name: it, quantity: 1, durability: { current: 100, max: 100 } });
        } else if (it && typeof it === 'object') {
          let durability: ItemDurability | number | undefined;
          if (typeof it.durability === 'number') {
            durability = it.durability;
          } else if (it.durability && typeof it.durability === 'object') {
            durability = {
              current: this.toNumber(it.durability.current, 100),
              max: this.toNumber(it.durability.max, 100),
            };
          } else if (it.condition && typeof it.condition === 'number') {
            durability = it.condition;
          }

          itemsAdded.push({
            id: it.id ? String(it.id) : undefined,
            name: String(it.name || 'Vật phẩm'),
            description: it.description ? String(it.description) : undefined,
            kind: it.kind ? String(it.kind) : 'item',
            quantity: typeof it.quantity === 'number' ? it.quantity : 1,
            durability,
          });
        }
      }
    }

    const itemsRemoved: string[] = Array.isArray(raw.itemsRemoved || raw.removedItems)
      ? (raw.itemsRemoved || raw.removedItems).map(String)
      : [];

    return {
      staminaDelta,
      fatigueAccumulation,
      fatigueDelta: fatigueAccumulation,
      rewardPointsDelta,
      sidePlotDeltas,
      statusConditionsAdded,
      statusConditionsRemoved,
      itemsAdded,
      itemsRemoved,
    };
  }

  /**
   * Validates and fills recognized codex entities.
   */
  private static validateAndFillCodexEntities(
    raw: any,
    _errors: string[],
    warnings: string[]
  ): NarrativeTurnEnvelope['codexEntities'] {
    if (!raw || typeof raw !== 'object') {
      warnings.push('Section "codexEntities" is missing; initialized as empty array.');
      return { recognizedEntities: [] };
    }

    const rawList = Array.isArray(raw.recognizedEntities)
      ? raw.recognizedEntities
      : Array.isArray(raw.entities)
      ? raw.entities
      : Array.isArray(raw.add)
      ? raw.add
      : [];

    const recognizedEntities: RecognizedEntityModel[] = rawList.map((item: any, idx: number) => {
      if (typeof item === 'string') {
        return {
          id: `entity-${idx + 1}`,
          name: item,
          type: 'concept',
          description: item,
        };
      }
      return {
        id: String(item.id || `entity-${idx + 1}`),
        name: String(item.name || item.title || 'Thực thể'),
        type: String(item.type || item.kind || 'concept'),
        description: String(item.description || ''),
        relationships: Array.isArray(item.relationships)
          ? item.relationships.map((r: any) => ({
              targetId: String(r.targetId || ''),
              relationType: String(r.relationType || ''),
              description: String(r.description || ''),
            }))
          : undefined,
      };
    });

    return { recognizedEntities };
  }

  /**
   * Validates and fills shop item queries.
   */
  private static validateAndFillShopItemQueries(raw: any, _warnings: string[]): GodSystemShopItemModel[] {
    const rawList = Array.isArray(raw.shopItemQueries)
      ? raw.shopItemQueries
      : Array.isArray(raw.shopQueries)
      ? raw.shopQueries
      : Array.isArray(raw.shopItems)
      ? raw.shopItems
      : [];

    return rawList.map((item: any, idx: number) => ({
      title: String(item.title || item.name || `Upgrade ${idx + 1}`),
      name: String(item.name || item.title || 'Vật phẩm'),
      source: String(item.source || 'Chủ Thần Store'),
      category: String(item.category || item.kind || 'Item'),
      rank: String(item.rank || 'F'),
      rankFloor: String(item.rankFloor || 'F'),
      pricePoints: this.toNumber(item.pricePoints ?? item.price ?? 1000, 1000),
      priceSidePlotRank: item.priceSidePlotRank ? String(item.priceSidePlotRank) : undefined,
      rating: this.toNumber(item.rating, 75),
      ratingNote: String(item.ratingNote || 'Hiệu năng chiến đấu và sinh tồn khá ổn định trong phân khúc.'),
      description: String(item.description || ''),
      progression: String(item.progression || 'Có thể nâng cấp tiếp ở cấp độ cao hơn.'),
    }));
  }

  /**
   * Validates and fills tactical map if defined.
   */
  private static validateAndFillTacticalMap(
    raw: any,
    _errors: string[],
    _warnings: string[]
  ): NarrativeTurnEnvelope['tacticalMap'] | undefined {
    if (!raw || typeof raw !== 'object') {
      return undefined;
    }

    const gridWidth = this.toNumber(raw.gridWidth, 880);
    const gridHeight = this.toNumber(raw.gridHeight, 540);
    const playerPosition = {
      x: this.toNumber(raw.playerPosition?.x, 440),
      y: this.toNumber(raw.playerPosition?.y, 270),
    };

    const sectors: TacticalSectorModel[] = Array.isArray(raw.sectors)
      ? raw.sectors.map((s: any, idx: number) => ({
          id: String(s.id || `sector-${idx + 1}`),
          name: String(s.name || `Khu vực ${idx + 1}`),
          code: String(s.code || `SEC-${idx + 1}`),
          type: String(s.type || 'room'),
          description: String(s.description || ''),
          isCurrentLocation: Boolean(s.isCurrentLocation),
        }))
      : [];

    const entities: TacticalEntityModel[] = Array.isArray(raw.entities)
      ? raw.entities.map((e: any, idx: number) => ({
          id: String(e.id || `tactical-${idx + 1}`),
          name: String(e.name || 'Thực thể chiến thuật'),
          x: this.toNumber(e.x, 0),
          y: this.toNumber(e.y, 0),
          type: String(e.type || 'neutral'),
          isHostile: Boolean(e.isHostile),
        }))
      : [];

    return {
      gridWidth,
      gridHeight,
      playerPosition,
      sectors,
      entities,
    };
  }

  /**
   * Validates and fills skills list.
   */
  private static validateAndFillSkills(raw: any, _warnings: string[]): SkillItemModel[] {
    if (!Array.isArray(raw)) {
      return [];
    }
    return raw.map((s: any, idx: number) => ({
      id: String(s.id || `skill-${idx + 1}`),
      name: String(s.name || 'Kỹ năng'),
      level: this.toNumber(s.level, 1),
      proficiency: this.toNumber(s.proficiency, 0),
      unlocked: s.unlocked !== undefined ? Boolean(s.unlocked) : true,
      description: String(s.description || ''),
    }));
  }

  /**
   * Validates and fills missions list.
   */
  private static validateAndFillMissions(raw: any, _warnings: string[]): MissionItemModel[] {
    const mapOne = (m: any, idx: number): MissionItemModel => {
      const sidePlotDetails: Record<SidePlotRank, number> = { ...DEFAULT_SIDE_PLOT_DELTAS };
      if (m.sidePlotDetails && typeof m.sidePlotDetails === 'object') {
        const ranks: SidePlotRank[] = ['F', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];
        for (const r of ranks) {
          if (m.sidePlotDetails[r] !== undefined) {
            sidePlotDetails[r] = this.toNumber(m.sidePlotDetails[r], 0);
          }
        }
      } else if (m.reward && typeof m.reward === 'string') {
        const parsed = SidePlotConsolidatorUtil.parseSidePlotFromString(m.reward);
        for (const [r, count] of Object.entries(parsed)) {
          if (r in sidePlotDetails) {
            sidePlotDetails[r as SidePlotRank] = count;
          }
        }
      }

      const rewardPoints = this.toNumber(
        m.rewardPoints ?? (m.reward ? SidePlotConsolidatorUtil.parseRewardPointsFromString(m.reward) : 0),
        0
      );

      return {
        id: String(m.id || `mission-${idx + 1}`),
        title: String(m.title || 'Nhiệm vụ'),
        description: String(m.description || m.goal || ''),
        goal: String(m.goal || m.description || ''),
        isMain: m.isMain !== undefined ? Boolean(m.isMain) : (m.type === 'main'),
        type: m.type ? String(m.type) : (m.isMain ? 'main' : 'side'),
        status: String(m.status || 'active'),
        reward: m.reward ? String(m.reward) : MissionUtil.formatRewardString(rewardPoints, sidePlotDetails),
        rewardPoints,
        sidePlotDetails,
        failurePenalty: m.failurePenalty ? String(m.failurePenalty) : undefined,
        deadline: m.deadline ? String(m.deadline) : undefined,
        progressPercentage: typeof m.progressPercentage === 'number' ? m.progressPercentage : undefined,
      };
    };

    if (!Array.isArray(raw)) {
      if (raw && typeof raw === 'object' && Array.isArray(raw.add)) {
        return raw.add.map(mapOne);
      }
      return [];
    }

    return raw.map(mapOne);
  }

  /**
   * Validates and fills status metadata.
   */
  private static validateAndFillStatus(raw: any, _warnings: string[]): NarrativeTurnEnvelope['status'] {
    if (!raw || typeof raw !== 'object') {
      return {
        turnCount: 1,
        currentDangerLevel: 'Chuẩn',
        phase: 'active',
      };
    }
    return {
      turnCount: this.toNumber(raw.turnCount ?? raw.eventSeq, 1),
      currentDangerLevel: String(raw.currentDangerLevel || raw.dangerLevel || 'Chuẩn'),
      phase: String(raw.phase || 'active'),
    };
  }

  /**
   * Fallback envelope generator when an AI response packet is severely malformed.
   */
  public static createFallbackEnvelope(
    fallbackText: string = 'Hệ thống đang xử lý phục hồi dữ liệu tự sự.'
  ): NarrativeTurnEnvelope {
    return {
      version: CURRENT_ENVELOPE_VERSION,
      packetType: 'turn_response',
      narrative: {
        sceneDescription: fallbackText,
        dialogue: undefined,
        godSystemAnnouncements: [],
        choices: [],
        timestamp: 'Ngày 1 - 00:05',
        location: 'Bối cảnh',
        stopPoint: 'Hãy đưa ra hành động tiếp theo.',
      },
      stateDeltas: {
        staminaDelta: 0,
        fatigueAccumulation: 0,
        rewardPointsDelta: 0,
        sidePlotDeltas: { ...DEFAULT_SIDE_PLOT_DELTAS },
        statusConditionsAdded: [],
        statusConditionsRemoved: [],
        itemsAdded: [],
        itemsRemoved: [],
      },
      codexEntities: {
        recognizedEntities: [],
      },
      status: {
        turnCount: 1,
        currentDangerLevel: 'Chuẩn',
        phase: 'active',
      },
    };
  }

  private static toNumber(val: unknown, fallback: number): number {
    if (typeof val === 'number' && !isNaN(val)) return val;
    if (typeof val === 'string') {
      const parsed = parseFloat(val);
      if (!isNaN(parsed)) return parsed;
    }
    return fallback;
  }
}
