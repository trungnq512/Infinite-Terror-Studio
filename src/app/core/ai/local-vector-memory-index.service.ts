import { Injectable, inject, signal } from '@angular/core';
import { CampaignSnapshot, NarrativeEntry, EpisodicSummaryChunk, CodexEntry } from '../../../types';
import {
  NarrativeVectorChunk,
  VectorMemoryQuery,
  ScoredVectorMemory,
} from '../models/narrative-vector.models';
import { IndexedDbStorageService } from '../services/indexed-db-storage.service';
import { EmbeddingIndexCoordinatorService } from './embedding-index-coordinator.service';
import { TokenBudgetService } from './token-budget.service';

@Injectable({
  providedIn: 'root',
})
export class LocalVectorMemoryIndexService {
  private indexedDb = inject(IndexedDbStorageService);
  private embeddingCoordinator = inject(EmbeddingIndexCoordinatorService);
  private tokenBudgetService = inject(TokenBudgetService);

  // In-memory cache for fast lookups per campaign
  private readonly memoryCache = new Map<string, NarrativeVectorChunk[]>();

  public isIndexing = signal<boolean>(false);
  public lastIndexedCount = signal<number>(0);

  /**
   * Preloads vector chunks for a campaign into memory cache.
   */
  async preloadCampaignVectors(campaignId: string): Promise<NarrativeVectorChunk[]> {
    if (!campaignId) return [];
    if (this.memoryCache.has(campaignId)) {
      return this.memoryCache.get(campaignId)!;
    }

    try {
      const stored = await this.indexedDb.getNarrativeVectorChunks(campaignId);
      this.memoryCache.set(campaignId, stored || []);
      return stored || [];
    } catch (err) {
      console.warn(`[LocalVectorMemoryIndexService] Failed to preload vectors for ${campaignId}:`, err);
      return [];
    }
  }

  /**
   * Incrementally indexes all narrative turns, episodic summaries, and milestones for a campaign.
   */
  async indexCampaignNarrative(campaign: CampaignSnapshot): Promise<number> {
    if (!campaign || !campaign.id) return 0;
    const campaignId = campaign.id;

    if (this.isIndexing()) {
      return 0;
    }
    this.isIndexing.set(true);

    try {
      const existing = await this.preloadCampaignVectors(campaignId);
      const existingMap = new Map<string, NarrativeVectorChunk>();
      for (const item of existing) {
        existingMap.set(item.id, item);
      }

      const candidateChunks: Omit<NarrativeVectorChunk, 'embedding'>[] = [];
      const now = new Date().toISOString();
      const narratives: NarrativeEntry[] = Array.isArray(campaign.narratives) ? campaign.narratives : [];
      const episodicSummaries: EpisodicSummaryChunk[] = Array.isArray(campaign.episodicSummaries)
        ? campaign.episodicSummaries
        : [];
      const codexEntries: CodexEntry[] = Array.isArray(campaign.codexEntries) ? campaign.codexEntries : [];

      // 1. Chunk past narrative turns
      for (const entry of narratives) {
        if (!entry || !entry.eventSeq) continue;
        const chunkId = `nvc_${campaignId}_turn_${entry.eventSeq}`;
        const rawAction = entry.playerAction || '';
        const rawProse = entry.narrative || '';
        const beats = entry.narrativeBeats || [];
        const entities = this.extractEntitiesFromTurn(entry, codexEntries);

        const textToEmbed = `[Lượt #${entry.eventSeq}] Hành động: ${rawAction}. Diễn biến: ${rawProse.slice(0, 350)}. ${beats.length > 0 ? 'Mốc sự kiện: ' + beats.join(', ') : ''}`;

        candidateChunks.push({
          id: chunkId,
          campaignId,
          eventSeq: entry.eventSeq,
          type: 'narrative_turn',
          title: `Lượt #${entry.eventSeq}: ${rawAction ? rawAction.slice(0, 40) : 'Hành động sinh tồn'}`,
          text: textToEmbed,
          entities,
          worldId: campaign.sidebar?.sceneContext?.locationLabel || 'global',
          location: campaign.sidebar?.sceneContext?.locationLabel,
          tokenEstimate: this.tokenBudgetService.estimateTokens(textToEmbed),
          createdAt: entry.createdAt || now,
          updatedAt: now,
        });
      }

      // 2. Chunk episodic summaries (Chapter arcs)
      for (const summary of episodicSummaries) {
        if (!summary || !summary.chapterIndex) continue;
        const chunkId = `nvc_${campaignId}_arc_${summary.chapterIndex}`;
        const summaryText = `${summary.title || ''}: ${summary.summary || ''} ${summary.keyMilestones ? summary.keyMilestones.join(', ') : ''}`;

        candidateChunks.push({
          id: chunkId,
          campaignId,
          eventSeq: summary.startEventSeq || 1,
          endEventSeq: summary.endEventSeq || summary.startEventSeq || 1,
          type: 'episodic_arc',
          title: summary.title || `Hồi ${summary.chapterIndex}`,
          text: summaryText,
          entities: summary.keyMilestones || [],
          worldId: campaignId,
          tokenEstimate: this.tokenBudgetService.estimateTokens(summaryText),
          createdAt: now,
          updatedAt: now,
        });
      }

      // 3. Chunk key permanent discoveries and facts
      for (const codex of codexEntries) {
        if (!codex || !codex.id || (codex.kind !== 'item' && codex.kind !== 'lore' && codex.kind !== 'skill')) continue;
        const chunkId = `nvc_${campaignId}_codex_${codex.id}`;
        const factText = `[Tri thức/Vật phẩm: ${codex.name} (${codex.kind})]: ${codex.description || ''}`;

        candidateChunks.push({
          id: chunkId,
          campaignId,
          eventSeq: 1,
          type: 'codex_discovery',
          title: `${codex.name} (${codex.kind})`,
          text: factText,
          entities: [codex.name],
          worldId: campaignId,
          tokenEstimate: this.tokenBudgetService.estimateTokens(factText),
          createdAt: now,
          updatedAt: now,
        });
      }

      // 4. Chunk persisted Movie World RAG lore (native NPCs, native items, full plot timeline)
      const worldRagChunks = Array.isArray(campaign.worldRagChunks) ? campaign.worldRagChunks : [];
      for (const wChunk of worldRagChunks) {
        if (!wChunk || !wChunk.id || !wChunk.text) continue;
        const chunkId = `nvc_${campaignId}_world_${wChunk.id}`;
        candidateChunks.push({
          id: chunkId,
          campaignId,
          eventSeq: 0,
          type: 'world_lore_rag',
          title: wChunk.title || 'World Lore',
          text: wChunk.text,
          entities: Array.isArray(wChunk.entities) ? wChunk.entities : [],
          worldId: wChunk.worldId || campaign.worldId || campaignId,
          location: campaign.sidebar?.sceneContext?.locationLabel,
          tokenEstimate: wChunk.tokenEstimate || this.tokenBudgetService.estimateTokens(wChunk.text),
          createdAt: wChunk.updatedAt || now,
          updatedAt: now,
        });
      }

      // Filter to only new or changed items
      const toEmbed: Omit<NarrativeVectorChunk, 'embedding'>[] = candidateChunks.filter((candidate) => {
        const cached = existingMap.get(candidate.id);
        return !cached || !cached.embedding || cached.text !== candidate.text;
      });

      if (toEmbed.length === 0) {
        this.lastIndexedCount.set(existing.length);
        return 0;
      }

      const newlyEmbedded: NarrativeVectorChunk[] = [];
      for (const chunk of toEmbed) {
        try {
          const embedding = await this.embeddingCoordinator.getLocalEmbedding(chunk.text);
          const fullChunk: NarrativeVectorChunk = {
            ...chunk,
            embedding,
          };
          newlyEmbedded.push(fullChunk);
          existingMap.set(chunk.id, fullChunk);
        } catch (err) {
          console.warn(`[LocalVectorMemoryIndexService] Failed to embed ${chunk.id}:`, err);
        }
      }

      if (newlyEmbedded.length > 0) {
        await this.indexedDb.saveNarrativeVectorChunksBatch(newlyEmbedded);
        const updatedList = Array.from(existingMap.values());
        this.memoryCache.set(campaignId, updatedList);
        this.lastIndexedCount.set(updatedList.length);
      }

      return newlyEmbedded.length;
    } finally {
      this.isIndexing.set(false);
    }
  }

  /**
   * Retrieves past narrative context matching the current query with semantic cosine similarity.
   * Prioritizes older narrative turns outside the sliding-window buffer to eliminate memory loss.
   */
  async retrieveRelevantNarrativeMemories(query: VectorMemoryQuery): Promise<ScoredVectorMemory[]> {
    if (!query || !query.campaignId) return [];
    const campaignId = query.campaignId;
    const topK = query.topK ?? 4;
    const minSimilarity = query.minSimilarity ?? 0.25;
    const tokenBudget = query.tokenBudget ?? 800;
    const activeWindowMinSeq = query.activeWindowMinSeq ?? 0;

    let vectorChunks = await this.preloadCampaignVectors(campaignId);
    if (!vectorChunks || vectorChunks.length === 0) {
      return [];
    }

    const queryText = (query.queryText || '').trim();
    if (!queryText) return [];

    let queryEmbedding: number[] = [];
    try {
      queryEmbedding = await this.embeddingCoordinator.getLocalEmbedding(queryText);
    } catch {
      queryEmbedding = this.embeddingCoordinator.computeDeterministicEmbedding(queryText);
    }

    const queryEntitiesNormalized = (query.entities || []).map((e) => this.normalizeText(e));
    const normalizedQueryText = this.normalizeText(queryText);

    const scored: ScoredVectorMemory[] = [];

    for (const chunk of vectorChunks) {
      if (!chunk.embedding || chunk.embedding.length === 0) continue;

      const similarity = this.embeddingCoordinator.cosineSimilarity(queryEmbedding, chunk.embedding);
      if (similarity < minSimilarity) continue;

      // Entity overlap score
      let entityBonus = 0;
      const chunkEntities = (chunk.entities || []).map((e) => this.normalizeText(e));
      for (const qEnt of queryEntitiesNormalized) {
        if (qEnt && chunkEntities.some((cEnt) => cEnt.includes(qEnt) || qEnt.includes(cEnt))) {
          entityBonus += 0.15;
        } else if (qEnt && normalizedQueryText.includes(qEnt)) {
          entityBonus += 0.05;
        }
      }

      const isOutsideSlidingWindow = activeWindowMinSeq > 0 ? chunk.eventSeq < activeWindowMinSeq : true;
      
      // Memory relevance weighting: bonus for turns outside sliding window that have high semantic relevance
      const outsideWindowBonus = isOutsideSlidingWindow ? 0.12 : 0;

      const combinedScore = similarity * 0.7 + Math.min(0.25, entityBonus) + outsideWindowBonus;

      scored.push({
        chunk,
        similarity: Math.round(similarity * 1000) / 1000,
        combinedScore: Math.round(combinedScore * 1000) / 1000,
        isOutsideSlidingWindow,
        reason: isOutsideSlidingWindow
          ? `Ký ức ngoài vùng trượt (Lượt #${chunk.eventSeq})`
          : `Ký ức gần (Lượt #${chunk.eventSeq})`,
      });
    }

    // Sort by combined score descending
    scored.sort((a, b) => b.combinedScore - a.combinedScore);

    // Apply token budgeting
    const selected: ScoredVectorMemory[] = [];
    let currentTokens = 0;

    for (const item of scored) {
      const tokens = item.chunk.tokenEstimate || 100;
      if (selected.length < topK && currentTokens + tokens <= tokenBudget) {
        selected.push(item);
        currentTokens += tokens;
      }
    }

    return selected;
  }

  /**
   * Synchronous query against currently cached memory vectors (if preloaded).
   */
  queryCachedMemoriesSync(query: VectorMemoryQuery): ScoredVectorMemory[] {
    const campaignId = query.campaignId;
    const chunks = this.memoryCache.get(campaignId) || [];
    if (chunks.length === 0 || !query.queryText) return [];

    const queryEmbedding = this.embeddingCoordinator.computeDeterministicEmbedding(query.queryText);
    const topK = query.topK ?? 4;
    const minSimilarity = query.minSimilarity ?? 0.22;
    const tokenBudget = query.tokenBudget ?? 800;
    const activeWindowMinSeq = query.activeWindowMinSeq ?? 0;

    const queryEntitiesNormalized = (query.entities || []).map((e) => this.normalizeText(e));

    const scored: ScoredVectorMemory[] = [];

    for (const chunk of chunks) {
      if (!chunk.embedding || chunk.embedding.length === 0) continue;
      const similarity = this.embeddingCoordinator.cosineSimilarity(queryEmbedding, chunk.embedding);
      if (similarity < minSimilarity) continue;

      let entityBonus = 0;
      const chunkEntities = (chunk.entities || []).map((e) => this.normalizeText(e));
      for (const qEnt of queryEntitiesNormalized) {
        if (qEnt && chunkEntities.some((cEnt) => cEnt.includes(qEnt) || qEnt.includes(cEnt))) {
          entityBonus += 0.15;
        }
      }

      const isOutsideSlidingWindow = activeWindowMinSeq > 0 ? chunk.eventSeq < activeWindowMinSeq : true;
      const outsideWindowBonus = isOutsideSlidingWindow ? 0.12 : 0;
      const combinedScore = similarity * 0.7 + Math.min(0.25, entityBonus) + outsideWindowBonus;

      scored.push({
        chunk,
        similarity: Math.round(similarity * 1000) / 1000,
        combinedScore: Math.round(combinedScore * 1000) / 1000,
        isOutsideSlidingWindow,
        reason: isOutsideSlidingWindow
          ? `Ký ức ngoài vùng trượt (Lượt #${chunk.eventSeq})`
          : `Ký ức gần (Lượt #${chunk.eventSeq})`,
      });
    }

    scored.sort((a, b) => b.combinedScore - a.combinedScore);

    const selected: ScoredVectorMemory[] = [];
    let currentTokens = 0;

    for (const item of scored) {
      const tokens = item.chunk.tokenEstimate || 100;
      if (selected.length < topK && currentTokens + tokens <= tokenBudget) {
        selected.push(item);
        currentTokens += tokens;
      }
    }

    return selected;
  }

  /**
   * Formats supplementary retrieved vector memories into a clean prompt block.
   */
  formatSupplementaryContext(memories: ScoredVectorMemory[]): string {
    if (!memories || memories.length === 0) {
      return '';
    }

    const lines: string[] = [
      '=== [TRUY XUẤT KÝ ỨC NGỮ NGHĨA NGOÀI VÙNG TRƯỢT (LOCAL VECTOR INDEX)] ===',
      'Các tình tiết then chốt từ quá khứ ngoài vùng trượt 4 lượt gần nhất có độ khớp ngữ nghĩa cao với hành động hiện tại:',
    ];

    memories.forEach((m, idx) => {
      lines.push(
        `--- [KÝ ỨC #${idx + 1}: ${m.chunk.title} (Độ khớp: ${Math.round(m.combinedScore * 100)}%)] ---\n${m.chunk.text}`
      );
    });

    lines.push('=== KẾT THÚC TRUY XUẤT KÝ ỨC NGỮ NGHĨA ===');
    return lines.join('\n\n');
  }

  /**
   * Deletes all vector chunks for a campaign.
   */
  async clearCampaignVectors(campaignId: string): Promise<void> {
    if (!campaignId) return;
    this.memoryCache.delete(campaignId);
    await this.indexedDb.deleteNarrativeVectorChunks(campaignId);
  }

  private extractEntitiesFromTurn(entry: NarrativeEntry, codexList: CodexEntry[]): string[] {
    const results = new Set<string>();
    const text = ((entry.playerAction || '') + ' ' + (entry.narrative || '')).toLowerCase();

    for (const c of codexList) {
      if (c && c.name && text.includes(c.name.toLowerCase())) {
        results.add(c.name);
      }
    }

    if (entry.narrativeBeats && Array.isArray(entry.narrativeBeats)) {
      entry.narrativeBeats.forEach((b) => results.add(b));
    }

    return Array.from(results);
  }

  private normalizeText(str: string): string {
    return (str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9\s]/g, ' ')
      .trim();
  }
}
