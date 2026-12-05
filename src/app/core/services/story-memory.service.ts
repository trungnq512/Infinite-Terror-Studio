import { Injectable, inject, signal } from '@angular/core';
import { CampaignSnapshot, MissionCard } from '../../../types';
import { NPCModel, isSamsaraTeamNPC, isNpcDeceased, NpcStatus, normalizeNpcStatus } from '../models/NPC';
import {
  CampaignMemoryStore,
  MemoryQuery,
  StructuredMemoryRecord,
} from '../models/story-memory.models';
import { TokenBudgetService } from '../ai/token-budget.service';
import { IndexedDbStorageService } from './indexed-db-storage.service';
import { LocalVectorMemoryIndexService } from '../ai/local-vector-memory-index.service';

@Injectable({
  providedIn: 'root',
})
export class StoryMemoryService {
  private readonly STORAGE_PREFIX = 'it.story-rag.v1.campaign.';
  private readonly INDEX_KEY = 'it.story-rag.v1.campaigns.index';
  private readonly MEMORY_PREFIX = 'it.story-memory.v1.campaign.';
  private readonly TURN_HISTORY_PREFIX = 'it.turn-history.v1.campaign.';

  private tokenBudgetService = inject(TokenBudgetService);
  private indexedDbStorage = inject(IndexedDbStorageService);
  private vectorMemoryIndex = inject(LocalVectorMemoryIndexService);
  private readonly inMemoryCampaigns = new Map<string, CampaignSnapshot>();

  private setInMemoryCampaign(id: string, campaign: CampaignSnapshot): void {
    if (!id || !campaign) return;
    if (this.inMemoryCampaigns.size >= 10 && !this.inMemoryCampaigns.has(id)) {
      const oldestKey = this.inMemoryCampaigns.keys().next().value;
      if (oldestKey !== undefined) {
        this.inMemoryCampaigns.delete(oldestKey);
      }
    }
    this.inMemoryCampaigns.set(id, campaign);
  }

  readonly campaigns = signal<CampaignSnapshot[]>([]);

  constructor() {
    this.refreshList();
    this.initAsyncStorage();
  }

  private async initAsyncStorage(): Promise<void> {
    try {
      await this.indexedDbStorage.migrateFromLocalStorage();
      const idbCampaigns = await this.indexedDbStorage.getAllCampaigns();
      if (idbCampaigns && idbCampaigns.length > 0) {
        for (const c of idbCampaigns) {
          if (c && c.id) {
            this.setInMemoryCampaign(c.id, c);
          }
        }
      }
      this.refreshList();
    } catch (err) {
      console.warn('[StoryMemoryService] Error initializing IndexedDB storage:', err);
    }
  }

  /**
   * Generates Tier-2 Episodic Summary chunks every 5 turns to retain long-term storyline context.
   */
  public generateEpisodicSummariesIfNeeded(campaign: CampaignSnapshot): CampaignSnapshot {
    if (!campaign || !Array.isArray(campaign.narratives) || campaign.narratives.length === 0) {
      return campaign;
    }

    const narratives = campaign.narratives;
    const CHUNK_SIZE = 5;
    const existingSummaries = Array.isArray(campaign.episodicSummaries) ? [...campaign.episodicSummaries] : [];

    const totalChunks = Math.floor(narratives.length / CHUNK_SIZE);

    for (let i = 0; i < totalChunks; i++) {
      const chapterIndex = i + 1;
      const startIndex = i * CHUNK_SIZE;
      const endIndex = Math.min(startIndex + CHUNK_SIZE, narratives.length);
      const chunkNarratives = narratives.slice(startIndex, endIndex);

      const startSeq = chunkNarratives[0].eventSeq || (startIndex + 1);
      const endSeq = chunkNarratives[chunkNarratives.length - 1].eventSeq || endIndex;

      const alreadyExists = existingSummaries.some((s) => s.chapterIndex === chapterIndex);
      if (!alreadyExists) {
        const actionsText = chunkNarratives.map((n) => n.playerAction).filter(Boolean).join('; ');
        const beats = chunkNarratives.flatMap((n) => n.narrativeBeats || []).filter(Boolean);
        const uniqueBeats = Array.from(new Set(beats));

        const summaryText = `[Chương ${chapterIndex} (Lượt ${startSeq}-${endSeq})]: Diễn biến tập trung vào ${actionsText || 'hoạt động sinh tồn'}.${uniqueBeats.length > 0 ? ' Cột mốc then chốt: ' + uniqueBeats.join(', ') + '.' : ''}`;

        existingSummaries.push({
          chapterIndex,
          title: `Hồi ${chapterIndex}: Lượt ${startSeq} đến ${endSeq}`,
          startEventSeq: startSeq,
          endEventSeq: endSeq,
          summary: summaryText,
          keyMilestones: uniqueBeats.slice(0, 5),
        });
      }
    }

    campaign.episodicSummaries = existingSummaries;
    return campaign;
  }

  private safeParseJson<T>(raw: string | null): T | null {
    if (!raw || typeof raw !== 'string') return null;
    const trimmed = raw.trim();
    if (!trimmed || trimmed === 'undefined' || trimmed === 'null') return null;
    try {
      return JSON.parse(trimmed) as T;
    } catch {
      return null;
    }
  }

  /**
   * Prunes old historical snapshots across campaigns to free up localStorage when close to quota.
   */
  private pruneOldStorageData(): void {
    try {
      // 1. Trim all turn history keys down to 5 snapshots max
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith(this.TURN_HISTORY_PREFIX)) {
          const raw = localStorage.getItem(key);
          const history = this.safeParseJson<CampaignSnapshot[]>(raw);
          if (Array.isArray(history) && history.length > 5) {
            const pruned = history.slice(-5);
            localStorage.setItem(key, JSON.stringify(pruned));
          }
        }
      }

      // 2. Remove legacy debug logs and temporary audit blobs if needed
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && (key.startsWith('it.entity-audit.') || key.startsWith('it.debug-') || key.startsWith('it.temp-'))) {
          localStorage.removeItem(key);
        }
      }
    } catch (e) {
      console.warn('[StoryMemoryService] Error during localStorage auto-pruning:', e);
    }
  }

  // --- EXISTING BACKWARD-COMPATIBLE CAMPAIGN STORAGE ---

  refreshList(): CampaignSnapshot[] {
    const list: CampaignSnapshot[] = [];
    try {
      const rawIndex = localStorage.getItem(this.INDEX_KEY);
      const parsedIds = this.safeParseJson<string[]>(rawIndex);
      let ids: string[] = Array.isArray(parsedIds) ? parsedIds : [];

      // Robustness: Trim and filter out nulls
      ids = ids.map(id => String(id || '').trim()).filter(id => id && id !== 'undefined' && id !== 'null');
      
      const foundIds = new Set<string>();

      // First, process known IDs from index
      for (const id of ids) {
        try {
          const raw = localStorage.getItem(this.STORAGE_PREFIX + id);
          if (!raw) continue;
          
          const parsed = this.safeParseJson<CampaignSnapshot>(raw);
          if (parsed) {
            // Ensure the internal ID matches the storage ID
            parsed.id = id;
            list.push(parsed);
            foundIds.add(id);
            this.setInMemoryCampaign(id, parsed);
          }
        } catch (e) {
          console.warn(`Failed to parse campaign ${id}:`, e);
        }
      }

      // AUTO-REPAIR: Scan localStorage for orphan campaigns not in index
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith(this.STORAGE_PREFIX)) {
          const id = key.substring(this.STORAGE_PREFIX.length);
          if (id && id !== 'undefined' && id !== 'null' && !foundIds.has(id)) {
            try {
              const raw = localStorage.getItem(key);
              const parsed = this.safeParseJson<CampaignSnapshot>(raw);
              if (parsed) {
                parsed.id = id; // Ensure ID consistency
                list.push(parsed);
                foundIds.add(id);
                this.setInMemoryCampaign(id, parsed);
              }
            } catch (e) {
              console.warn(`Failed to parse orphan campaign ${id}:`, e);
            }
          }
        }
      }

      // Also include active in-memory campaigns not yet in localStorage or index
      for (const [memId, memCamp] of this.inMemoryCampaigns.entries()) {
        if (!foundIds.has(memId) && memCamp) {
          list.push(memCamp);
          foundIds.add(memId);
        }
      }

      // Sync the index if we found orphan records or had duplicates/bad entries
      const finalIds = Array.from(foundIds);
      if (JSON.stringify(finalIds.sort()) !== JSON.stringify(ids.sort())) {
        try {
          localStorage.setItem(this.INDEX_KEY, JSON.stringify(finalIds));
        } catch {
          this.pruneOldStorageData();
          try { localStorage.setItem(this.INDEX_KEY, JSON.stringify(finalIds)); } catch {}
        }
      }

    } catch (err) {
      console.error('Error refreshing campaign list:', err);
    }

    list.sort((a, b) => (b.eventSeq || 0) - (a.eventSeq || 0));
    this.campaigns.set(list);
    return list;
  }

  getCampaign(id: string): CampaignSnapshot | null {
    if (!id || id === 'undefined' || id === 'null') return null;
    const cleanId = decodeURIComponent(String(id || '')).trim();
    if (!cleanId || cleanId === 'undefined' || cleanId === 'null') return null;

    // 1. In-memory hot cache lookup
    if (this.inMemoryCampaigns.has(cleanId)) {
      const mem = this.inMemoryCampaigns.get(cleanId)!;
      if (mem) return mem;
    }

    // 2. Direct prefix lookup
    let raw = localStorage.getItem(this.STORAGE_PREFIX + cleanId);
    
    // 3. Direct key lookup without prefix (in case ID was stored directly as key)
    if (!raw) {
      raw = localStorage.getItem(cleanId);
    }

    // 4. If raw exists, parse it
    if (raw) {
      const parsed = this.safeParseJson<CampaignSnapshot>(raw);
      if (parsed && typeof parsed === 'object') {
        parsed.id = parsed.id || cleanId;
        parsed.narratives = Array.isArray(parsed.narratives) ? parsed.narratives : [];
        parsed.missions = Array.isArray(parsed.missions) ? parsed.missions : [];
        parsed.codexEntries = Array.isArray(parsed.codexEntries) ? parsed.codexEntries : [];
        this.setInMemoryCampaign(cleanId, parsed);
        return parsed;
      }
    }

    // 5. Scan in-memory list or refresh list
    const currentList = this.campaigns().length > 0 ? this.campaigns() : this.refreshList();
    const foundInList = currentList.find(c => 
      c.id === cleanId || 
      c.id === id || 
      (c.id && c.id.toLowerCase() === cleanId.toLowerCase())
    );
    if (foundInList) {
      this.setInMemoryCampaign(cleanId, foundInList);
      return foundInList;
    }

    // 6. Scan all localStorage keys for partial match
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && (key.startsWith(this.STORAGE_PREFIX) || key.includes('campaign'))) {
        const potentialId = key.replace(this.STORAGE_PREFIX, '');
        if (potentialId && potentialId !== 'undefined' && potentialId !== 'null') {
          if (key.includes(cleanId) || cleanId.includes(potentialId)) {
            const itemRaw = localStorage.getItem(key);
            const parsed = this.safeParseJson<CampaignSnapshot>(itemRaw);
            if (parsed && typeof parsed === 'object') {
              parsed.id = parsed.id || cleanId;
              parsed.narratives = Array.isArray(parsed.narratives) ? parsed.narratives : [];
              parsed.missions = Array.isArray(parsed.missions) ? parsed.missions : [];
              parsed.codexEntries = Array.isArray(parsed.codexEntries) ? parsed.codexEntries : [];
              this.setInMemoryCampaign(cleanId, parsed);
              return parsed;
            }
          }
        }
      }
    }

    return null;
  }

  saveCampaign(campaign: CampaignSnapshot) {
    if (!campaign || !campaign.id || campaign.id === 'undefined' || campaign.id === 'null') return;
    const cleanId = String(campaign.id).trim();
    campaign.id = cleanId;

    // Generate Tier-2 Episodic Summaries for cumulative narrative history
    this.generateEpisodicSummariesIfNeeded(campaign);

    // 1. Hot in-memory cache update
    this.setInMemoryCampaign(cleanId, campaign);

    // 2. Async IndexedDB storage (unlimited client quota)
    this.indexedDbStorage.saveCampaign(campaign).catch((err) => {
      console.warn('[StoryMemoryService] Error saving campaign to IndexedDB:', err);
    });

    // 3. Incrementally index campaign narrative into local vector index in background
    this.vectorMemoryIndex.indexCampaignNarrative(campaign).catch((err) => {
      console.warn('[StoryMemoryService] Error indexing campaign narrative vectors:', err);
    });

    // 4. Fallback localStorage persistence
    try {
      localStorage.setItem(this.STORAGE_PREFIX + cleanId, JSON.stringify(campaign));

      const rawIndex = localStorage.getItem(this.INDEX_KEY);
      const parsedIds = this.safeParseJson<string[]>(rawIndex);
      const ids: string[] = Array.isArray(parsedIds) ? parsedIds : [];

      if (!ids.includes(cleanId)) {
        ids.push(cleanId);
        localStorage.setItem(this.INDEX_KEY, JSON.stringify(ids));
      }

      this.saveTurnSnapshot(campaign);
      this.refreshList();
    } catch (err: any) {
      console.warn('[StoryMemoryService] localStorage quota exceeded, pruning old localStorage keys...', err);
      this.pruneOldStorageData();
      try {
        localStorage.setItem(this.STORAGE_PREFIX + cleanId, JSON.stringify(campaign));
        this.saveTurnSnapshot(campaign);
        this.refreshList();
      } catch (retryErr) {
        console.warn('[StoryMemoryService] Kept campaign in IndexedDB & Memory only.');
        this.refreshList();
      }
    }
  }

  deleteCampaign(id: string) {
    if (!id || String(id) === 'undefined' || String(id) === 'null') return;
    const normalizedId = String(id).trim();
    this.inMemoryCampaigns.delete(normalizedId);

    // Delete from IndexedDB and local vector memory index
    this.indexedDbStorage.deleteCampaign(normalizedId).catch((err) => {
      console.warn('[StoryMemoryService] Error deleting campaign from IndexedDB:', err);
    });
    this.vectorMemoryIndex.clearCampaignVectors(normalizedId).catch((err) => {
      console.warn('[StoryMemoryService] Error clearing campaign vectors:', err);
    });
    
    try {
      localStorage.removeItem(this.STORAGE_PREFIX + normalizedId);
      localStorage.removeItem(this.MEMORY_PREFIX + normalizedId);
      localStorage.removeItem(this.TURN_HISTORY_PREFIX + normalizedId);
      
      // Also clear entity graph and audit data
      localStorage.removeItem('it.entity-graph.v1.campaign.' + normalizedId);
      localStorage.removeItem('it.entity-audit.v1.campaign.' + normalizedId);

      const rawIndex = localStorage.getItem(this.INDEX_KEY);
      const parsedIds = this.safeParseJson<string[]>(rawIndex);
      let ids: string[] = Array.isArray(parsedIds) ? parsedIds : [];

      ids = ids.map(i => String(i || '').trim()).filter((i) => i && i !== normalizedId && i !== 'undefined' && i !== 'null');
      localStorage.setItem(this.INDEX_KEY, JSON.stringify(ids));

      this.refreshList();
    } catch (err) {
      console.error('Error deleting campaign:', err);
    }
  }

  getTurnHistory(campaignId: string): CampaignSnapshot[] {
    if (!campaignId || campaignId === 'undefined' || campaignId === 'null') return [];
    const raw = localStorage.getItem(this.TURN_HISTORY_PREFIX + campaignId);
    const parsed = this.safeParseJson<CampaignSnapshot[]>(raw);
    return Array.isArray(parsed) ? parsed : [];
  }

  saveTurnSnapshot(campaign: CampaignSnapshot): void {
    if (!campaign || !campaign.id || !campaign.eventSeq) return;
    try {
      const history = this.getTurnHistory(campaign.id);
      const existingIndex = history.findIndex((item) => item.eventSeq === campaign.eventSeq);
      const cloned = JSON.parse(JSON.stringify(campaign));
      if (existingIndex >= 0) {
        history[existingIndex] = cloned;
      } else {
        history.push(cloned);
      }
      history.sort((a, b) => a.eventSeq - b.eventSeq);
      const trimmed = history.slice(-10);
      localStorage.setItem(this.TURN_HISTORY_PREFIX + campaign.id, JSON.stringify(trimmed));
    } catch {
      // ignore
    }
  }

  rewindCampaignTurn(campaignId: string): CampaignSnapshot | null {
    if (!campaignId) return null;
    const current = this.getCampaign(campaignId);
    if (!current || current.eventSeq <= 1) return null;

    const targetSeq = current.eventSeq - 1;
    const history = this.getTurnHistory(campaignId);
    let targetSnapshot = history.find((snap) => snap.eventSeq === targetSeq);

    if (!targetSnapshot) {
      const cloned = JSON.parse(JSON.stringify(current)) as CampaignSnapshot;
      cloned.eventSeq = targetSeq;
      if (cloned.sidebar) {
        cloned.sidebar.eventSeq = targetSeq;
      }
      if (Array.isArray(cloned.narratives) && cloned.narratives.length > 1) {
        cloned.narratives.pop();
      }
      targetSnapshot = cloned;
    } else {
      targetSnapshot = JSON.parse(JSON.stringify(targetSnapshot));
    }

    const prunedHistory = history.filter((snap) => snap.eventSeq <= targetSeq);
    try {
      localStorage.setItem(this.TURN_HISTORY_PREFIX + campaignId, JSON.stringify(prunedHistory));
    } catch {
      // ignore
    }

    this.saveCampaign(targetSnapshot);
    return targetSnapshot;
  }

  resetCampaignToFirstTurn(campaignId: string): CampaignSnapshot | null {
    if (!campaignId) return null;
    const current = this.getCampaign(campaignId);
    if (!current || current.eventSeq <= 1) return null;

    const history = this.getTurnHistory(campaignId);
    let snapshot1 = history.find((snap) => snap.eventSeq === 1);

    if (!snapshot1) {
      const cloned = JSON.parse(JSON.stringify(current)) as CampaignSnapshot;
      cloned.eventSeq = 1;
      if (cloned.sidebar) {
        cloned.sidebar.eventSeq = 1;
      }
      if (Array.isArray(cloned.narratives) && cloned.narratives.length > 0) {
        cloned.narratives = [cloned.narratives[0]];
      }
      snapshot1 = cloned;
    } else {
      snapshot1 = JSON.parse(JSON.stringify(snapshot1));
    }

    const prunedHistory = history.filter((snap) => snap.eventSeq <= 1);
    try {
      localStorage.setItem(this.TURN_HISTORY_PREFIX + campaignId, JSON.stringify(prunedHistory));
    } catch {
      // ignore
    }

    this.saveCampaign(snapshot1);
    return snapshot1;
  }

  exportCampaignJson(campaign: CampaignSnapshot) {
    if (!campaign || !campaign.id) return;
    const memoryStore = this.getMemoryStore(campaign.id);

    const savePayload = {
      format: 'infinite-terror-save',
      schemaVersion: 3,
      exportedAt: new Date().toISOString(),
      appVersion: '2.6.0',
      campaignSeed: {
        name: campaign.name,
        createdAt: campaign.narratives?.[0]?.createdAt || new Date().toISOString(),
      },
      campaign: {
        id: campaign.id,
        name: campaign.name,
        status: campaign.status,
        eventSeq: campaign.eventSeq,
        isHellMode: campaign.isHellMode,
        ragStrategy: campaign.ragStrategy,
      },
      npcs: campaign.npcs || [],
      missions: campaign.missions || [],
      skills: (campaign as any).skills || [],
      codexEntries: campaign.codexEntries || [],
      narratives: campaign.narratives || [],
      narrativeEntries: campaign.narratives || [],
      sidebarSnapshot: campaign.sidebar,
      runtimeState: campaign.sidebar,
      threatEvaluation: campaign.threatEvaluation,
      movieWorldBudget: campaign.movieWorldBudget,
      episodicSummaries: campaign.episodicSummaries || [],
      tacticalMap: campaign.tacticalMap,
      narrativeBeatsHistory: campaign.narrativeBeatsHistory || [],
      characterSetup: (campaign as any).characterSetup,
      worldId: campaign.worldId,
      selectedMovieWorld: campaign.selectedMovieWorld,
      worldRagChunks: campaign.worldRagChunks || [],
      memoryStore: memoryStore,
    };

    const blob = new Blob([JSON.stringify(savePayload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `infinite-terror-save-${campaign.id}-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  /**
   * Imports and reconstructs a CampaignSnapshot from JSON, providing backward compatibility
   * for Schema v1/v2, recovering missing NPCs, restoring relationship meters, and preventing
   * DV-UNKNOWN-MISSION validation errors.
   */
  importCampaignJson(parsed: any): CampaignSnapshot {
    if (!parsed || (parsed.format !== 'infinite-terror-save' && !parsed.campaign && !parsed.sidebarSnapshot)) {
      throw new Error('File JSON không đúng định dạng Saved Campaign.');
    }

    const campaignId = parsed.campaign?.id || parsed.id || `cmp-${Math.random().toString(36).slice(2, 10)}`;
    const eventSeq = Number(parsed.campaign?.eventSeq || parsed.eventSeq || parsed.sidebarSnapshot?.eventSeq || parsed.runtimeState?.eventSeq || 1);

    // 1. Recover Missions
    let restoredMissions: MissionCard[] = [];
    if (Array.isArray(parsed.missions) && parsed.missions.length > 0) {
      restoredMissions = parsed.missions;
    } else if (Array.isArray(parsed.campaign?.missions) && parsed.campaign.missions.length > 0) {
      restoredMissions = parsed.campaign.missions;
    } else if (Array.isArray(parsed.memoryStore?.missionHistory) && parsed.memoryStore.missionHistory.length > 0) {
      restoredMissions = parsed.memoryStore.missionHistory.map((m: any, idx: number) => ({
        id: m.missionId || `mission_recovered_${idx + 1}`,
        title: m.title || 'Nhiệm vụ phục hồi',
        description: m.description || m.outcome || 'Nhiệm vụ được phục hồi từ nhật ký ký ức.',
        goal: m.goal || m.description || 'Hoàn thành mục tiêu kịch bản.',
        reward: m.reward || '1.000 điểm thưởng',
        status: m.status || 'active',
        isMainMission: idx === 0,
        progressPercentage: m.progressPercentage ?? (m.status === 'completed' ? 100 : 30),
      }));
    }

    // CRITICAL FALLBACK AGAINST "DV-UNKNOWN-MISSION":
    // If missions array is completely empty, inspect narratives and sceneContext to auto-reconstruct
    // the canonical active mission so the player is never blocked by DV-UNKNOWN-MISSION!
    if (restoredMissions.length === 0) {
      const scenePlace = String(parsed.sidebarSnapshot?.sceneContext?.place || parsed.runtimeState?.sceneContext?.place || '').toLowerCase();
      const sceneLocation = String(parsed.sidebarSnapshot?.sceneContext?.locationLabel || parsed.runtimeState?.sceneContext?.locationLabel || '').toLowerCase();
      const narrativeSnippets = (Array.isArray(parsed.narratives || parsed.narrativeEntries) ? (parsed.narratives || parsed.narrativeEntries) : [])
        .map((n: any) => n?.narrative || '')
        .join(' ')
        .toLowerCase();

      if (scenePlace.includes('hive') || sceneLocation.includes('hive') || narrativeSnippets.includes('the hive') || narrativeSnippets.includes('red queen')) {
        restoredMissions.push({
          id: 'mission_sinh_ton_the_hive',
          title: 'Sống sót qua thảm họa The Hive',
          description: 'Cùng tiểu đội lính đánh thuê Umbrella vượt qua hệ thống phòng ngự ngầm, bầy zombie và đàn Licker để thoát ra ngoài trước khi cơ sở bị phong tỏa vĩnh viễn.',
          goal: 'Sống sót và đến được toa tàu điện ngầm trước khi hết thời gian đếm ngược.',
          reward: '1.000 điểm thưởng',
          failurePenalty: 'Xóa sổ / Tử vong',
          isMainMission: true,
          status: 'active',
          deadline: '03:00:00',
          difficulty: 'Cấp B',
          progressPercentage: Math.min(90, Math.max(10, eventSeq * 10)),
        });
      } else {
        restoredMissions.push({
          id: `mission_main_world_${eventSeq}`,
          title: 'Nhiệm vụ sinh tồn thế giới phim',
          description: 'Hoàn thành yêu cầu của Chủ Thần và sống sót đến thời điểm rút lui.',
          goal: 'Sống sót và hoàn thành mục tiêu kịch bản chính.',
          reward: '1.000 điểm thưởng',
          failurePenalty: 'Khấu trừ 1.000 điểm thưởng',
          isMainMission: true,
          status: 'active',
          progressPercentage: 10,
        });
      }
    }

    // 2. Recover NPCs
    let restoredNpcs: NPCModel[] = [];
    if (Array.isArray(parsed.npcs) && parsed.npcs.length > 0) {
      restoredNpcs = parsed.npcs;
    } else if (Array.isArray(parsed.campaign?.npcs) && parsed.campaign.npcs.length > 0) {
      restoredNpcs = parsed.campaign.npcs;
    } else if (Array.isArray(parsed.runtimeState?.npcs) && parsed.runtimeState.npcs.length > 0) {
      restoredNpcs = parsed.runtimeState.npcs;
    }

    // Detect current world context for native NPC world integrity
    const currentWorld = String(
      parsed.movieWorldBudget?.worldName ||
      parsed.sidebarSnapshot?.sceneContext?.locationLabel ||
      parsed.campaign?.movieWorldBudget?.worldName ||
      parsed.name ||
      ''
    ).trim();

    const isGodSpace = (
      currentWorld.toLowerCase().includes('không gian chủ thần') ||
      currentWorld.toLowerCase().includes('god space') ||
      currentWorld.toLowerCase().includes('quảng trường chủ thần')
    );

    // Normalize each NPC to preserve ID, status, and relationship
    restoredNpcs = restoredNpcs.map((npc: any, index: number) => {
      const isSquad = isSamsaraTeamNPC(npc) || (npc.npcId && String(npc.npcId).startsWith('squad_'));
      const fallbackId = isSquad ? `squad_${index + 1}` : `world_1_${index + 1}`;
      const npcId = npc.npcId || npc.id || fallbackId;
      const rawStatus = String(npc.status || '').toLowerCase().trim();
      const isDeceased = isNpcDeceased(rawStatus);
      const originWorld = npc.originWorld || npc.worldName || (isSquad ? undefined : (currentWorld || 'The Hive - Resident Evil 1'));

      let finalStatus: NpcStatus = 'active';
      if (isDeceased) {
        finalStatus = 'deceased';
      } else if (!isSquad) {
        // Native NPC: check if player already left that world or is in God Space, or status was already archived/inactive
        const isPastOrDifferentWorld = isGodSpace || (currentWorld && originWorld && !currentWorld.toLowerCase().includes(originWorld.toLowerCase()) && !originWorld.toLowerCase().includes(currentWorld.toLowerCase()));
        if (isPastOrDifferentWorld || rawStatus === 'archived' || rawStatus === 'inactive') {
          finalStatus = 'archived';
        } else if (rawStatus === 'injured') {
          finalStatus = 'injured';
        } else if (rawStatus === 'separated') {
          finalStatus = 'separated';
        } else {
          finalStatus = 'active';
        }
      } else {
        finalStatus = normalizeNpcStatus(rawStatus);
      }

      const affection = Number(npc.relationship?.affection ?? npc.affection ?? 50);
      const trust = Number(npc.relationship?.trust ?? npc.trust ?? 50);
      const respect = Number(npc.relationship?.respect ?? npc.respect ?? 50);
      const familiarity = Number(npc.relationship?.familiarity ?? npc.familiarity ?? 40);
      const resentment = Number(npc.relationship?.resentment ?? npc.resentment ?? 0);
      const attraction = Number(npc.relationship?.attraction ?? npc.attraction ?? 30);

      return {
        ...npc,
        id: npcId,
        npcId: npcId,
        npcName: npc.npcName || `Nhân vật ${index + 1}`,
        npcType: npc.npcType || (isSquad ? 'squad_teammate' : 'native_npc'),
        category: npc.category || (isSquad ? 'SamsaraTeamNPC' : 'ScenarioNPC'),
        status: finalStatus,
        worldName: originWorld,
        originWorld: originWorld,
        skills: Array.isArray(npc.skills) ? npc.skills : [],
        description: npc.description || npc.lastActionSummary || 'Nhân vật được phục hồi.',
        psychologicalState: finalStatus === 'archived'
          ? 'Ở lại thế giới phim trước (Đã lưu trữ)'
          : (npc.psychologicalState || (isDeceased ? 'Đã tử vong' : 'Tỉnh táo')),
        lastActionSummary: finalStatus === 'archived'
          ? (npc.lastActionSummary || 'Ở lại thế giới phim trước. Toàn bộ tương tác và thiện cảm được bảo lưu.')
          : npc.lastActionSummary,
        trust: trust,
        affection: affection,
        relationship: {
          affection,
          trust,
          respect,
          familiarity,
          resentment,
          attraction,
          ...(npc.relationship || {}),
        },
        behaviorState: npc.behaviorState || 'IDLE_OBSERVING',
        presentInScene: finalStatus === 'archived' || isDeceased ? false : (npc.presentInScene ?? true),
      };
    });

    // If still empty, reconstruct canonical starter squad NPCs from memoryStore relationships or defaults
    if (restoredNpcs.length === 0) {
      const rels = parsed.memoryStore?.characterRelationships;
      if (Array.isArray(rels) && rels.length > 0) {
        restoredNpcs = rels.map((r: any, idx: number) => ({
          id: `squad_${idx + 1}`,
          npcId: `squad_${idx + 1}`,
          npcName: r.characterName || `Đồng đội ${idx + 1}`,
          npcType: 'squad_teammate',
          category: 'SamsaraTeamNPC',
          status: 'active',
          description: r.lastInteractionContext || 'Đồng đội luân hồi phục hồi từ ký ức.',
          skills: ['Chiến đấu sinh tồn'],
          trust: Number(r.trustLevel || 50),
          affection: Number(r.affectionLevel || 50),
          relationship: {
            affection: Number(r.affectionLevel || 50),
            trust: Number(r.trustLevel || 50),
            respect: 50,
            familiarity: 50,
            resentment: 0,
            attraction: 30,
          },
          behaviorState: 'IDLE_OBSERVING',
          presentInScene: true,
        }));
      } else {
        // Canonical beginner squad teammates for Samsara Team
        restoredNpcs = [
          {
            id: 'squad_1',
            npcId: 'squad_1',
            npcName: 'Trương Kiệt',
            npcType: 'squad_teammate',
            category: 'SamsaraTeamNPC',
            archetype: 'Cựu binh luân hồi',
            status: 'active',
            description: 'Cựu binh dày dạn kinh nghiệm, sở hữu khẩu Desert Eagle vô hạn đạn.',
            skills: ['Xạ kích chuẩn xác', 'Tâm lý chiến'],
            trust: 60,
            affection: 50,
            relationship: { affection: 50, trust: 60, respect: 65, familiarity: 55, resentment: 0, attraction: 20 },
            behaviorState: 'IDLE_OBSERVING',
            presentInScene: true,
          },
          {
            id: 'squad_2',
            npcId: 'squad_2',
            npcName: 'Chiêm Lam',
            npcType: 'squad_teammate',
            category: 'SamsaraTeamNPC',
            archetype: 'Tác chiến hỗ trợ & Tinh thần',
            status: 'active',
            description: 'Cô gái thông minh, nhạy bén, khả năng phân tích tâm lý tốt.',
            skills: ['Phân tích tâm lý', 'Sơ cứu dã chiến'],
            trust: 55,
            affection: 60,
            relationship: { affection: 60, trust: 55, respect: 50, familiarity: 60, resentment: 0, attraction: 40 },
            behaviorState: 'IDLE_OBSERVING',
            presentInScene: true,
          },
        ];
      }
    }

    // 3. Assemble and return full CampaignSnapshot
    const restoredCampaign: CampaignSnapshot = {
      id: campaignId,
      name: parsed.campaign?.name || parsed.name || 'Chiến dịch phục hồi',
      worldId: parsed.worldId || parsed.campaign?.worldId,
      status: parsed.campaign?.status || parsed.status || 'active',
      isHellMode: parsed.campaign?.isHellMode || parsed.isHellMode || false,
      threatEvaluation: parsed.threatEvaluation,
      movieWorldBudget: parsed.movieWorldBudget,
      selectedMovieWorld: parsed.selectedMovieWorld || parsed.campaign?.selectedMovieWorld,
      worldRagChunks: Array.isArray(parsed.worldRagChunks) ? parsed.worldRagChunks : (Array.isArray(parsed.campaign?.worldRagChunks) ? parsed.campaign.worldRagChunks : undefined),
      eventSeq: eventSeq,
      sidebar: parsed.sidebarSnapshot || parsed.runtimeState,
      narratives: parsed.narratives || parsed.narrativeEntries || [],
      missions: restoredMissions,
      codexEntries: parsed.codexEntries || [],
      npcs: restoredNpcs,
      episodicSummaries: parsed.episodicSummaries || [],
      tacticalMap: parsed.tacticalMap,
      narrativeBeatsHistory: parsed.narrativeBeatsHistory || [],
    };

    if (parsed.memoryStore) {
      this.saveMemoryStore(parsed.memoryStore);
    }

    return restoredCampaign;
  }

  // --- STRUCTURED STORY MEMORY SYSTEM ---

  getMemoryStore(campaignId: string): CampaignMemoryStore {
    const fallback: CampaignMemoryStore = {
      campaignId: campaignId || 'default',
      permanentFacts: [],
      characterRelationships: [],
      unresolvedThreads: [],
      worldChanges: [],
      missionHistory: [],
      recentSceneSummary: null,
      lastSummarizedSeq: 0,
      totalRawTurnsSinceSummary: 0,
    };

    if (!campaignId || campaignId === 'undefined' || campaignId === 'null') return fallback;

    const raw = localStorage.getItem(this.MEMORY_PREFIX + campaignId);
    const parsed = this.safeParseJson<any>(raw);
    if (parsed && typeof parsed === 'object') {
      return {
        ...fallback,
        ...parsed,
        permanentFacts: Array.isArray(parsed.permanentFacts) ? parsed.permanentFacts : [],
        characterRelationships: Array.isArray(parsed.characterRelationships) ? parsed.characterRelationships : [],
        unresolvedThreads: Array.isArray(parsed.unresolvedThreads) ? parsed.unresolvedThreads : [],
        worldChanges: Array.isArray(parsed.worldChanges) ? parsed.worldChanges : [],
        missionHistory: Array.isArray(parsed.missionHistory) ? parsed.missionHistory : [],
      };
    }
    return fallback;
  }

  saveMemoryStore(store: CampaignMemoryStore): void {
    if (!store || !store.campaignId || store.campaignId === 'undefined' || store.campaignId === 'null') return;
    try {
      localStorage.setItem(this.MEMORY_PREFIX + store.campaignId, JSON.stringify(store));
    } catch {
      // ignore
    }
  }

  /**
   * Evaluates if we need to produce a structured summary batch.
   * Debounced & batched: only when unsummarized turns >= 5 or total history tokens > 2500.
   */
  shouldSummarize(campaign: CampaignSnapshot): boolean {
    if (!campaign || !campaign.narratives || campaign.narratives.length === 0) return false;
    const store = this.getMemoryStore(campaign.id);
    const unsummarizedCount = campaign.eventSeq - store.lastSummarizedSeq;
    if (unsummarizedCount >= 5) return true;

    // Check if total unsummarized narrative tokens exceed threshold
    const recentNarratives = campaign.narratives.filter((n) => n.eventSeq > store.lastSummarizedSeq);
    const totalTokens = recentNarratives.reduce(
      (sum, n) => sum + this.tokenBudgetService.estimateTokens(n.narrative),
      0
    );

    return totalTokens > 2000;
  }

  /**
   * Ingests recent turns into structured memory records with factual certainty tagging.
   */
  summarizeTurnsLocally(campaign: CampaignSnapshot): CampaignMemoryStore {
    const store = this.getMemoryStore(campaign.id);
    const narratives = campaign.narratives || [];
    const unsummarized = narratives.filter((n) => n.eventSeq > store.lastSummarizedSeq);

    if (unsummarized.length === 0) return store;

    const startSeq = unsummarized[0].eventSeq;
    const endSeq = unsummarized[unsummarized.length - 1].eventSeq;
    const now = new Date().toISOString();
    const worldCodex = (campaign.codexEntries || []).find((e) => e.kind === 'world' || e.kind === 'location');
    const location = campaign.sidebar?.sceneContext?.locationLabel || worldCodex?.name || 'Bối cảnh Phim';
    const worldId = worldCodex?.id || campaign.id || 'global';

    // 1. Create a scene summary
    const sceneSummaryText = unsummarized
      .map((n) => `[Sự kiện #${n.eventSeq}] Hành động: ${String(n.playerAction || '').slice(0, 100)}... -> Diễn biến chính: ${String(n.narrative || '').slice(0, 150)}...`)
      .join('\n');

    const sceneSummaryRecord: StructuredMemoryRecord = {
      id: `mem-summary-${startSeq}-${endSeq}`,
      type: 'recent_scene_summary',
      title: `Tóm tắt bối cảnh lượt ${startSeq} -> ${endSeq}`,
      content: sceneSummaryText,
      certainty: 'confirmed',
      relatedEntities: [campaign.sidebar?.character?.name || campaign.name, location],
      relatedMissions: (campaign.missions || []).map((m) => m.id),
      relatedLocations: [location],
      worldId,
      sourceTurnRange: { startSeq, endSeq },
      createdAt: now,
      updatedAt: now,
      tokenEstimate: this.tokenBudgetService.estimateTokens(sceneSummaryText),
    };

    // 2. Extract notable facts / relationships from active missions and codex
    const newPermanentFacts: StructuredMemoryRecord[] = [];
    const completedMissions = (campaign.missions || []).filter((m) => m.status === 'completed');
    for (const m of completedMissions) {
      const factId = `mem-mission-${m.id}`;
      if (!store.permanentFacts.some((f) => f.id === factId)) {
        const content = `Đã hoàn thành nhiệm vụ "${m.title}": ${m.goal}. Phần thưởng đã nhận: ${m.reward}.`;
        newPermanentFacts.push({
          id: factId,
          type: 'permanent_fact',
          title: `Hoàn thành: ${m.title}`,
          content,
          certainty: 'confirmed',
          relatedEntities: [m.title],
          relatedMissions: [m.id],
          relatedLocations: [location],
          worldId,
          sourceTurnRange: { startSeq, endSeq },
          createdAt: now,
          updatedAt: now,
          tokenEstimate: this.tokenBudgetService.estimateTokens(content),
        });
      }
    }

    const updatedStore: CampaignMemoryStore = {
      ...store,
      permanentFacts: [...store.permanentFacts, ...newPermanentFacts],
      recentSceneSummary: sceneSummaryRecord,
      lastSummarizedSeq: endSeq,
      totalRawTurnsSinceSummary: 0,
    };

    this.saveMemoryStore(updatedStore);
    return updatedStore;
  }

  /**
   * Retrieves relevant memory records matching current query context.
   */
  queryMemories(query: MemoryQuery): StructuredMemoryRecord[] {
    const store = this.getMemoryStore(query.worldId || 'default');
    const allRecords: StructuredMemoryRecord[] = [
      ...store.permanentFacts,
      ...store.characterRelationships,
      ...store.unresolvedThreads,
      ...store.worldChanges,
      ...store.missionHistory,
      ...(store.recentSceneSummary ? [store.recentSceneSummary] : []),
    ];

    const actionLower = (query.actionText || '').toLowerCase();
    const entitySet = new Set((query.entities || []).map((e) => e.toLowerCase()));
    const missionSet = new Set((query.missionIds || []).map((m) => m.toLowerCase()));
    const locLower = (query.location || '').toLowerCase();

    for (const rec of allRecords) {
      let score = 0;

      // Match entities
      for (const ent of rec.relatedEntities) {
        if (entitySet.has(ent.toLowerCase()) || actionLower.includes(ent.toLowerCase())) {
          score += 3.0;
        }
      }

      // Match missions
      for (const mId of rec.relatedMissions) {
        if (missionSet.has(mId.toLowerCase())) {
          score += 2.5;
        }
      }

      // Match location
      for (const loc of rec.relatedLocations) {
        if (loc.toLowerCase().includes(locLower) || locLower.includes(loc.toLowerCase())) {
          score += 1.5;
        }
      }

      // Certainty weight: confirmed facts get higher base score
      if (rec.certainty === 'confirmed') score += 1.0;
      else if (rec.certainty === 'rumor_uncertain') score += 0.5;

      rec.relevanceScore = score;
    }

    // Filter and sort
    const maxRecords = query.maxRecords ?? 5;
    const tokenBudget = query.tokenBudget ?? 600;

    const sorted = allRecords
      .filter((r) => (r.relevanceScore || 0) > 0 || r.type === 'recent_scene_summary')
      .sort((a, b) => (b.relevanceScore || 0) - (a.relevanceScore || 0));

    const selected: StructuredMemoryRecord[] = [];
    let currentTokens = 0;

    for (const item of sorted) {
      const tokens = item.tokenEstimate || this.tokenBudgetService.estimateTokens(item.content);
      if (selected.length < maxRecords && currentTokens + tokens <= tokenBudget) {
        selected.push(item);
        currentTokens += tokens;
      }
    }

    return selected;
  }
}
