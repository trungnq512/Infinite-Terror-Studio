import { Injectable, inject, signal } from '@angular/core';
import { CampaignSnapshot, NarrativeEntry, EpisodicSummaryChunk } from '../../../types';
import {
  CampaignMemoryStore,
  MemoryFactCertainty,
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
      schemaVersion: 2,
      exportedAt: new Date().toISOString(),
      appVersion: '2.0.0',
      campaignSeed: {
        name: campaign.name,
        createdAt: campaign.narratives?.[0]?.createdAt || new Date().toISOString(),
      },
      campaign: {
        id: campaign.id,
        name: campaign.name,
        status: campaign.status,
        eventSeq: campaign.eventSeq,
      },
      runtimeState: campaign.sidebar,
      narrativeEntries: campaign.narratives || [],
      codexEntries: campaign.codexEntries || [],
      sidebarSnapshot: campaign.sidebar,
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
