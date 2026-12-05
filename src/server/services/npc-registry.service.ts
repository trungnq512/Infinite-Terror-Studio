import {
  NPCModel,
  NpcCategory,
  NpcBehaviorState,
  GodShopSentimentAnalysis,
  NPCUtil,
  isSamsaraTeamNPC,
  isScenarioNPC,
  normalizeNpcCategory,
  isNpcDeceased,
} from '../../app/core/models/NPC.js';

export interface NpcRegistryEntry {
  npcId: string;
  npcName: string;
  category: NpcCategory;
  archetype?: string;
  description?: string;
  status: string;
  origin: 'initial_spawn' | 'scenario_spawn';
  behaviorState?: NpcBehaviorState;
  shopSentimentAnalysis?: GodShopSentimentAnalysis;
}

export interface RewardOriginValidationResult {
  allowed: boolean;
  reason?: string;
  blockedReason?: string;
  category: 'ScenarioNPC' | 'ScenarioEvent' | 'SamsaraTeamNPC' | 'Unknown';
}

export interface SceneCharacterRegistrationInput {
  existingNpcs: NPCModel[];
  narrativeText: string;
  eventSummary?: string;
  playerCharacterName?: string;
  playerAction?: string;
  npcUpdates?: any[];
  codexEntries?: any[];
  extractedEntities?: any[];
  newbies?: any[];
  autonomousDecisions?: Array<{
    npcId?: string;
    npcName?: string;
    behaviorState?: NpcBehaviorState;
    motivation?: string;
    chosenAction?: string;
    dialogueDelta?: string;
    reactionToPlayerGear?: string;
    combatStrategyAdjustment?: string;
    shopSentimentAnalysis?: Partial<GodShopSentimentAnalysis>;
  }>;
  eventSeq?: number;
  worldIndex?: number;
}

/**
 * NpcRegistryService:
 * 1. Implements an Independent Behavior State Machine for all NPCs so each character autonomously
 *    transitions between tactical/behavioral states (IDLE_OBSERVING, EXPLORING_SCAVENGING, TACTICAL_COMBAT,
 *    SUPPORTING_COVERING, EVADING_DEFENSIVE, AUTONOMOUS_AGENDA, PANICKED_BREAKDOWN, INCAPACITATED).
 * 2. Automatically registers and updates all named characters present in a scene so they are
 *    displayed in the NPC management tab regardless of whether the player has initiated dialogue.
 * 3. Strictly categorizes entities into 'SamsaraTeamNPC' and 'ScenarioNPC' for reward attribution.
 */
export class NpcRegistryService {
  private static readonly NON_CHARACTER_ENTITIES = new Set([
    'chủ thần',
    'không gian chủ thần',
    'god system',
    'lord god',
    'hệ thống',
    'người chơi',
    'nhân vật chính',
    'bạn',
    'tiểu đội',
    'tiểu đội luân hồi',
    'red queen',
    'umbrella',
    'tập đoàn umbrella',
    'the hive',
    'biệt thự spencer',
    'raccoon city',
    't-virus',
    'g-virus',
    'licker',
    'zombie',
    'thây ma',
    'quái vật',
    'chó săn địa ngục',
    'cerberus',
    'hunter',
    'tyrant',
    'nemesis',
    'xenomorph',
  ]);

  /**
   * Strictly categorizes an NPC into 'SamsaraTeamNPC' or 'ScenarioNPC'.
   */
  public static categorize(npcOrType: NPCModel | string): NpcCategory {
    return normalizeNpcCategory(npcOrType);
  }

  /**
   * Retrieves all living SamsaraTeamNPC entities from campaign NPCs.
   */
  public static getSamsaraTeamNPCs(npcs: NPCModel[] = []): NPCModel[] {
    return npcs.filter(n => isSamsaraTeamNPC(n) && !isNpcDeceased(n.status));
  }

  /**
   * Retrieves all living ScenarioNPC entities from campaign NPCs.
   */
  public static getScenarioNPCs(npcs: NPCModel[] = []): NPCModel[] {
    return npcs.filter(n => isScenarioNPC(n) && !isNpcDeceased(n.status));
  }

  /**
   * Determines if an entity identifier or NPC belongs to SamsaraTeamNPC.
   */
  public static isSamsaraTeam(npcIdOrName: string, npcs: NPCModel[] = [], extraContext?: string): boolean {
    const clean = String(npcIdOrName || '').toLowerCase().trim();
    if (/^squad_[a-z0-9_]+$/i.test(clean) || clean === 'squad_1' || clean === 'guide') return true;

    const matched = npcs.find(n =>
      n.npcId.toLowerCase() === clean ||
      n.npcName.toLowerCase() === clean
    );
    if (matched) {
      return isSamsaraTeamNPC(matched);
    }
    const combined = `${clean} ${String(extraContext || '').toLowerCase()}`;
    return (
      combined.includes('tân binh') ||
      combined.includes('cựu binh') ||
      combined.includes('đồng đội luân hồi') ||
      combined.includes('người dẫn đường') ||
      combined.includes('người dẫn nhập') ||
      combined.includes('thành viên tiểu đội') ||
      combined.includes('luân hồi giả')
    );
  }

  /**
   * Determines if an entity identifier or NPC belongs to ScenarioNPC.
   */
  public static isScenario(npcIdOrName: string, npcs: NPCModel[] = []): boolean {
    const clean = String(npcIdOrName || '').toLowerCase().trim();
    if (/^(world|scenario)_[a-z0-9_]+$/i.test(clean) || /^scenario_/i.test(clean)) return true;

    const matched = npcs.find(n =>
      n.npcId.toLowerCase() === clean ||
      n.npcName.toLowerCase() === clean
    );
    if (matched) {
      return isScenarioNPC(matched);
    }
    return !this.isSamsaraTeam(npcIdOrName, npcs);
  }

  /**
   * Checks whether a candidate name represents a valid named character (rather than a generic crowd,
   * monster species, or system term).
   */
  public static isValidNamedCharacter(name?: string | null, playerCharacterName?: string): boolean {
    if (!name) return false;
    const trimmed = String(name).trim();
    if (trimmed.length < 2 || trimmed.length > 120) return false;
    if (NPCUtil.isGenericCrowd(trimmed)) return false;

    const lower = trimmed.toLowerCase();
    if (this.NON_CHARACTER_ENTITIES.has(lower)) return false;
    if (playerCharacterName && lower === playerCharacterName.trim().toLowerCase()) return false;

    // Exclude pure monster/hazard group labels
    if (/^(bầy|đàn|đám|nhóm|lũ|xác|thi thể|bóng|tiếng|căn phòng|hành lang|cánh cửa)\b/i.test(trimmed)) {
      return false;
    }

    return true;
  }

  /**
   * Extracts sentences from the scene narrative that reference a specific character name or role,
   * allowing the Behavior State Machine to infer what the character is doing in the scene even
   * when the player has not initiated dialogue with them.
   */
  public static extractCharacterSceneAction(npcName: string, narrativeText: string, eventSummary?: string): string | null {
    const combinedText = `${narrativeText || ''}\n${eventSummary || ''}`.trim();
    if (!combinedText || !npcName) return null;

    const nameClean = npcName.trim();
    const nameLower = nameClean.toLowerCase();
    const sentences = combinedText
      .split(/(?<=[.!?…])\s+|\n+/)
      .map(s => s.trim())
      .filter(s => s.length > 10);

    for (const sentence of sentences) {
      const sLower = sentence.toLowerCase();
      if (sLower.includes(nameLower)) {
        return sentence.length > 220 ? `${sentence.slice(0, 217)}...` : sentence;
      }
      const parts = nameLower.split(/\s+/).filter(w => w.length > 2);
      if (parts.length > 1 && parts.every(p => sLower.includes(p))) {
        return sentence.length > 220 ? `${sentence.slice(0, 217)}...` : sentence;
      }
    }
    return null;
  }

  /**
   * Transitions a single NPC's Independent Behavior State Machine based on current scene context,
   * AI autonomous decisions, and internal personality/relationship metrics.
   */
  public static transitionNpcBehaviorState(
    npc: NPCModel,
    context: {
      narrativeText?: string;
      eventSummary?: string;
      playerAction?: string;
      chosenAction?: string;
      motivation?: string;
      combatStrategy?: string;
      dialogueDelta?: string;
      explicitBehaviorState?: NpcBehaviorState;
      shopSentimentAnalysis?: GodShopSentimentAnalysis;
      eventSeq?: number;
      presentInScene?: boolean;
    }
  ): NPCModel {
    const sceneAction = context.chosenAction
      || this.extractCharacterSceneAction(npc.npcName, context.narrativeText || '', context.eventSummary)
      || npc.lastActionSummary
      || npc.actionSummary
      || '';

    const snapshot = NPCUtil.resolveBehaviorStateMachine(
      {
        ...npc,
        behaviorState: context.explicitBehaviorState || npc.behaviorState,
        lastActionSummary: sceneAction,
      },
      {
        narrativeText: context.narrativeText,
        chosenAction: sceneAction,
        motivation: context.motivation,
        combatStrategy: context.combatStrategy,
        eventSeq: context.eventSeq,
        presentInScene: context.presentInScene,
      }
    );

    if (context.explicitBehaviorState && NPCUtil.BEHAVIOR_STATES[context.explicitBehaviorState] && !isNpcDeceased(npc.status) && npc.status !== 'inactive') {
      snapshot.currentState = context.explicitBehaviorState;
      snapshot.stateLabel = NPCUtil.BEHAVIOR_STATES[context.explicitBehaviorState].label;
    }

    let finalActionSummary = sceneAction;

    const sentiment = context.shopSentimentAnalysis || npc.shopSentimentAnalysis;
    if (sentiment && !isNpcDeceased(npc.status) && npc.status !== 'inactive') {
      const reactionLine = context.dialogueDelta || sentiment.specificDialogueReaction;
      if (
        reactionLine &&
        (sentiment.observedShopActivity !== 'NONE' || sentiment.perceivedThreatTier === 'SUPERNATURAL_HIGH' || sentiment.perceivedThreatTier === 'APEX_ANOMALY') &&
        !finalActionSummary.includes(reactionLine)
      ) {
        finalActionSummary = finalActionSummary
          ? `${finalActionSummary} — Phản ứng trang bị [${sentiment.dominantEquippedItem} • ${sentiment.perceivedThreatTier}]: ${reactionLine}`
          : `Phản ứng trang bị [${sentiment.dominantEquippedItem} • ${sentiment.perceivedThreatTier}]: ${reactionLine}`;
      }
    }

    const basePsych = npc.psychologicalState ? npc.psychologicalState.split(' • [')[0] : '';
    const sentimentBadge = sentiment && sentiment.sentimentLabel ? ` • [${sentiment.sentimentLabel}]` : '';
    const stateBadge = snapshot.stateLabel ? ` • [${snapshot.stateLabel}]` : '';

    const enrichedPsychState = isNpcDeceased(npc.status)
      ? npc.status
      : `${basePsych}${stateBadge}${sentimentBadge}`.replace(/^\s*•\s*/, '');

    return {
      ...npc,
      psychologicalState: enrichedPsychState,
      lastActionSummary: finalActionSummary,
      actionSummary: finalActionSummary,
      behaviorState: snapshot.currentState,
      behaviorStateMachine: snapshot,
      shopSentimentAnalysis: sentiment,
      presentInScene: snapshot.presentInScene,
    };
  }

  /**
   * Automatically discovers, registers, and updates ALL named characters present in the current scene
   * from AI responses (simulation updates, Pass 2 codex entity extraction, newbie profiles, and autonomous decisions).
   */
  public static registerAndTickSceneCharacters(input: SceneCharacterRegistrationInput): NPCModel[] {
    const {
      existingNpcs = [],
      narrativeText = '',
      eventSummary = '',
      playerCharacterName = '',
      playerAction = '',
      npcUpdates = [],
      codexEntries = [],
      extractedEntities = [],
      newbies = [],
      autonomousDecisions = [],
      eventSeq = 1,
      worldIndex = 1,
    } = input;

    const combinedNarrative = `${narrativeText}\n${eventSummary}`.trim();
    const combinedLower = combinedNarrative.toLowerCase();

    const registryMap = new Map<string, NPCModel>();
    const nameToIdMap = new Map<string, string>();

    const registerOrMerge = (rawNpc: any, defaultType: 'squad_teammate' | 'native_npc' = 'native_npc') => {
      if (!rawNpc) return;
      const rawId = String(rawNpc.npcId || rawNpc.id || rawNpc.entityId || '').trim();
      const candidateName = String(
        rawNpc.privateProfile?.name ||
        rawNpc.npcName ||
        rawNpc.name ||
        rawNpc.publicProfile?.appearance ||
        rawNpc.appearance ||
        rawNpc.description ||
        ''
      ).trim();

      if (!this.isValidNamedCharacter(candidateName, playerCharacterName)) {
        return;
      }

      const nameKey = candidateName.toLowerCase();
      const existingIdByName = nameToIdMap.get(nameKey);
      const targetId = (rawId && registryMap.has(rawId))
        ? rawId
        : (existingIdByName || NPCUtil.normalizeNpcId(rawId, rawNpc.npcType || defaultType, worldIndex, candidateName));

      const existing = registryMap.get(targetId);
      if (existing) {
        const wasDeceased = isNpcDeceased(existing.status);
        const resolvedType = (existing.npcType === 'squad_teammate' || rawNpc.npcType === 'squad_teammate' || defaultType === 'squad_teammate')
          ? 'squad_teammate'
          : existing.npcType;
        const merged = NPCUtil.normalizeNPC(
          {
            ...rawNpc,
            ...existing,
            npcId: existing.npcId,
            npcName: candidateName || existing.npcName,
            npcType: resolvedType,
            status: wasDeceased ? 'deceased' : (rawNpc.status || existing.status),
            archetype: rawNpc.archetype || existing.archetype,
            skills: Array.isArray(rawNpc.skills) && rawNpc.skills.length > 0
              ? Array.from(new Set([...(existing.skills || []), ...rawNpc.skills]))
              : existing.skills,
            equipment: Array.isArray(rawNpc.equipment) && rawNpc.equipment.length > 0
              ? Array.from(new Set([...(existing.equipment || []), ...rawNpc.equipment]))
              : existing.equipment,
            description: (rawNpc.description && (!existing.description || rawNpc.description.length > existing.description.length))
              ? rawNpc.description
              : existing.description,
            psychologicalState: rawNpc.psychologicalState || existing.psychologicalState,
            behaviorState: rawNpc.behaviorState || existing.behaviorState,
            shopSentimentAnalysis: rawNpc.shopSentimentAnalysis || existing.shopSentimentAnalysis,
            lastActionSummary: rawNpc.actionSummary || rawNpc.lastActionSummary || existing.lastActionSummary,
          },
          resolvedType
        );
        registryMap.set(existing.npcId, merged);
        nameToIdMap.set(merged.npcName.toLowerCase(), existing.npcId);
      } else {
        const normalized = NPCUtil.normalizeNPC(
          {
            ...rawNpc,
            npcId: targetId,
            npcName: candidateName,
          },
          rawNpc.npcType || defaultType
        );
        registryMap.set(normalized.npcId, normalized);
        nameToIdMap.set(normalized.npcName.toLowerCase(), normalized.npcId);
      }
    };

    // 1. Seed with all existing campaign NPCs
    for (const npc of existingNpcs) {
      const seedType = isSamsaraTeamNPC(npc) ? 'squad_teammate' : 'native_npc';
      registerOrMerge(npc, seedType);
    }

    // 2. Register rookies from AI newbies response
    newbies.forEach((nb: any, idx: number) => {
      if (!nb) return;
      const nbName = nb.privateProfile?.name || nb.name || nb.npcName || nb.publicProfile?.appearance || nb.appearance || nb.description;
      if (this.isValidNamedCharacter(nbName, playerCharacterName)) {
        registerOrMerge(
          {
            npcId: nb.entityId || nb.npcId || `squad_${idx + 2}`,
            npcName: nbName,
            npcType: 'squad_teammate',
            category: 'SamsaraTeamNPC',
            archetype: nb.privateProfile?.occupation || nb.occupation || nb.archetype,
            description: nb.description || nb.publicProfile?.appearance || nb.appearance,
            skills: nb.privateProfile?.talent ? [nb.privateProfile.talent] : (nb.talent ? [nb.talent] : nb.skills),
            equipment: nb.equipment,
            status: nb.status,
            privateProfile: nb.privateProfile,
            publicProfile: nb.publicProfile,
            shopSentimentAnalysis: nb.shopSentimentAnalysis,
          },
          'squad_teammate'
        );
      }
    });

    // 3. Register/merge explicit npcUpdates from AI simulation response
    for (const up of npcUpdates) {
      if (!up) continue;
      const isSquadUpdate =
        up.npcType === 'squad_teammate' ||
        up.category === 'SamsaraTeamNPC' ||
        /^squad_/i.test(String(up.npcId || up.entityId || up.id || '')) ||
        this.isSamsaraTeam(
          String(up.npcId || up.npcName || up.name || ''),
          Array.from(registryMap.values()),
          `${up.archetype || ''} ${up.role || ''} ${up.description || ''}`
        );
      const inferredType = isSquadUpdate ? 'squad_teammate' : 'native_npc';
      registerOrMerge(up, inferredType);
    }

    // 4. Register named NPC entities from AI Codex & Pass 2 Entity Extraction
    const allEntityCandidates = [...codexEntries, ...extractedEntities];
    for (const entry of allEntityCandidates) {
      if (!entry || entry.kind !== 'npc') continue;
      const entryName = String(entry.name || entry.title || '').trim();
      if (!this.isValidNamedCharacter(entryName, playerCharacterName)) continue;

      const tagsLower = Array.isArray(entry.tags) ? entry.tags.map((t: any) => String(t).toLowerCase()) : [];
      if (tagsLower.includes('protagonist') || tagsLower.includes('nhân-vật-chính') || tagsLower.includes('monster') || tagsLower.includes('quái-vật')) {
        continue;
      }

      const squadTagMarkers = ['squad', 'đồng-đội', 'tân-binh', 'cựu-binh', 'guide', 'veteran', 'rookie', 'teammate', 'reincarnator', 'samsara'];
      const isSquad =
        tagsLower.some(t => squadTagMarkers.includes(t)) ||
        this.isSamsaraTeam(
          String(entry.id || entryName),
          Array.from(registryMap.values()),
          `${entry.category || ''} ${entry.significance || ''} ${entry.description || ''}`
        );
      const sceneAction = this.extractCharacterSceneAction(entryName, narrativeText, eventSummary);

      registerOrMerge(
        {
          npcId: entry.id && !String(entry.id).startsWith('codex-') ? entry.id : undefined,
          npcName: entryName,
          npcType: isSquad ? 'squad_teammate' : 'native_npc',
          category: isSquad ? 'SamsaraTeamNPC' : 'ScenarioNPC',
          description: entry.description,
          archetype: entry.significance || entry.category,
          status: entry.status === 'dead' || entry.status === 'deceased' ? 'deceased' : entry.status,
          lastActionSummary: sceneAction || entry.description,
        },
        isSquad ? 'squad_teammate' : 'native_npc'
      );
    }

    // 4b. Extract any Markdown-tagged character references [Label](entityId) from narrativeText
    if (combinedNarrative) {
      const entityTagRegex = /\[([^\]]+)\]\(((?:squad|scenario|world|npc|char)_[a-zA-Z0-9_-]+)\)/gi;
      let match: RegExpExecArray | null;
      while ((match = entityTagRegex.exec(combinedNarrative)) !== null) {
        const label = String(match[1] || '').trim();
        const taggedId = String(match[2] || '').trim();
        if (!this.isValidNamedCharacter(label, playerCharacterName)) continue;
        if (registryMap.has(taggedId) || nameToIdMap.has(label.toLowerCase())) continue;

        const isSquadTag = /^squad_/i.test(taggedId) || this.isSamsaraTeam(taggedId, Array.from(registryMap.values()), label);
        const sceneAction = this.extractCharacterSceneAction(label, narrativeText, eventSummary);
        registerOrMerge(
          {
            npcId: taggedId,
            npcName: label,
            npcType: isSquadTag ? 'squad_teammate' : 'native_npc',
            category: isSquadTag ? 'SamsaraTeamNPC' : 'ScenarioNPC',
            description: sceneAction || label,
            lastActionSummary: sceneAction || undefined,
          },
          isSquadTag ? 'squad_teammate' : 'native_npc'
        );
      }
    }

    // 5. Tick the Independent Behavior State Machine & AI Shop Sentiment Analysis Layer for all registered NPCs
    const finalNpcs: NPCModel[] = [];
    for (const npc of registryMap.values()) {
      const npcLower = npc.npcName.toLowerCase();
      const isArchived = npc.status === 'archived' || npc.status === 'inactive';
      const isPresent = !isArchived && (
        combinedLower.includes(npcLower) ||
        npcLower.split(/\s+/).filter(w => w.length > 2).some(part => combinedLower.includes(part)) ||
        npc.npcType === 'squad_teammate'
      );

      const decision = autonomousDecisions.find(
        d => (d.npcId && d.npcId === npc.npcId) || (d.npcName && d.npcName.toLowerCase() === npcLower)
      );

      const shopSentiment = (decision?.shopSentimentAnalysis || npc.shopSentimentAnalysis) as GodShopSentimentAnalysis | undefined;

      const transitioned = this.transitionNpcBehaviorState(npc, {
        narrativeText,
        eventSummary,
        playerAction,
        chosenAction: isArchived ? (npc.lastActionSummary || 'Ở lại thế giới cũ (Đã lưu trữ).') : (decision?.chosenAction || npc.lastActionSummary),
        motivation: isArchived ? undefined : decision?.motivation,
        combatStrategy: isArchived ? undefined : decision?.combatStrategyAdjustment,
        dialogueDelta: isArchived ? undefined : decision?.dialogueDelta,
        explicitBehaviorState: isArchived ? 'IDLE_OBSERVING' : decision?.behaviorState,
        shopSentimentAnalysis: shopSentiment,
        eventSeq,
        presentInScene: isPresent,
      });

      finalNpcs.push(transitioned);
    }

    return finalNpcs;
  }

  /**
   * Validates whether a proposed reward is eligible under the strict rule:
   * Point rewards are EXCLUSIVELY generated by 'ScenarioNPC' actions and scenario events,
   * PREVENTING Samsara team members from triggering reward logic.
   */
  public static validateRewardAttribution(
    textContext: string,
    npcs: NPCModel[] = [],
    _pointsChange?: number,
    _sidePlotChange?: Record<string, unknown>
  ): RewardOriginValidationResult {
    const lower = textContext.toLowerCase();

    // 1. Check for genuine Scenario Events: Monster / Boss kill or Scenario Mission completion
    const isMonsterKill = ['tiêu diệt', 'hạ gục', 'giết', 'boss', 'quái vật', 'zombie', 'licker', 'hunter', 'bẫy laser', 'phá hủy'].some(kw => lower.includes(kw));
    const isScenarioMission = ['hoàn thành nhiệm vụ', 'nhiệm vụ chính', 'nhiệm vụ phụ'].some(kw => lower.includes(kw));

    if (isMonsterKill || isScenarioMission) {
      return {
        allowed: true,
        reason: 'Sự kiện kịch bản xác thực (tiêu diệt quái vật hoặc hoàn thành nhiệm vụ).',
        category: 'ScenarioEvent',
      };
    }

    // 2. Identify mentioned entities
    const samsaraNpcs = this.getSamsaraTeamNPCs(npcs);
    const scenarioNpcs = this.getScenarioNPCs(npcs);

    const mentionedSamsara = samsaraNpcs.some(s => {
      const name = s.npcName.toLowerCase();
      return name.length > 2 && lower.includes(name);
    }) || lower.includes('đồng đội') || lower.includes('tân binh') || lower.includes('tiểu đội luân hồi');

    const mentionedScenario = scenarioNpcs.some(s => {
      const name = s.npcName.toLowerCase();
      return name.length > 2 && lower.includes(name);
    });

    // 3. If it involves a ScenarioNPC (e.g. saving, rescuing, or intervening in canon scenario), allowed
    if (mentionedScenario) {
      return {
        allowed: true,
        reason: 'Can thiệp kịch bản hợp lệ liên quan đến ScenarioNPC.',
        category: 'ScenarioNPC',
      };
    }

    // 4. If it exclusively involves Samsara team members, strictly block reward logic!
    if (mentionedSamsara) {
      const msg = 'Tương tác nội bộ hoặc tương trợ thành viên Tiểu Đội Luân Hồi (SamsaraTeamNPC) không phát sinh Điểm thưởng hay Chi tiết phụ tuyến từ Chủ Thần.';
      return {
        allowed: false,
        reason: msg,
        blockedReason: msg,
        category: 'SamsaraTeamNPC',
      };
    }

    // 5. If no scenario NPC or scenario event proved, disallow arbitrary rewards
    const defaultMsg = 'Không có cơ sở can thiệp kịch bản từ ScenarioNPC hoặc sự kiện kịch bản xác thực để cấp Điểm thưởng.';
    return {
      allowed: false,
      reason: defaultMsg,
      blockedReason: defaultMsg,
      category: 'Unknown',
    };
  }
}
