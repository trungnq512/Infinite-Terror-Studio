import { Injectable } from '@angular/core';
import { NarrativeTurnEnvelope, SidePlotRank } from '../models/narrative-turn-envelope.model.js';
import { CampaignSnapshot } from '../../../types.js';
import { MissionUtil } from '../models/mission.js';

@Injectable({
  providedIn: 'root',
})
export class NarrativeTurnAdapterService {
  /**
   * Normalizes raw input from AI response into a valid NarrativeTurnEnvelope parent entity.
   */
  public static normalizeEnvelope(raw: any): NarrativeTurnEnvelope {
    if (!raw || typeof raw !== 'object') {
      raw = {};
    }

    const rawNarrative = raw.narrative || {};
    const rawStateDeltas = raw.stateDeltas || raw.state_deltas || {};
    const rawCodex = raw.codexEntities || raw.codex_entities || {};
    const rawMap = raw.tacticalMap || raw.tactical_map;
    const rawStatus = raw.status || {};

    const announcements: string[] = Array.isArray(rawNarrative.godSystemAnnouncements)
      ? rawNarrative.godSystemAnnouncements
      : (rawNarrative.godSystemAnnouncement || raw.godSystemAnnouncement)
      ? [String(rawNarrative.godSystemAnnouncement || raw.godSystemAnnouncement)]
      : [];

    return {
      narrative: {
        sceneDescription: String(rawNarrative.sceneDescription || rawNarrative.prose || rawNarrative.narrative || raw.narrative || raw.story || ''),
        dialogue: rawNarrative.dialogue ? String(rawNarrative.dialogue) : undefined,
        godSystemAnnouncements: announcements,
        choices: Array.isArray(rawNarrative.choices) ? rawNarrative.choices.map(String) : [],
        timestamp: String(rawNarrative.timestamp || rawNarrative.timeLabel || raw.timeLabel || 'Ngày 1 - 17:30'),
        location: String(rawNarrative.location || rawNarrative.locationLabel || raw.locationLabel || 'Bối cảnh'),
        stopPoint: rawNarrative.stopPoint ? String(rawNarrative.stopPoint) : undefined,
      },
      stateDeltas: {
        staminaDelta: Number(rawStateDeltas.staminaDelta || rawStateDeltas.staminaChange) || 0,
        fatigueAccumulation: Number(rawStateDeltas.fatigueAccumulation || rawStateDeltas.fatigueDelta || rawStateDeltas.fatigueChange) || 0,
        rewardPointsDelta: Number(rawStateDeltas.rewardPointsDelta || rawStateDeltas.rewardPointsChange) || 0,
        sidePlotDeltas: {
          F: Number(rawStateDeltas.sidePlotDeltas?.F || rawStateDeltas.sidePlotChange?.F) || 0,
          D: Number(rawStateDeltas.sidePlotDeltas?.D || rawStateDeltas.sidePlotChange?.D) || 0,
          C: Number(rawStateDeltas.sidePlotDeltas?.C || rawStateDeltas.sidePlotChange?.C) || 0,
          B: Number(rawStateDeltas.sidePlotDeltas?.B || rawStateDeltas.sidePlotChange?.B) || 0,
          A: Number(rawStateDeltas.sidePlotDeltas?.A || rawStateDeltas.sidePlotChange?.A) || 0,
          S: Number(rawStateDeltas.sidePlotDeltas?.S || rawStateDeltas.sidePlotChange?.S) || 0,
          SS: Number(rawStateDeltas.sidePlotDeltas?.SS || rawStateDeltas.sidePlotChange?.SS) || 0,
          SSS: Number(rawStateDeltas.sidePlotDeltas?.SSS || rawStateDeltas.sidePlotChange?.SSS) || 0,
        },
        statusConditionsAdded: Array.isArray(rawStateDeltas.statusConditionsAdded || rawStateDeltas.newStatuses)
          ? (rawStateDeltas.statusConditionsAdded || rawStateDeltas.newStatuses)
          : [],
        statusConditionsRemoved: Array.isArray(rawStateDeltas.statusConditionsRemoved || rawStateDeltas.removedStatusNames)
          ? (rawStateDeltas.statusConditionsRemoved || rawStateDeltas.removedStatusNames).map(String)
          : [],
        itemsAdded: Array.isArray(rawStateDeltas.itemsAdded || rawStateDeltas.newItems)
          ? (rawStateDeltas.itemsAdded || rawStateDeltas.newItems)
          : [],
        itemsRemoved: Array.isArray(rawStateDeltas.itemsRemoved || rawStateDeltas.removedItems)
          ? (rawStateDeltas.itemsRemoved || rawStateDeltas.removedItems).map(String)
          : [],
      },
      codexEntities: {
        recognizedEntities: Array.isArray(rawCodex.recognizedEntities)
          ? rawCodex.recognizedEntities
          : Array.isArray(rawCodex.entities)
          ? rawCodex.entities
          : [],
      },
      tacticalMap: rawMap
        ? {
            gridWidth: Number(rawMap.gridWidth) || 880,
            gridHeight: Number(rawMap.gridHeight) || 540,
            playerPosition: rawMap.playerPosition || { x: 440, y: 270 },
            sectors: Array.isArray(rawMap.sectors) ? rawMap.sectors : [],
            entities: Array.isArray(rawMap.entities) ? rawMap.entities : [],
          }
        : undefined,
      skills: Array.isArray(raw.skills) ? raw.skills : [],
      missions: Array.isArray(raw.missions) ? raw.missions : [],
      status: {
        turnCount: Number(rawStatus.turnCount || raw.eventSeq) || 1,
        currentDangerLevel: String(rawStatus.currentDangerLevel || rawStatus.dangerLevel || 'Chuẩn'),
        phase: String(rawStatus.phase || 'active'),
      },
    };
  }

  /**
   * Adapts and populates a CampaignSnapshot with data from the NarrativeTurnEnvelope parent entity.
   */
  public static adaptAndFill(campaign: CampaignSnapshot, envelope: NarrativeTurnEnvelope, playerActionText: string = ''): CampaignSnapshot {
    const nextEventSeq = (campaign.eventSeq || 1) + 1;
    const now = new Date().toISOString();
    const normEnv = this.normalizeEnvelope(envelope);

    // 1. Build Narrative Entry
    const fullProseParts: string[] = [];
    if (normEnv.narrative.sceneDescription) fullProseParts.push(normEnv.narrative.sceneDescription);
    if (normEnv.narrative.dialogue) fullProseParts.push(normEnv.narrative.dialogue);
    const combinedProse = fullProseParts.join('\n\n');

    const nextNarrative = {
      eventSeq: nextEventSeq,
      playerAction: playerActionText.trim(),
      narrative: combinedProse,
      createdAt: now,
      openSceneRef: `scene-${nextEventSeq}`,
      godSystemAnnouncements: normEnv.narrative.godSystemAnnouncements,
    };

    // 2. Adapt Sidebar Assets & Stamina
    const prevSidebar = campaign.sidebar || {} as any;
    const prevAssets = prevSidebar.assets || { rewardPoints: 0, sidePlotDetails: { F: 0, D: 0, C: 0, B: 0, A: 0, S: 0, SS: 0, SSS: 0 } };
    const newRewardPoints = Math.max(0, (prevAssets.rewardPoints || 0) + normEnv.stateDeltas.rewardPointsDelta);

    const nextSidePlotDetails: Record<SidePlotRank, number> = {
      F: (prevAssets.sidePlotDetails?.F || 0) + (normEnv.stateDeltas.sidePlotDeltas?.F || 0),
      D: (prevAssets.sidePlotDetails?.D || 0) + (normEnv.stateDeltas.sidePlotDeltas?.D || 0),
      C: (prevAssets.sidePlotDetails?.C || 0) + (normEnv.stateDeltas.sidePlotDeltas?.C || 0),
      B: (prevAssets.sidePlotDetails?.B || 0) + (normEnv.stateDeltas.sidePlotDeltas?.B || 0),
      A: (prevAssets.sidePlotDetails?.A || 0) + (normEnv.stateDeltas.sidePlotDeltas?.A || 0),
      S: (prevAssets.sidePlotDetails?.S || 0) + (normEnv.stateDeltas.sidePlotDeltas?.S || 0),
      SS: (prevAssets.sidePlotDetails?.SS || 0) + (normEnv.stateDeltas.sidePlotDeltas?.SS || 0),
      SSS: (prevAssets.sidePlotDetails?.SSS || 0) + (normEnv.stateDeltas.sidePlotDeltas?.SSS || 0),
    };

    const prevStamina = prevSidebar.character?.stamina || { current: 100, max: 100 };
    const fatigueAcc = normEnv.stateDeltas.fatigueAccumulation || 0;
    // Fatigue accumulation reduces stamina current if staminaDelta is 0
    const netStaminaDelta = normEnv.stateDeltas.staminaDelta !== 0 
      ? normEnv.stateDeltas.staminaDelta 
      : (fatigueAcc > 0 ? -fatigueAcc : 0);
    const nextStaminaCurrent = Math.max(0, Math.min(prevStamina.max || 100, prevStamina.current + netStaminaDelta));

    // 3. Adapt Codex Entries (Remove items/statuses + Add recognized & new entities)
    let updatedCodexEntries = [...(campaign.codexEntries || [])];

    const removedStatusSet = new Set(normEnv.stateDeltas.statusConditionsRemoved.map(s => s.toLowerCase().trim()));
    const removedItemSet = new Set(normEnv.stateDeltas.itemsRemoved.map(i => i.toLowerCase().trim()));

    updatedCodexEntries = updatedCodexEntries.filter(entry => {
      const nameLower = (entry.name || '').toLowerCase().trim();
      if (entry.kind === 'status' && removedStatusSet.has(nameLower)) return false;
      if (entry.kind === 'item' && removedItemSet.has(nameLower)) return false;
      return true;
    });

    // Add new status conditions
    normEnv.stateDeltas.statusConditionsAdded.forEach((st, idx) => {
      updatedCodexEntries.push({
        id: st.id || `status-${nextEventSeq}-${idx}`,
        name: st.name || st.label || 'Trạng thái',
        description: st.description || `Trạng thái: ${st.name}`,
        kind: 'status',
        tags: ['status', 'ai-turn'],
        severity: (st.severity as any) || 'neutral',
      } as any);
    });

    // Add new items (with durability)
    normEnv.stateDeltas.itemsAdded.forEach((it, idx) => {
      updatedCodexEntries.push({
        id: it.id || `item-${nextEventSeq}-${idx}`,
        name: it.name,
        description: it.description || 'Vật phẩm nhặt được',
        kind: 'item',
        tags: ['item', 'inventory'],
        quantity: it.quantity || 1,
        durability: it.durability,
      } as any);
    });

    // Add recognized entities from AI parent payload
    normEnv.codexEntities.recognizedEntities.forEach((entity) => {
      const exists = updatedCodexEntries.some(e => e.id === entity.id || (e.name || '').toLowerCase() === entity.name.toLowerCase());
      if (!exists) {
        const itemCategory = (entity as any).category || '';
        const entityType = String((entity as any).kind || (entity as any).type || '').toLowerCase();
        const isUpgrade = entityType === 'upgrade' || 
                          entityType.startsWith('upgrade') || 
                          itemCategory.toLowerCase().includes('upgrade') || 
                          itemCategory.toLowerCase().includes('cường hóa') || 
                          itemCategory.toLowerCase().includes('huyết thống') ||
                          (entity.tags || []).some((t: string) => t.toLowerCase() === 'upgrade');

        const kind = isUpgrade ? 'upgrade' : ((entity as any).kind || (entity.type as any) || 'lore');
        const tags = Array.isArray(entity.tags) ? [...entity.tags] : ['codex', 'recognized'];
        if (isUpgrade && !tags.includes('Upgrade')) {
          tags.push('Upgrade');
        }

        updatedCodexEntries.push({
          id: entity.id || `codex-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
          name: entity.name,
          description: entity.description,
          kind,
          category: isUpgrade ? 'Upgrade' : ((entity as any).category || kind),
          tags,
          relationships: entity.relationships || [],
        } as any);
      }
    });

    // 4. Adapt Missions (with reward side-plot detail)
    const updatedMissions = [...(campaign.missions || [])];
    if (normEnv.missions && normEnv.missions.length > 0) {
      normEnv.missions.forEach(m => {
        const existingIdx = updatedMissions.findIndex(em => em.id === m.id || em.title.toLowerCase() === m.title.toLowerCase());
        const formattedReward = m.reward || MissionUtil.formatRewardString(m.rewardPoints || 0, m.sidePlotDetails);

        if (existingIdx >= 0) {
          updatedMissions[existingIdx] = {
            ...updatedMissions[existingIdx],
            status: (m.status as any) || updatedMissions[existingIdx].status,
            reward: formattedReward,
            rewardPoints: m.rewardPoints ?? updatedMissions[existingIdx].rewardPoints,
            sidePlotDetails: m.sidePlotDetails || updatedMissions[existingIdx].sidePlotDetails,
            deadline: m.deadline || updatedMissions[existingIdx].deadline,
            progressPercentage: m.progressPercentage ?? updatedMissions[existingIdx].progressPercentage,
          };
        } else {
          updatedMissions.push({
            id: m.id || `mission-${nextEventSeq}`,
            title: m.title,
            description: m.description,
            goal: m.goal || m.description,
            reward: formattedReward,
            rewardPoints: m.rewardPoints || 0,
            sidePlotDetails: m.sidePlotDetails,
            failurePenalty: m.failurePenalty || 'Trừ điểm thưởng',
            status: (m.status as any) || 'active',
            isMainMission: m.isMain !== undefined ? m.isMain : m.type === 'main',
            deadline: m.deadline || '',
            progressPercentage: m.progressPercentage ?? 0,
          });
        }
      });
    }

    // 5. Update Sidebar snapshot
    const nextSidebar = {
      ...prevSidebar,
      eventSeq: nextEventSeq,
      sceneContext: {
        ...prevSidebar.sceneContext,
        timeLabel: normEnv.narrative.timestamp || prevSidebar.sceneContext?.timeLabel || 'Ngày 1 - 17:30',
        locationLabel: normEnv.narrative.location || prevSidebar.sceneContext?.locationLabel || 'Bối cảnh Phim',
        updatedEventSeq: nextEventSeq,
      },
      character: {
        ...(prevSidebar.character || { name: campaign.name }),
        stamina: { current: nextStaminaCurrent, max: prevStamina.max || 100 },
        staminaState: prevSidebar.character?.staminaState
          ? {
              ...prevSidebar.character.staminaState,
              currentStamina: nextStaminaCurrent,
              totalLoad: Math.max(0, (prevSidebar.character.staminaState.totalLoad || 0) + fatigueAcc),
            }
          : undefined,
      },
      assets: {
        ...prevAssets,
        rewardPoints: newRewardPoints,
        sidePlotDetails: nextSidePlotDetails,
        lastUpdatedEventSeq: nextEventSeq,
      },
      codexSummary: {
        entryCount: updatedCodexEntries.length,
        lastOptimizedAt: now,
      },
    };

    return {
      ...campaign,
      eventSeq: nextEventSeq,
      status: nextStaminaCurrent <= 0 ? 'dead' : campaign.status,
      sidebar: nextSidebar,
      narratives: [...(campaign.narratives || []), nextNarrative],
      missions: updatedMissions,
      codexEntries: updatedCodexEntries,
      tacticalMap: (normEnv.tacticalMap as any) || campaign.tacticalMap,
    };
  }
}
