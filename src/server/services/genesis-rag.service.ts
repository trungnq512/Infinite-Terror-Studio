import { CharacterSetupFormValue } from '../../types.js';
import { VectorDbService } from './vector-db.service.js';
import {
  GenesisRagResult,
  RagChunk,
  RagGraphEdge,
  RagStrategyType,
  ScoredRagChunk,
} from '../../app/core/models/rag.models.js';
import {
  getKnowledgeGraph,
  loadLegacyKnowledgeBase,
} from './legacy-rag-knowledge.service.js';

interface QueryFacet {
  name: string;
  query: string;
  pillar: 'awakening' | 'guide_roster' | 'movie_canon' | 'god_system';
  weight: number;
}

export class GenesisRagService {
  private static readonly MAX_SIMULATION_TOKENS = 1800;
  private static readonly MAX_WRITER_TOKENS = 1200;

  /**
   * Main retrieval method that executes the chosen strategy.
   */
  public static async retrieveGenesisContext(
    character: CharacterSetupFormValue,
    apiKey: string,
    strategy: RagStrategyType = 'hybrid',
    isHellMode = false,
    writingStyle = 'creative_free'
  ): Promise<GenesisRagResult> {
    const startTime = Date.now();
    const chunks = loadLegacyKnowledgeBase();
    const graph = getKnowledgeGraph();

    let scoredChunks: ScoredRagChunk[] = [];
    let graphHops = 0;
    const seedEntities = this.extractSeedEntities(character);
    const facetsCovered: Set<string> = new Set();

    switch (strategy) {
      case 'hybrid': {
        try {
          const hybridResult = await this.executeHybridStrategy(character, chunks, graph, isHellMode, writingStyle, apiKey);
          scoredChunks = hybridResult.chunks;
          graphHops = hybridResult.hops;
          hybridResult.facets.forEach((f) => facetsCovered.add(f));
        } catch (err: any) {
          console.warn('[GenesisRagService] Hybrid strategy failed, falling back to agentic strategy:', err?.message || err);
          const agenticResult = this.executeAgenticStrategy(character, chunks, isHellMode, writingStyle);
          scoredChunks = agenticResult.chunks;
          agenticResult.facets.forEach((f) => facetsCovered.add(f));
        }
        break;
      }
      case 'agentic': {
        const agenticResult = this.executeAgenticStrategy(character, chunks, isHellMode, writingStyle);
        scoredChunks = agenticResult.chunks;
        agenticResult.facets.forEach((f) => facetsCovered.add(f));
        break;
      }
      case 'graph': {
        const graphResult = this.executeGraphStrategy(character, chunks, graph, seedEntities);
        scoredChunks = graphResult.chunks;
        graphHops = graphResult.hops;
        facetsCovered.add('graph_traversal');
        break;
      }
      case 'standard':
      default: {
        scoredChunks = this.executeStandardStrategy(character, chunks, seedEntities);
        facetsCovered.add('standard_keyword');
        break;
      }
    }

    // Sort by final score descending
    scoredChunks.sort((a, b) => b.score - a.score);

    // Apply token budgeting for Pass 1 (Simulation) and Pass 2 (Opening Writer)
    const selectedForSimulation = this.trimToTokenBudget(scoredChunks, this.MAX_SIMULATION_TOKENS);
    const selectedForWriter = this.trimToTokenBudget(
      scoredChunks.filter((c) =>
        c.chunk.tags.some((t) => t.includes('writing') || t.includes('sensory') || t.includes('awakening') || t.includes('open_scene'))
      ),
      this.MAX_WRITER_TOKENS
    );

    const simulationPromptBlock = this.formatSimulationPromptBlock(strategy, selectedForSimulation);
    const openingWriterFacts = this.extractOpeningWriterFacts(selectedForWriter);

    const executionTimeMs = Date.now() - startTime;
    const totalTokens = selectedForSimulation.reduce((acc, c) => acc + c.chunk.tokenEstimate, 0);

    return {
      strategy,
      selectedChunks: selectedForSimulation,
      simulationPromptBlock,
      openingWriterFacts,
      telemetry: {
        totalEvaluated: chunks.length,
        selectedCount: selectedForSimulation.length,
        graphHops,
        seedEntities,
        facetsCovered: Array.from(facetsCovered),
        executionTimeMs,
        tokenEstimate: totalTokens,
      },
    };
  }

  /**
   * Strategy 1: Hybrid (Agentic GraphRAG)
   * Multi-facet decomposition + 2-hop BFS entity expansion + self-reflection pillar backfill.
   */
  private static async executeHybridStrategy(
    character: CharacterSetupFormValue,
    chunks: RagChunk[],
    graph: ReturnType<typeof getKnowledgeGraph>,
    isHellMode: boolean,
    writingStyle: string,
    apiKey: string
  ): Promise<{ chunks: ScoredRagChunk[]; hops: number; facets: string[] }> {
    const facets = this.decomposeCharacterIntoFacets(character, isHellMode, writingStyle);
    const scoreMap = new Map<string, { chunk: RagChunk; score: number; breakdown: ScoredRagChunk['breakdown']; path: string[] }>();

    let totalHops = 0;

    // Phase 1: Facet Evaluation via Vector Index & Graph BFS Expansion
    for (const facet of facets) {
      const vectorResults = await VectorDbService.search(facet.query, apiKey, 5);
      
      for (const vectorChunk of vectorResults) {
        const chunk = chunks.find(c => c.id === vectorChunk.id) || vectorChunk;
        
        // Multi-Source Weighting & Direct Hit Guarantee (No LLM Re-ranking needed)
        const sourceWeight = this.getSourceWeight(chunk);
        const directHitMultiplier = this.calculateDirectHitMultiplier(chunk, facet.query);
        const directScore = vectorChunk.score * 100 * facet.weight * (chunk.priority / 10) * sourceWeight * directHitMultiplier;
        
        if (directScore > 0.1) {
          this.accumulateScore(scoreMap, chunk, directScore, {
            keywordScore: directScore,
            recencyOrWorldScore: 10,
            entityScore: chunk.entities.length * 2,
            priorityWeight: chunk.priority,
            agenticRelevanceBonus: facet.weight * 15 * sourceWeight,
          }, [`Facet:${facet.name}`]);

          // BFS Hop 1 & Hop 2 traversal
          const edges = graph.edges.get(chunk.id) || [];
          for (const edge of edges) {
            totalHops++;
            const neighbor = graph.nodes.get(edge.targetId);
            if (neighbor) {
              const hop1Score = directScore * edge.weight * 0.75;
              this.accumulateScore(scoreMap, neighbor, hop1Score, {
                keywordScore: 0,
                recencyOrWorldScore: 8,
                entityScore: neighbor.entities.length,
                priorityWeight: neighbor.priority,
                graphHopBonus: hop1Score,
              }, [`Facet:${facet.name}`, `${chunk.title}->(${edge.relation})->${neighbor.title}`]);

              // Hop 2
              const hop2Edges = graph.edges.get(neighbor.id) || [];
              for (const hop2Edge of hop2Edges.slice(0, 3)) {
                totalHops++;
                const hop2Neighbor = graph.nodes.get(hop2Edge.targetId);
                if (hop2Neighbor && hop2Neighbor.id !== chunk.id) {
                  const hop2Score = hop1Score * hop2Edge.weight * 0.5;
                  this.accumulateScore(scoreMap, hop2Neighbor, hop2Score, {
                    keywordScore: 0,
                    recencyOrWorldScore: 5,
                    entityScore: hop2Neighbor.entities.length,
                    priorityWeight: hop2Neighbor.priority,
                    graphHopBonus: hop2Score,
                  }, [
                    `Facet:${facet.name}`,
                    `${neighbor.title}->(${hop2Edge.relation})->${hop2Neighbor.title}`,
                  ]);
                }
              }
            }
          }
        }
      }
    }

    // Phase 2: Agentic Self-Reflection & Pillar Backfill
    const requiredPillars: Array<'awakening' | 'guide_roster' | 'movie_canon' | 'god_system'> = [
      'awakening',
      'guide_roster',
      'movie_canon',
      'god_system',
    ];

    const currentList = Array.from(scoreMap.values()).map((v) => ({
      chunk: v.chunk,
      score: v.score,
      breakdown: v.breakdown,
      included: true,
      traversalPath: v.path,
    }));

    for (const pillar of requiredPillars) {
      const hasPillar = currentList.some((c) => this.chunkBelongsToPillar(c.chunk, pillar));
      if (!hasPillar) {
        // Backfill the most authoritative chunk for this pillar
        const pillarChunk = chunks
          .filter((c) => this.chunkBelongsToPillar(c, pillar))
          .sort((a, b) => b.priority - a.priority)[0];

        if (pillarChunk) {
          this.accumulateScore(scoreMap, pillarChunk, 120, {
            keywordScore: 40,
            recencyOrWorldScore: 10,
            entityScore: 20,
            priorityWeight: pillarChunk.priority,
            agenticRelevanceBonus: 50,
          }, [`AgenticPillarBackfill:${pillar}`]);
        }
      }
    }

    const finalChunks: ScoredRagChunk[] = Array.from(scoreMap.values()).map((v) => ({
      chunk: v.chunk,
      score: Math.round(v.score * 10) / 10,
      breakdown: v.breakdown,
      included: true,
      traversalPath: v.path,
    }));

    return {
      chunks: finalChunks,
      hops: totalHops,
      facets: facets.map((f) => f.name),
    };
  }

  /**
   * Strategy 2: Agentic RAG
   * Multi-facet decomposition + scoring + self-reflection without graph BFS.
   */
  private static executeAgenticStrategy(
    character: CharacterSetupFormValue,
    chunks: RagChunk[],
    isHellMode: boolean,
    writingStyle: string
  ): { chunks: ScoredRagChunk[]; facets: string[] } {
    const facets = this.decomposeCharacterIntoFacets(character, isHellMode, writingStyle);
    const scoreMap = new Map<string, { chunk: RagChunk; score: number; breakdown: ScoredRagChunk['breakdown']; path: string[] }>();

    for (const facet of facets) {
      const facetQueryNorm = this.normalize(facet.query);
      const facetTerms = facetQueryNorm.split(/\s+/).filter((t) => t.length > 2);

      for (const chunk of chunks) {
        const chunkNorm = this.normalize(chunk.title + ' ' + chunk.text);
        let matchCount = 0;
        for (const term of facetTerms) {
          if (chunkNorm.includes(term)) {
            matchCount++;
          }
        }

        if (matchCount > 0) {
          const directScore = (matchCount / facetTerms.length) * 100 * facet.weight * (chunk.priority / 10);
          this.accumulateScore(scoreMap, chunk, directScore, {
            keywordScore: directScore,
            recencyOrWorldScore: 10,
            entityScore: chunk.entities.length * 2,
            priorityWeight: chunk.priority,
            agenticRelevanceBonus: facet.weight * 20,
          }, [`Facet:${facet.name}`]);
        }
      }
    }

    const finalChunks: ScoredRagChunk[] = Array.from(scoreMap.values()).map((v) => ({
      chunk: v.chunk,
      score: Math.round(v.score * 10) / 10,
      breakdown: v.breakdown,
      included: true,
      traversalPath: v.path,
    }));

    return {
      chunks: finalChunks,
      facets: facets.map((f) => f.name),
    };
  }

  /**
   * Strategy 3: GraphRAG
   * Focuses on Seed Entities + 2-hop BFS Graph Traversal.
   */
  private static executeGraphStrategy(
    character: CharacterSetupFormValue,
    chunks: RagChunk[],
    graph: ReturnType<typeof getKnowledgeGraph>,
    seedEntities: string[]
  ): { chunks: ScoredRagChunk[]; hops: number } {
    const scoreMap = new Map<string, { chunk: RagChunk; score: number; breakdown: ScoredRagChunk['breakdown']; path: string[] }>();
    let totalHops = 0;

    // Find direct seed chunks (Hop 0)
    for (const entity of seedEntities) {
      const chunkIds = graph.entityIndex.get(entity) || new Set();
      for (const chunkId of chunkIds) {
        const chunk = graph.nodes.get(chunkId);
        if (chunk) {
          const seedScore = 80 * (chunk.priority / 10);
          this.accumulateScore(scoreMap, chunk, seedScore, {
            keywordScore: 30,
            recencyOrWorldScore: 10,
            entityScore: 40,
            priorityWeight: chunk.priority,
          }, [`SeedEntity:${entity}`]);

          // Hop 1
          const edges = graph.edges.get(chunk.id) || [];
          for (const edge of edges) {
            totalHops++;
            const neighbor = graph.nodes.get(edge.targetId);
            if (neighbor) {
              const hop1Score = seedScore * edge.weight * 0.8;
              this.accumulateScore(scoreMap, neighbor, hop1Score, {
                keywordScore: 0,
                recencyOrWorldScore: 8,
                entityScore: neighbor.entities.length * 2,
                priorityWeight: neighbor.priority,
                graphHopBonus: hop1Score,
              }, [`Seed:${entity}`, `${chunk.title}->(${edge.relation})->${neighbor.title}`]);

              // Hop 2
              const hop2Edges = graph.edges.get(neighbor.id) || [];
              for (const hop2Edge of hop2Edges.slice(0, 3)) {
                totalHops++;
                const hop2Neighbor = graph.nodes.get(hop2Edge.targetId);
                if (hop2Neighbor && hop2Neighbor.id !== chunk.id) {
                  const hop2Score = hop1Score * hop2Edge.weight * 0.5;
                  this.accumulateScore(scoreMap, hop2Neighbor, hop2Score, {
                    keywordScore: 0,
                    recencyOrWorldScore: 5,
                    entityScore: hop2Neighbor.entities.length,
                    priorityWeight: hop2Neighbor.priority,
                    graphHopBonus: hop2Score,
                  }, [
                    `Seed:${entity}`,
                    `${neighbor.title}->(${hop2Edge.relation})->${hop2Neighbor.title}`,
                  ]);
                }
              }
            }
          }
        }
      }
    }

    const finalChunks: ScoredRagChunk[] = Array.from(scoreMap.values()).map((v) => ({
      chunk: v.chunk,
      score: Math.round(v.score * 10) / 10,
      breakdown: v.breakdown,
      included: true,
      traversalPath: v.path,
    }));

    return {
      chunks: finalChunks,
      hops: totalHops,
    };
  }

  /**
   * Strategy 4: Standard RAG
   * Classic single-query token frequency and priority match.
   */
  private static executeStandardStrategy(
    character: CharacterSetupFormValue,
    chunks: RagChunk[],
    seedEntities: string[]
  ): ScoredRagChunk[] {
    const fullQuery = [
      character.occupation,
      character.background,
      character.humanTalents,
      character.basicItems,
      character.clothing || '',
      character.isHellMode ? 'chế độ địa ngục hell mode sinh tồn' : 'sinh tồn bình thường',
      'chủ thần câu hỏi sinh mạng cá thể phục dựng người dẫn đường tân binh thế giới phim điểm thưởng chi tiết phụ tuyến',
    ].join(' ');

    const queryNorm = this.normalize(fullQuery);
    const queryTerms = queryNorm.split(/\s+/).filter((t) => t.length > 2);

    return chunks.map((chunk) => {
      const chunkNorm = this.normalize(chunk.title + ' ' + chunk.text);
      let matchCount = 0;
      for (const term of queryTerms) {
        if (chunkNorm.includes(term)) {
          matchCount++;
        }
      }

      const keywordScore = (matchCount / queryTerms.length) * 100;
      const entityBonus = chunk.entities.some((e) => seedEntities.includes(e)) ? 25 : 0;
      const score = keywordScore + entityBonus + chunk.priority * 3;

      return {
        chunk,
        score: Math.round(score * 10) / 10,
        breakdown: {
          keywordScore,
          recencyOrWorldScore: 10,
          entityScore: entityBonus,
          priorityWeight: chunk.priority,
        },
        included: true,
      };
    });
  }

  /**
   * Decomposes character input into 4 distinct genesis facets.
   */
  private static decomposeCharacterIntoFacets(
    character: CharacterSetupFormValue,
    isHellMode: boolean,
    writingStyle: string
  ): QueryFacet[] {
    return [
      {
        name: 'awakening_sensory',
        query: `thức tỉnh giác quan bối cảnh việt nam 2026 chuyển dịch tức thì câu hỏi sinh mạng không đường hầm ánh sáng mặt sàn nhiệt độ quần áo ${character.occupation} ${character.background} ${character.clothing || ''}`,
        pillar: 'awakening',
        weight: 1.3,
      },
      {
        name: 'guide_and_roster',
        query: `cá thể phục dựng người dẫn nhập tiểu đội đoàn diệt không nhãn người dẫn đường tân binh đa dạng nhân khẩu học dân sự thói quen ${character.occupation} ${character.humanTalents}`,
        pillar: 'guide_roster',
        weight: 1.2,
      },
      {
        name: 'movie_canon_reality',
        query: `thế giới phim canon có thật phim đã phát hành phân tách dân bản địa luật che giấu thời điểm nhập cảnh ${writingStyle === 'canon_strict' ? 'bám sát nguyên tác' : 'mở rộng'}`,
        pillar: 'movie_canon',
        weight: 1.1,
      },
      {
        name: 'god_system_governance',
        query: `chủ thần lạnh lùng trung lập điểm thưởng chi tiết phụ tuyến f d c b a s sinh tồn trên hết không hào quang ${isHellMode ? 'chế độ địa ngục hell mode tử vong khốc liệt' : ''}`,
        pillar: 'god_system',
        weight: 1.2,
      },
    ];
  }

  /**
   * Helper to check which pillar a chunk belongs to.
   */
  private static chunkBelongsToPillar(
    chunk: RagChunk,
    pillar: 'awakening' | 'guide_roster' | 'movie_canon' | 'god_system'
  ): boolean {
    const textNorm = this.normalize(chunk.title + ' ' + chunk.tags.join(' '));
    switch (pillar) {
      case 'awakening':
        return textNorm.includes('awakening') || textNorm.includes('thuc tinh') || textNorm.includes('viet nam 2026') || textNorm.includes('question');
      case 'guide_roster':
        return textNorm.includes('guide') || textNorm.includes('phuc dung') || textNorm.includes('tan binh') || textNorm.includes('newbie');
      case 'movie_canon':
        return textNorm.includes('canon') || textNorm.includes('movie') || textNorm.includes('ban dia') || textNorm.includes('phim');
      case 'god_system':
        return textNorm.includes('chu than') || textNorm.includes('god system') || textNorm.includes('diem thuong') || textNorm.includes('reward') || textNorm.includes('survival');
    }
  }

  /**
   * Accumulates score into the score map without duplicates.
   */
  private static accumulateScore(
    map: Map<string, { chunk: RagChunk; score: number; breakdown: ScoredRagChunk['breakdown']; path: string[] }>,
    chunk: RagChunk,
    addScore: number,
    breakdown: ScoredRagChunk['breakdown'],
    pathSegment: string[]
  ) {
    const existing = map.get(chunk.id);
    if (!existing) {
      map.set(chunk.id, {
        chunk,
        score: addScore,
        breakdown,
        path: pathSegment,
      });
    } else {
      existing.score += addScore * 0.6; // diminishing returns for multiple hits
      existing.breakdown.keywordScore = Math.max(existing.breakdown.keywordScore, breakdown.keywordScore);
      existing.breakdown.graphHopBonus = (existing.breakdown.graphHopBonus || 0) + (breakdown.graphHopBonus || 0);
      existing.breakdown.agenticRelevanceBonus = (existing.breakdown.agenticRelevanceBonus || 0) + (breakdown.agenticRelevanceBonus || 0);
      if (pathSegment.length > 0) {
        existing.path.push(...pathSegment);
      }
    }
  }

  /**
   * Extracts seed entities from the player character profile.
   */
  private static extractSeedEntities(character: CharacterSetupFormValue): string[] {
    const seeds = new Set<string>(['Chủ Thần', 'Câu hỏi sinh mạng', 'Bối cảnh Việt Nam 2026', 'Tân binh']);

    if (character.occupation) {
      seeds.add('Tân binh');
    }
    if (character.isHellMode) {
      seeds.add('Sinh tồn trên hết');
      seeds.add('Không hào quang');
    }

    return Array.from(seeds);
  }

  /**
   * Multi-Source Weighting standards:
   * - Codex: 1.6
   * - Memory: 1.5
   * - History: 1.45
   * - Lore: 1.4
   * - Quest: 1.25
   * - Item / Skill: 1.1
   */
  public static getSourceWeight(chunk: RagChunk): number {
    const tags = (chunk.tags || []).map((t) => t.toLowerCase());
    const typeStr = String(chunk.type || '').toLowerCase();

    // Codex: 1.6 (characters, NPCs, entity profiles, guide roster)
    if (
      typeStr.includes('codex') ||
      typeStr.includes('character') ||
      chunk.type === 'character_profile' ||
      tags.some((t) => t.includes('codex') || t.includes('character') || t.includes('npc') || t.includes('roster') || t.includes('guide'))
    ) {
      return 1.6;
    }

    // Memory: 1.5 (AI memory, state, status, mental state)
    if (
      typeStr.includes('memory') ||
      typeStr.includes('state') ||
      tags.some((t) => t.includes('memory') || t.includes('state') || t.includes('status') || t.includes('log'))
    ) {
      return 1.5;
    }

    // History: 1.45 (narrative history, story turns, event log)
    if (
      typeStr.includes('history') ||
      typeStr.includes('event') ||
      tags.some((t) => t.includes('history') || t.includes('story') || t.includes('event') || t.includes('timeline'))
    ) {
      return 1.45;
    }

    // Lore: 1.4 (canon rules, world lore, physics, movie reality)
    if (
      chunk.type === 'canon_rule' ||
      chunk.type === 'world_lore' ||
      chunk.type === 'genesis_canon' ||
      tags.some((t) => t.includes('lore') || t.includes('canon') || t.includes('rule') || t.includes('world') || t.includes('god_system'))
    ) {
      return 1.4;
    }

    // Quest: 1.25 (missions, objectives)
    if (typeStr.includes('quest') || tags.some((t) => t.includes('quest') || t.includes('mission'))) {
      return 1.25;
    }

    // Item / Skill: 1.1
    if (chunk.type === 'item_rule' || typeStr.includes('skill') || tags.some((t) => t.includes('item') || t.includes('skill') || t.includes('inventory'))) {
      return 1.1;
    }

    return 1.3;
  }

  /**
   * Direct Hit Guarantee: Exact matching with entities or title gets a 2.0x multiplier.
   */
  public static calculateDirectHitMultiplier(chunk: RagChunk, query: string): number {
    const normQuery = this.normalize(query);
    if (!normQuery) return 1.0;

    const normTitle = this.normalize(chunk.title);
    if (normTitle && normTitle.length > 3 && normQuery.includes(normTitle)) {
      return 2.0;
    }

    const entities = chunk.entities || [];
    for (const ent of entities) {
      const normEnt = this.normalize(ent);
      if (normEnt && normEnt.length > 2 && normQuery.includes(normEnt)) {
        return 2.0;
      }
    }

    return 1.0;
  }

  /**
   * Trims scored chunks to fit within a strict token budget,
   * enforcing Force Codex Inclusion (reserving 1-2 slots for relevant Codex entries).
   */
  private static trimToTokenBudget(chunks: ScoredRagChunk[], maxBudget: number, reserveCodexCount = 2): ScoredRagChunk[] {
    const included: ScoredRagChunk[] = [];
    const includedIds = new Set<string>();
    let currentTokens = 0;

    // 1. Force Codex Inclusion: Reserve 1-2 slots for relevant Codex / Roster / Character entities
    const isCodexChunk = (c: RagChunk) => {
      const tags = (c.tags || []).map((t) => t.toLowerCase());
      const typeStr = String(c.type || '').toLowerCase();
      return (
        typeStr.includes('codex') ||
        typeStr.includes('character') ||
        c.type === 'character_profile' ||
        tags.some((t) => t.includes('codex') || t.includes('character') || t.includes('roster') || t.includes('guide'))
      );
    };

    const codexCandidates = chunks.filter((c) => isCodexChunk(c.chunk));
    let codexReserved = 0;
    for (const item of codexCandidates) {
      if (codexReserved >= reserveCodexCount) break;
      const estimate = item.chunk.tokenEstimate || 150;
      if (currentTokens + estimate <= maxBudget) {
        included.push(item);
        includedIds.add(item.chunk.id);
        currentTokens += estimate;
        codexReserved++;
      }
    }

    // 2. Fill remaining budget by score
    for (const item of chunks) {
      if (includedIds.has(item.chunk.id)) continue;
      const estimate = item.chunk.tokenEstimate || 150;
      if (currentTokens + estimate <= maxBudget) {
        included.push(item);
        includedIds.add(item.chunk.id);
        currentTokens += estimate;
      }
      if (included.length >= 10) break;
    }

    return included;
  }

  /**
   * Formats the retrieved knowledge into a rich, structured context block for Pass 1 Genesis Simulation.
   */
  private static formatSimulationPromptBlock(strategy: RagStrategyType, chunks: ScoredRagChunk[]): string {
    if (chunks.length === 0) {
      return '';
    }

    const sections: string[] = [
      `=== CẨM NANG RAG KHỞI TẠO THẾ GIỚI [CHIẾN THUẬT: ${strategy.toUpperCase()}] ===`,
      'Các quy chuẩn dưới đây được truy xuất trực tiếp từ cẩm nang gốc của Chủ Thần và bắt buộc tuân thủ khi mô phỏng:',
    ];

    chunks.forEach((item, index) => {
      const c = item.chunk;
      sections.push(
        `--- [TRI THỨC #${index + 1}: ${c.title.toUpperCase()} (Độ ưu tiên: ${c.priority}/10)] ---\n${c.text}`
      );
    });

    sections.push('=== KẾT THÚC CẨM NANG RAG KHỞI TẠO ===');
    return sections.join('\n\n');
  }

  /**
   * Extracts verified opening facts for Pass 2 (Opening Writer).
   */
  private static extractOpeningWriterFacts(chunks: ScoredRagChunk[]): string[] {
    const facts: string[] = [
      'Chuyển dịch tức thì: Nhân vật chính chọn YES sau câu hỏi về ý nghĩa sinh mạng tại Việt Nam 2026 và lập tức tỉnh lại trong thế giới phim, không có đường hầm ánh sáng hay khoảng trống siêu hình.',
      'Cảm giác vật lý sắc nét: Miêu tả trực tiếp giác quan (mặt sàn, mùi hương sát trùng/rỉ sét/ẩm ướt, nhiệt độ không khí, quần áo đời thường đang mặc, ánh sáng môi trường).',
      'Bản chất người dẫn nhập: Người đàn ông có kinh nghiệm thực chất là cá thể phục dựng của Chủ Thần sau khi đội cũ đoàn diệt; họ không biết mình đã chết và hành xử như một con người với thói quen, ám ảnh thật; TUYỆT ĐỐI KHÔNG dùng nhãn "người dẫn đường" hay "guide".',
      'Tân binh đa dạng: Nhóm người mới gồm nhiều lứa tuổi, nghề nghiệp dân sự khác nhau, bộc lộ sự bàng hoàng, nghi ngờ, hoảng loạn tự nhiên của người thường.',
      'Ranh giới tri thức: Dân bản địa thế giới phim hoàn toàn không biết về Chủ Thần hay phim ảnh; không tiết lộ kịch bản.',
      'Quy tắc kết thúc cảnh mở: Kết thúc lượt bằng một tình thế căng thẳng, thúc ép hành động; TUYỆT ĐỐI KHÔNG đặt bất kỳ câu hỏi nào ở cuối đoạn tự sự.',
    ];

    chunks.forEach((item) => {
      const title = item.chunk.title;
      if (title.toLowerCase().includes('writing') || title.toLowerCase().includes('sensory')) {
        facts.push(`Văn phong hiện thực: ${item.chunk.text.slice(0, 180)}...`);
      }
    });

    return facts;
  }

  private static normalize(str: string): string {
    return (str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }
}
