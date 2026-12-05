import { Injectable, inject } from '@angular/core';
import { RagChunk, RetrievalQuery, ScoredRagChunk } from '../models/rag.models';
import { TokenBudgetService } from './token-budget.service';
import { EmbeddingIndexCoordinatorService } from './embedding-index-coordinator.service';

@Injectable({
  providedIn: 'root',
})
export class RagRetrievalService {
  private tokenBudgetService = inject(TokenBudgetService);
  private coordinator = inject(EmbeddingIndexCoordinatorService);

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
    if (this.docsLoaded || this.isLoadingDocs) return 0;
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
        // Start background indexing non-blockingly
        this.coordinator.coordinateIncrementalIndexing(this.canonDatabase).catch((err) => {
          console.error('[RagRetrievalService] Background indexing coordinate failed:', err);
        });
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

  registerCampaignChunks(chunks: RagChunk[] | undefined | null): number {
    if (!Array.isArray(chunks) || chunks.length === 0) return 0;
    let count = 0;
    for (const chunk of chunks) {
      if (chunk && chunk.id && chunk.text) {
        this.registerChunk(chunk);
        count++;
      }
    }
    if (count > 0) {
      this.coordinator.coordinateIncrementalIndexing(this.canonDatabase).catch(() => {});
    }
    return count;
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

  async retrieveGenesisContextLocal(
    character: any,
    isHellMode = false,
    writingStyle = 'creative_free'
  ): Promise<any> {
    const startTime = Date.now();
    const strategy = 'hybrid';

    // 1. Decompose into facets (same as server-side)
    const facets = [
      {
        name: 'awakening_sensory',
        query: `thức tỉnh giác quan bối cảnh việt nam 2026 chuyển dịch tức thì câu hỏi sinh mạng không đường hầm ánh sáng mặt sàn nhiệt độ quần áo ${character.occupation} ${character.background} ${character.clothing || ''}`,
        weight: 1.3,
        pillar: 'awakening'
      },
      {
        name: 'guide_and_roster',
        query: `cá thể phục dựng người dẫn nhập tiểu đội đoàn diệt không nhãn người dẫn đường tân binh đa dạng nhân khẩu học dân sự thói quen ${character.occupation} ${character.humanTalents}`,
        weight: 1.2,
        pillar: 'guide_roster'
      },
      {
        name: 'movie_canon_reality',
        query: `thế giới phim canon có thật phim đã phát hành phân tách dân bản địa luật che giấu thời điểm nhập cảnh ${writingStyle === 'canon_strict' ? 'bám sát nguyên tác' : 'mở rộng'}`,
        weight: 1.1,
        pillar: 'movie_canon'
      },
      {
        name: 'god_system_governance',
        query: `chủ thần lạnh lùng trung lập điểm thưởng chi tiết phụ tuyến f d c b a s sinh tồn trên hết không hào quang ${isHellMode ? 'chế độ địa ngục hell mode tử vong khốc liệt' : ''}`,
        weight: 1.2,
        pillar: 'god_system'
      },
    ];

    const scoreMap = new Map<string, { chunk: RagChunk; score: number; breakdown: any; path: string[] }>();

    // Phase 1: Local Semantic Search & BFS graph expansion
    for (const facet of facets) {
      const vectorResults = await this.coordinator.searchLocal(facet.query, 5);
      
      for (const vectorChunk of vectorResults) {
        const directScore = vectorChunk.score * 100 * facet.weight * (vectorChunk.priority / 10);
        
        if (directScore > 0.1) {
          const chunk: RagChunk = {
            id: vectorChunk.id,
            title: vectorChunk.title,
            text: vectorChunk.text,
            type: vectorChunk.type,
            tags: vectorChunk.tags,
            entities: vectorChunk.entities,
            worldId: vectorChunk.worldId,
            priority: vectorChunk.priority,
            isHardRule: vectorChunk.isHardRule,
            tokenEstimate: vectorChunk.tokenEstimate,
            updatedAt: vectorChunk.updatedAt,
          };

          this.accumulateScoreLocal(scoreMap, chunk, directScore, {
            keywordScore: directScore,
            recencyOrWorldScore: 10,
            entityScore: chunk.entities?.length * 2 || 0,
            priorityWeight: chunk.priority,
            agenticRelevanceBonus: facet.weight * 15,
          }, [`Facet:${facet.name}`]);

          // Simple local graph expansion: find other chunks with matching entities or using Graph RAG traverse
          const graphRes = this.traverseGraph(chunk.entities || [], 1, 100);
          for (const neighbor of graphRes.traversedChunks) {
            if (neighbor.id !== chunk.id) {
              const hop1Score = directScore * 0.5;
              this.accumulateScoreLocal(scoreMap, neighbor, hop1Score, {
                keywordScore: 0,
                recencyOrWorldScore: 8,
                entityScore: neighbor.entities?.length || 0,
                priorityWeight: neighbor.priority,
                graphHopBonus: hop1Score,
              }, [`Facet:${facet.name}`, `${chunk.title}->(Related)->${neighbor.title}`]);
            }
          }
        }
      }
    }

    // Phase 2: Pillar Backfill
    const requiredPillars: Array<'awakening' | 'guide_roster' | 'movie_canon' | 'god_system'> = [
      'awakening',
      'guide_roster',
      'movie_canon',
      'god_system',
    ];

    const allDatabaseChunks = this.getAllChunks();

    for (const pillar of requiredPillars) {
      const currentList = Array.from(scoreMap.values()).map((v) => v.chunk);
      const hasPillar = currentList.some((c) => this.chunkBelongsToPillarLocal(c, pillar));
      if (!hasPillar) {
        const pillarChunk = allDatabaseChunks
          .filter((c) => this.chunkBelongsToPillarLocal(c, pillar))
          .sort((a, b) => (b.priority || 0) - (a.priority || 0))[0];

        if (pillarChunk) {
          this.accumulateScoreLocal(scoreMap, pillarChunk, 120, {
            keywordScore: 40,
            recencyOrWorldScore: 10,
            entityScore: 20,
            priorityWeight: pillarChunk.priority,
            agenticRelevanceBonus: 50,
          }, [`AgenticPillarBackfill:${pillar}`]);
        }
      }
    }

    const scoredChunks = Array.from(scoreMap.values()).map((v) => ({
      chunk: v.chunk,
      score: Math.round(v.score * 10) / 10,
      breakdown: v.breakdown,
      included: true,
      traversalPath: v.path,
    }));

    scoredChunks.sort((a, b) => b.score - a.score);

    // Apply token budgeting (max 1800 tokens for simulation)
    const selectedForSimulation = this.trimToTokenBudgetLocal(scoredChunks, 1800);
    const selectedForWriter = this.trimToTokenBudgetLocal(
      scoredChunks.filter((c) =>
        c.chunk.tags?.some((t) => t.includes('writing') || t.includes('sensory') || t.includes('awakening') || t.includes('open_scene'))
      ),
      1200
    );

    const simulationPromptBlock = this.formatSimulationPromptBlockLocal(strategy, selectedForSimulation);
    const openingWriterFacts = this.extractOpeningWriterFactsLocal(selectedForWriter);

    return {
      strategy,
      selectedChunks: selectedForSimulation.map(item => item.chunk),
      simulationPromptBlock,
      openingWriterFacts,
      telemetry: {
        totalEvaluated: allDatabaseChunks.length,
        selectedCount: selectedForSimulation.length,
        graphHops: 0,
        seedEntities: ['Chủ Thần', 'Local Fallback'],
        facetsCovered: facets.map((f) => f.name),
        executionTimeMs: Date.now() - startTime,
        tokenEstimate: selectedForSimulation.reduce((acc, c) => acc + (c.chunk.tokenEstimate || 150), 0),
      },
    };
  }

  private accumulateScoreLocal(map: Map<string, any>, chunk: RagChunk, addScore: number, breakdown: any, pathSegment: string[]) {
    const existing = map.get(chunk.id);
    if (!existing) {
      map.set(chunk.id, {
        chunk,
        score: addScore,
        breakdown,
        path: pathSegment,
      });
    } else {
      existing.score += addScore * 0.6;
      existing.breakdown.keywordScore = Math.max(existing.breakdown.keywordScore, breakdown.keywordScore);
      existing.breakdown.graphHopBonus = (existing.breakdown.graphHopBonus || 0) + (breakdown.graphHopBonus || 0);
      existing.breakdown.agenticRelevanceBonus = (existing.breakdown.agenticRelevanceBonus || 0) + (breakdown.agenticRelevanceBonus || 0);
      if (pathSegment.length > 0) {
        existing.path.push(...pathSegment);
      }
    }
  }

  private chunkBelongsToPillarLocal(chunk: RagChunk, pillar: string): boolean {
    const textNorm = this.normalize(chunk.title + ' ' + (chunk.tags || []).join(' '));
    switch (pillar) {
      case 'awakening':
        return textNorm.includes('awakening') || textNorm.includes('thuc tinh') || textNorm.includes('viet nam 2026') || textNorm.includes('question');
      case 'guide_roster':
        return textNorm.includes('guide') || textNorm.includes('phuc dung') || textNorm.includes('tan binh') || textNorm.includes('newbie');
      case 'movie_canon':
        return textNorm.includes('canon') || textNorm.includes('movie') || textNorm.includes('ban dia') || textNorm.includes('phim');
      case 'god_system':
        return textNorm.includes('chu than') || textNorm.includes('god system') || textNorm.includes('diem thuong') || textNorm.includes('reward') || textNorm.includes('survival');
      default:
        return false;
    }
  }

  private trimToTokenBudgetLocal(chunks: any[], maxBudget: number): any[] {
    const included: any[] = [];
    let currentTokens = 0;

    for (const item of chunks) {
      const estimate = item.chunk.tokenEstimate || 150;
      if (currentTokens + estimate <= maxBudget) {
        included.push(item);
        currentTokens += estimate;
      }
      if (included.length >= 10) break;
    }

    return included;
  }

  private formatSimulationPromptBlockLocal(strategy: string, chunks: any[]): string {
    if (chunks.length === 0) return '';
    const sections: string[] = [
      `=== CẨM NANG RAG KHỞI TẠO THẾ GIỚI [CHIẾN THUẬT: LOCAL_${strategy.toUpperCase()}] ===`,
      'Các quy chuẩn dưới đây được truy xuất trực tiếp từ cẩm nang gốc của Chủ Thần và bắt buộc tuân thủ khi mô phỏng (LOCAL FALLBACK):',
    ];
    chunks.forEach((item, index) => {
      sections.push(
        `--- [TRI THỨC #${index + 1}: ${item.chunk.title.toUpperCase()} (Độ ưu tiên: ${item.chunk.priority}/10)] ---\n${item.chunk.text}`
      );
    });
    sections.push('=== KẾT THÚC CẨM NANG RAG KHỞI TẠO ===');
    return sections.join('\n\n');
  }

  private extractOpeningWriterFactsLocal(chunks: any[]): string[] {
    const facts = [
      'Chuyển dịch tức thì: Nhân vật chính chọn YES sau câu hỏi về ý nghĩa sinh mạng tại Việt Nam 2026 và lập tức tỉnh lại trong thế giới phim, không có đường hầm ánh sáng hay khoảng trống siêu hình.',
      'Cảm giác vật lý sắc nét: Miêu tả trực tiếp giác quan (mặt sàn, mùi hương sát trùng/rỉ sét/ẩm ướt, nhiệt độ không khí, quần áo đời thường đang mặc, ánh sáng môi trường).',
      'Bản chất người dẫn nhập: Người đàn ông có kinh nghiệm thực chất là cá thể phục dựng của Chủ Thần sau khi đội cũ đoàn diệt; họ không biết mình đã chết và hành xử như một con người với thói quen, ám ảnh thật; TUYỆT ĐỐI KHÔNG dùng nhãn "người dẫn đường" hay "guide".',
      'Tân binh đa dạng: Nhóm người mới gồm nhiều lứa tuổi, nghề nghiệp dân sự khác nhau, bộc lộ sự bàng hoàng, nghi ngờ, hoảng loạn tự nhiên của người thường.',
      'Ranh giới tri thức: Dân bản địa thế giới phim hoàn toàn không biết về Chủ Thần hay phim ảnh; không tiết lộ kịch bản.',
      'Quy tắc kết thúc cảnh mở: Kết thúc lượt bằng một tình thế căng thẳng, thúc ép hành động; TUYỆT ĐỐI KHÔNG đặt bất kỳ câu hỏi nào ở cuối đoạn tự sự.',
    ];
    chunks.forEach((item: any) => {
      const title = item.chunk.title || '';
      if (title.toLowerCase().includes('writing') || title.toLowerCase().includes('sensory')) {
        facts.push(`Văn phong hiện thực: ${item.chunk.text.slice(0, 180)}...`);
      }
    });
    return facts;
  }
}
