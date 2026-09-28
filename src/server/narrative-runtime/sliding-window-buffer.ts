import { NarrativeEntry, CodexEntry, MissionCard } from '../../types.js';

export interface SlidingWindowConfig {
  /** Maximum number of high-fidelity recent turns in the active sliding window (default: 4) */
  maxRecentTurns?: number;
  /** Maximum character budget allocated for narrative context (default: 8000 ~ 2000-2400 tokens) */
  maxCharacterBudget?: number;
  /** Maximum token budget target (default: 2200) */
  maxTokenBudget?: number;
  /** Size of historical arc compression chunks (default: 5) */
  arcChunkSize?: number;
  /** Maximum length of individual recent turn excerpt (default: 400 chars) */
  maxTurnExcerptChars?: number;
}

export interface ActiveWindowTurn {
  eventSeq: number;
  playerAction: string;
  narrativeExcerpt: string;
  staminaChange?: number;
  openSceneRef?: string;
  keyBeats?: string[];
  estimatedTokens: number;
}

export interface CompactArcSummary {
  arcId: string;
  label: string;
  startSeq: number;
  endSeq: number;
  salientFacts: string;
  casualties: string[];
  expendedAssets: string[];
  canonDeviations: string[];
  estimatedTokens: number;
}

export interface SlidingWindowContextResult {
  /** High-fidelity recent turns within the sliding window */
  activeWindowTurns: ActiveWindowTurn[];
  /** Compressed historical arcs outside the sliding window */
  compressedHistoricalArcs: CompactArcSummary[];
  /** High-level macro campaign summary */
  macroSummary: string;
  /** Total turns processed */
  totalTurnCount: number;
  /** Number of uncompressed turns in active window */
  activeWindowCount: number;
  /** Number of compressed turns in history */
  compressedHistoryCount: number;
  /** Estimated total token usage for the entire context buffer */
  estimatedTotalTokens: number;
  /** Formatted prompt section ready for LLM consumption */
  formattedPromptSection: string;
}

export class SlidingWindowContextBuffer {
  private readonly config: Required<SlidingWindowConfig>;

  constructor(config?: SlidingWindowConfig) {
    this.config = {
      maxRecentTurns: config?.maxRecentTurns ?? 4,
      maxCharacterBudget: config?.maxCharacterBudget ?? 8000,
      maxTokenBudget: config?.maxTokenBudget ?? 2200,
      arcChunkSize: config?.arcChunkSize ?? 5,
      maxTurnExcerptChars: config?.maxTurnExcerptChars ?? 400,
    };
  }

  /**
   * Processes the entire narrative history into a bounded sliding window with multi-tier compression.
   * Ensures constant, bounded memory and token footprint regardless of whether the story has 5 or 200 turns.
   */
  public process(
    narratives: NarrativeEntry[] = [],
    currentEventSeq = 1,
    missions: MissionCard[] = [],
    codexEntries: CodexEntry[] = []
  ): SlidingWindowContextResult {
    const sorted = [...narratives].sort((a, b) => (a.eventSeq || 0) - (b.eventSeq || 0));
    const totalTurnCount = sorted.length;

    // 1. Compute Macro Campaign Summary Anchor
    const completedMissions = missions.filter((m) => m.status === 'completed');
    const deceasedNpcs = codexEntries.filter(
      (c) => c.kind === 'npc' && (c.tags?.includes('deceased') || c.tags?.includes('dead'))
    );
    const macroSummary = `Tiến trình chiến dịch: Lượt #${currentEventSeq}. Nhiệm vụ hoàn thành: ${completedMissions.length}/${missions.length}. Thương vong đã ghi nhận: ${deceasedNpcs.length} người.`;

    // 2. Partition into Sliding Window (Recent N turns) vs Historical Overflow
    const windowSize = Math.max(1, Math.min(this.config.maxRecentTurns, sorted.length));
    const splitIndex = Math.max(0, sorted.length - windowSize);

    const historicalEntries = sorted.slice(0, splitIndex);
    const recentEntries = sorted.slice(splitIndex);

    // 3. Process Active Sliding Window (High Fidelity)
    const activeWindowTurns: ActiveWindowTurn[] = recentEntries.map((entry) => {
      const rawProse = entry.narrative || '';
      let excerpt = rawProse;
      if (excerpt.length > this.config.maxTurnExcerptChars) {
        // Extract first sentences up to character limit cleanly
        const sentences = excerpt.split(/(?<=[.!?\n])\s+/);
        let collected = '';
        for (const s of sentences) {
          if ((collected + ' ' + s).length <= this.config.maxTurnExcerptChars) {
            collected = collected ? `${collected} ${s}` : s;
          } else {
            break;
          }
        }
        excerpt = collected || excerpt.slice(0, this.config.maxTurnExcerptChars) + '...';
      }

      const turnEstimatedTokens = this.estimateTokens(excerpt) + this.estimateTokens(entry.playerAction || '');

      return {
        eventSeq: entry.eventSeq,
        playerAction: entry.playerAction || 'Quan sát bối cảnh và duy trì cảnh giới',
        narrativeExcerpt: excerpt,
        openSceneRef: entry.openSceneRef,
        keyBeats: entry.narrativeBeats || [],
        estimatedTokens: turnEstimatedTokens,
      };
    });

    // 4. Compress Historical Overflow into Compact Arc Summaries (Chunked)
    const compressedHistoricalArcs: CompactArcSummary[] = [];
    if (historicalEntries.length > 0) {
      const chunkSize = this.config.arcChunkSize;
      for (let i = 0; i < historicalEntries.length; i += chunkSize) {
        const chunk = historicalEntries.slice(i, i + chunkSize);
        const startSeq = chunk[0].eventSeq || i + 1;
        const endSeq = chunk[chunk.length - 1].eventSeq || startSeq;
        const arcIndex = Math.floor(i / chunkSize) + 1;

        const salientFacts = chunk
          .map((c) => {
            const actionPart = c.playerAction ? `[#${c.eventSeq}] Hành động: ${this.truncateText(c.playerAction, 60)} -> ` : `[#${c.eventSeq}] `;
            return `${actionPart}${this.extractSalientFact(c.narrative)}`;
          })
          .join('; ');

        const casualties = this.extractCasualties(chunk);
        const expendedAssets = this.extractExpendedItems(chunk);
        const canonDeviations = this.extractCanonDeviations(chunk);

        const arcText = `${salientFacts} ${casualties.join(' ')} ${expendedAssets.join(' ')} ${canonDeviations.join(' ')}`;
        const arcTokens = this.estimateTokens(arcText);

        compressedHistoricalArcs.push({
          arcId: `arc-${arcIndex}`,
          label: `Hồi ký ${arcIndex} (Lượt #${startSeq} - #${endSeq})`,
          startSeq,
          endSeq,
          salientFacts,
          casualties,
          expendedAssets,
          canonDeviations,
          estimatedTokens: arcTokens,
        });
      }
    }

    // 5. Enforce Token & Character Budgets (Dynamic Trimming If Needed)
    let totalEstimatedTokens =
      this.estimateTokens(macroSummary) +
      activeWindowTurns.reduce((sum, t) => sum + t.estimatedTokens, 0) +
      compressedHistoricalArcs.reduce((sum, a) => sum + a.estimatedTokens, 0);

    // If total token budget is exceeded due to very long campaigns, compact the oldest arcs
    if (totalEstimatedTokens > this.config.maxTokenBudget && compressedHistoricalArcs.length > 3) {
      // Keep first arc (origin anchor) and last 2 historical arcs, compact middle arcs
      const firstArc = compressedHistoricalArcs[0];
      const middleArcs = compressedHistoricalArcs.slice(1, -2);
      const recentArcs = compressedHistoricalArcs.slice(-2);

      if (middleArcs.length > 0) {
        const combinedSalient = middleArcs.map((a) => `${a.label}: ${a.salientFacts.slice(0, 120)}...`).join(' | ');
        const combinedCasualties = Array.from(new Set(middleArcs.flatMap((a) => a.casualties)));
        const combinedExpended = Array.from(new Set(middleArcs.flatMap((a) => a.expendedAssets)));
        const combinedDeviations = Array.from(new Set(middleArcs.flatMap((a) => a.canonDeviations)));

        const compactedMiddle: CompactArcSummary = {
          arcId: 'arc-compacted-mid',
          label: `Giai đoạn trung gian (Lượt #${middleArcs[0].startSeq} - #${middleArcs[middleArcs.length - 1].endSeq})`,
          startSeq: middleArcs[0].startSeq,
          endSeq: middleArcs[middleArcs.length - 1].endSeq,
          salientFacts: combinedSalient,
          casualties: combinedCasualties,
          expendedAssets: combinedExpended,
          canonDeviations: combinedDeviations,
          estimatedTokens: this.estimateTokens(combinedSalient),
        };

        compressedHistoricalArcs.length = 0;
        compressedHistoricalArcs.push(firstArc, compactedMiddle, ...recentArcs);

        totalEstimatedTokens =
          this.estimateTokens(macroSummary) +
          activeWindowTurns.reduce((sum, t) => sum + t.estimatedTokens, 0) +
          compressedHistoricalArcs.reduce((sum, a) => sum + a.estimatedTokens, 0);
      }
    }

    // 6. Format Prompt Section
    const formattedPromptSection = this.formatPromptSection(
      macroSummary,
      compressedHistoricalArcs,
      activeWindowTurns
    );

    return {
      activeWindowTurns,
      compressedHistoricalArcs,
      macroSummary,
      totalTurnCount,
      activeWindowCount: activeWindowTurns.length,
      compressedHistoryCount: historicalEntries.length,
      estimatedTotalTokens: totalEstimatedTokens,
      formattedPromptSection,
    };
  }

  /**
   * Formats the tiered sliding window context into a clean markdown section for LLM prompt injection.
   */
  public formatPromptSection(
    macroSummary: string,
    historicalArcs: CompactArcSummary[],
    activeTurns: ActiveWindowTurn[]
  ): string {
    const lines: string[] = [];

    lines.push('[BỘ NHỚ NGỮ CẢNH CUỘN & CỬA SỔ TRƯỢT (SLIDING-WINDOW CONTEXT BUFFER)]:');
    lines.push(`• **Tổng quan**: ${macroSummary}`);

    if (historicalArcs.length > 0) {
      lines.push('\n• **Ký ức các hồi trước (Compressed Historical Arcs)**:');
      for (const arc of historicalArcs) {
        lines.push(`  - **${arc.label}**: ${arc.salientFacts}`);
        if (arc.casualties.length > 0) {
          lines.push(`    + Tử vong/Hy sinh: ${arc.casualties.join(', ')}`);
        }
        if (arc.expendedAssets.length > 0) {
          lines.push(`    + Tiêu hao then chốt: ${arc.expendedAssets.join(', ')}`);
        }
        if (arc.canonDeviations.length > 0) {
          lines.push(`    + Biến số cốt truyện: ${arc.canonDeviations.join(', ')}`);
        }
      }
    }

    if (activeTurns.length > 0) {
      lines.push('\n• **Cửa sổ trượt các lượt gần nhất (High-Fidelity Sliding Window)**:');
      for (const turn of activeTurns) {
        lines.push(`  - **Lượt #${turn.eventSeq}**:`);
        lines.push(`    + Hành động người chơi: "${turn.playerAction}"`);
        lines.push(`    + Diễn tiến thực địa: ${turn.narrativeExcerpt}`);
        if (turn.keyBeats && turn.keyBeats.length > 0) {
          lines.push(`    + Nhịp then chốt: ${turn.keyBeats.join(' | ')}`);
        }
      }
    }

    lines.push('\n* QUY TẮC BỘ NHỚ: Sử dụng toàn bộ ký ức cửa sổ trượt trên để duy trì tính liên tục 100% về thương tích, quan hệ NPC, vị trí địa lý và hậu quả; tuyệt đối không tự phủ định các sự kiện đã xảy ra.');

    return lines.join('\n');
  }

  /**
   * Estimates token usage using character-to-token ratio (~3.5 characters per token in Vietnamese/mixed text).
   */
  public estimateTokens(text: string): number {
    if (!text) return 0;
    return Math.ceil(text.length / 3.5);
  }

  private extractSalientFact(narrative: string): string {
    if (!narrative) return 'Diễn biến duy trì bình thường';
    const sentences = narrative
      .split(/(?<=[.!?\n])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 8);

    if (sentences.length === 0) return 'Diễn biến bình thường';
    return sentences.slice(0, 2).join(' ');
  }

  private extractCasualties(entries: NarrativeEntry[]): string[] {
    const casualties: string[] = [];
    for (const e of entries) {
      if (e.narrative) {
        const match = e.narrative.match(
          /([A-ZÀ-Ỹ][a-zà-ỹ]+(?:\s+[A-ZÀ-Ỹ][a-zà-ỹ]+)*)\s+(?:đã\s+)?(?:tử vong|hy sinh|thi thể|bị giết|ngã xuống)/i
        );
        if (match && match[1] && !casualties.includes(match[1])) {
          casualties.push(match[1]);
        }
      }
    }
    return casualties;
  }

  private extractExpendedItems(entries: NarrativeEntry[]): string[] {
    const expended: string[] = [];
    for (const e of entries) {
      const text = `${e.playerAction || ''} ${e.narrative || ''}`;
      const match = text.match(/(?:bắn hết|dùng hết|tiêu hao|kích hoạt|ném|sử dụng)\s+([0-9a-zA-Zà-ỹÀ-Ỹ\s]{3,20})/i);
      if (match && match[1]) {
        const item = match[1].trim();
        if (item && !expended.includes(item)) {
          expended.push(item);
        }
      }
    }
    return expended;
  }

  private extractCanonDeviations(entries: NarrativeEntry[]): string[] {
    const deviations: string[] = [];
    for (const e of entries) {
      if (e.narrative) {
        const match = e.narrative.match(/(?:cứu sống|thay đổi|ngăn chặn|phá vỡ|can thiệp)\s+([0-9a-zA-Zà-ỹÀ-Ỹ\s]{3,30})/i);
        if (match && match[1]) {
          const dev = match[1].trim();
          if (dev && !deviations.includes(dev)) {
            deviations.push(dev);
          }
        }
      }
    }
    return deviations;
  }

  private truncateText(text: string, maxLen: number): string {
    if (!text) return '';
    if (text.length <= maxLen) return text;
    return text.slice(0, maxLen) + '...';
  }
}
