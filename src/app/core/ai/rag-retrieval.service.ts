import { Injectable, inject } from '@angular/core';
import { RagChunk, RetrievalQuery, ScoredRagChunk } from '../models/rag.models';
import { TokenBudgetService } from './token-budget.service';

@Injectable({
  providedIn: 'root',
})
export class RagRetrievalService {
  private tokenBudgetService = inject(TokenBudgetService);

  private readonly canonDatabase: RagChunk[] = [
    // --- GLOBAL CANON RULES ---
    {
      id: 'canon-lord-god-space-1',
      title: 'Quy tắc Không gian Chủ Thần & Điểm thưởng',
      text: 'Chủ Thần (Lord God) thưởng Điểm thưởng (Reward Points) và Chi tiết phụ tuyến cấp F -> D -> C -> B -> A -> S -> SS -> SSS khi hoàn thành nhiệm vụ hoặc tiêu diệt quái vật. 1000 điểm có thể đổi 1 ngày trở về thế giới thực. Nghiêm cấm tiết lộ bí mật Chủ Thần cho người ngoài thế giới phim (trừ 10 điểm thưởng mỗi câu).',
      type: 'canon_rule',
      tags: ['lord_god', 'rules', 'reward_points', 'side_plots'],
      entities: ['Chủ Thần', 'Lord God', 'Điểm thưởng', 'Chi tiết phụ tuyến'],
      worldId: 'global',
      priority: 10,
      isHardRule: true,
      tokenEstimate: 95,
      updatedAt: '2026-08-20T00:00:00Z',
    }
  ];

  private entityToChunksCache: Map<string, string[]> | null = null;
  private chunkConnectionsCache: Map<string, string[]> | null = null;
  private docsLoaded = false;
  private isLoadingDocs = false;

  constructor() {
    this.initializeFromDocs().catch(() => {});
  }

  async initializeFromDocs(): Promise<number> {
    if (this.docsLoaded) return 0;
    this.isLoadingDocs = true;
    try {
      const baseUrl = typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'http://localhost:3000';
      const res = await fetch(`${baseUrl}/api/initialized-docs`);
      if (!res.ok) {
        this.isLoadingDocs = false;
        return 0;
      }
      const data = await res.json();
      if (Array.isArray(data?.chunks)) {
        let count = 0;
        for (const chunk of data.chunks) {
          this.registerChunk(chunk);
          count++;
        }
        this.docsLoaded = true;
        console.log(`[RagRetrievalService] Loaded ${count} initialized base chunks from docs/`);
        return count;
      }
    } catch (err) {
      console.warn('[RagRetrievalService] Docs auto-load skipped:', err);
    } finally {
      this.isLoadingDocs = false;
    }
    return 0;
  }

  private rebuildGraphCache() {
    if (this.entityToChunksCache) return;
    this.entityToChunksCache = new Map();
    this.chunkConnectionsCache = new Map();

    const allChunks = this.getAllChunks();
    // Build map of entity -> chunk IDs
    for (const chunk of allChunks) {
      const entities = chunk.entities || [];
      for (const ent of entities) {
        const normEnt = this.normalize(ent);
        if (!this.entityToChunksCache.has(normEnt)) {
          this.entityToChunksCache.set(normEnt, []);
        }
        this.entityToChunksCache.get(normEnt)!.push(chunk.id);
      }
    }

    // Build map of chunk ID -> sibling chunk IDs sharing any entities or explicit graph edges (1 hop)
    for (const chunk of allChunks) {
      const entities = chunk.entities || [];
      const connected = new Set<string>();
      for (const ent of entities) {
        const normEnt = this.normalize(ent);
        const siblings = this.entityToChunksCache.get(normEnt) || [];
        for (const sibId of siblings) {
          if (sibId !== chunk.id) {
            connected.add(sibId);
          }
        }
      }
      if (chunk.graphEdges && Array.isArray(chunk.graphEdges)) {
        for (const edge of chunk.graphEdges) {
          if (edge.targetId && edge.targetId !== chunk.id) {
            connected.add(edge.targetId);
          }
        }
      }
      this.chunkConnectionsCache.set(chunk.id, Array.from(connected));
    }
  }

  traverseGraph(startEntities: string[], maxHops = 2, timeoutMs = 150): { traversedChunks: RagChunk[]; timeMs: number } {
    const startTime = Date.now();
    this.rebuildGraphCache();

    const traversedChunks = new Set<RagChunk>();
    const visitedChunks = new Set<string>();
    const allChunks = this.getAllChunks();

    // Find start nodes (chunks matching startEntities)
    let currentLevelChunkIds = new Set<string>();
    for (const ent of startEntities) {
      const normEnt = this.normalize(ent);
      const matches = this.entityToChunksCache?.get(normEnt) || [];
      for (const cid of matches) {
        currentLevelChunkIds.add(cid);
      }
    }

    // 2-hop BFS traversal
    let hops = 0;
    while (currentLevelChunkIds.size > 0 && hops < maxHops) {
      if (Date.now() - startTime > timeoutMs) {
        console.warn(`[Graph RAG] Traversal timeout at hop ${hops}`);
        break;
      }

      const nextLevelChunkIds = new Set<string>();
      for (const cid of currentLevelChunkIds) {
        if (visitedChunks.has(cid)) continue;
        visitedChunks.add(cid);

        const chunk = allChunks.find((c) => c.id === cid);
        if (chunk) {
          traversedChunks.add(chunk);
        }

        // Get neighbors
        const neighbors = this.chunkConnectionsCache?.get(cid) || [];
        for (const nid of neighbors) {
          if (!visitedChunks.has(nid)) {
            nextLevelChunkIds.add(nid);
          }
        }
      }
      currentLevelChunkIds = nextLevelChunkIds;
      hops++;
    }

    return {
      traversedChunks: Array.from(traversedChunks),
      timeMs: Date.now() - startTime
    };
  }

  getAllChunks(): RagChunk[] {
    return [...this.canonDatabase];
  }

  registerChunk(chunk: RagChunk): void {
    const existingIndex = this.canonDatabase.findIndex((c) => c.id === chunk.id);
    if (existingIndex >= 0) {
      this.canonDatabase[existingIndex] = chunk;
    } else {
      this.canonDatabase.push(chunk);
    }
    // Invalidate graph cache on new chunk registration
    this.entityToChunksCache = null;
    this.chunkConnectionsCache = null;
  }

  /**
   * Normalizes text for keyword search (removes diacritics and lowercases).
   */
  private normalize(str: string): string {
    return (str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /**
   * Hybrid retrieval ranking:
   * 1. Keyword overlap
   * 2. Recency / Active World score
   * 3. Entity matching
   * 4. Priority weighting (Canon rules > flavor)
   * 5. Deduplication
   */
  retrieve(query: RetrievalQuery): {
    selectedChunks: ScoredRagChunk[];
    allEvaluated: ScoredRagChunk[];
    usedTokens: number;
    debugInfo: { evaluatedCount: number; maxChunks: number; tokenBudget: number };
    graphMs: number;
  } {
    const maxChunks = query.maxChunks ?? 10;
    const tokenBudget = query.tokenBudget ?? 1500;

    const normalizedAction = this.normalize(query.actionText);
    const actionWords = new Set(normalizedAction.split(' ').filter((w) => w.length > 2));
    const normalizedEntities = (query.entities || []).map((e) => this.normalize(e));

    // Graph RAG step
    const graphRes = this.traverseGraph(query.entities || [], 2, 150);
    const traversedChunkIds = new Set(graphRes.traversedChunks.map(c => c.id));

    const scored: ScoredRagChunk[] = [];

    for (const chunk of this.canonDatabase) {
      const normalizedChunkText = this.normalize(chunk.text + ' ' + chunk.title + ' ' + (chunk.tags || []).join(' '));
      const normalizedChunkEntities = (chunk.entities || []).map((e) => this.normalize(e));

      // 1. Keyword Score
      let keywordMatches = 0;
      for (const word of actionWords) {
        if (normalizedChunkText.includes(word)) {
          keywordMatches++;
        }
      }
      const keywordScore = Math.min(6.0, keywordMatches * 1.2);

      // 2. World / Recency Score
      let recencyOrWorldScore = 0;
      if (chunk.worldId === query.worldId && query.worldId !== 'global') {
        recencyOrWorldScore = 3.5;
      } else if (chunk.worldId === 'global') {
        recencyOrWorldScore = 1.5;
      }

      // 3. Entity Matching Score
      let entityScore = 0;
      for (const entity of normalizedEntities) {
        if (normalizedChunkEntities.some((ce) => ce.includes(entity) || entity.includes(ce))) {
          entityScore += 2.5;
        }
      }

      // Graph RAG bonus
      const graphRagBonus = traversedChunkIds.has(chunk.id) ? 3.5 : 0;

      // 4. Priority & Hard Rule Bonus
      const priorityWeight = (chunk.priority || 5) * 0.7;
      const hardRuleBonus = chunk.isHardRule ? 3.0 : 0;

      const totalScore = keywordScore + recencyOrWorldScore + entityScore + priorityWeight + hardRuleBonus + graphRagBonus;

      scored.push({
        chunk,
        score: Math.round(totalScore * 10) / 10,
        breakdown: {
          keywordScore: Math.round(keywordScore * 10) / 10,
          recencyOrWorldScore,
          entityScore,
          priorityWeight: Math.round(priorityWeight * 10) / 10,
        },
        included: false,
      });
    }

    // Sort by descending score
    scored.sort((a, b) => b.score - a.score);

    // Deduplication & Selection
    const selected: ScoredRagChunk[] = [];
    const seenTitles = new Set<string>();
    let currentTokens = 0;

    for (const item of scored) {
      // Deduplicate by title or closely identical text
      const titleKey = this.normalize(item.chunk.title);
      if (seenTitles.has(titleKey)) {
        item.exclusionReason = 'Trùng lặp với chunk đã chọn';
        continue;
      }

      const chunkTokens = item.chunk.tokenEstimate || this.tokenBudgetService.estimateTokens(item.chunk.text);

      if (selected.length >= maxChunks) {
        item.exclusionReason = `Đã đạt giới hạn tối đa (${maxChunks} chunks)`;
        continue;
      }

      if (currentTokens + chunkTokens > tokenBudget) {
        item.exclusionReason = `Vượt ngân sách Lore (${currentTokens + chunkTokens} > ${tokenBudget} tokens)`;
        continue;
      }

      item.included = true;
      selected.push(item);
      seenTitles.add(titleKey);
      currentTokens += chunkTokens;
    }

    return {
      selectedChunks: selected,
      allEvaluated: scored,
      usedTokens: currentTokens,
      debugInfo: { evaluatedCount: scored.length, maxChunks, tokenBudget },
      graphMs: graphRes.timeMs,
    };
  }
}
