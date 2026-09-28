import { NarrativeEntry, CodexEntry, MissionCard } from '../../types.js';
import {
  SlidingWindowContextBuffer,
  SlidingWindowConfig,
  SlidingWindowContextResult,
  ActiveWindowTurn,
  CompactArcSummary,
} from './sliding-window-buffer.js';

export interface ArcSummaryRecord {
  arcId: string;
  actLabel: string;
  startEventSeq: number;
  endEventSeq: number;
  summaryText: string;
  majorCasualties: string[];
  keyItemsExpended: string[];
  canonEventsTriggered: string[];
}

export interface RecentTurnDetail {
  eventSeq: number;
  playerAction: string;
  narrativeExcerpt: string;
  staminaChange?: number;
  openSceneHook?: string;
}

export interface HierarchicalContext {
  campaignMacro: string;
  archivedArcs: ArcSummaryRecord[];
  recentTurns: RecentTurnDetail[];
  uncompressedTurnCount: number;
  slidingWindowResult?: SlidingWindowContextResult;
}

export class HierarchicalArcCompressor {
  private readonly buffer: SlidingWindowContextBuffer;

  constructor(config?: SlidingWindowConfig) {
    this.buffer = new SlidingWindowContextBuffer(config);
  }

  /**
   * Compresses narrative history into hierarchical sliding window layers:
   * 1. Campaign / Macro layer
   * 2. Arc / Chapter milestones layer (older turns compressed)
   * 3. Turn layer (recent 3-4 turns in full tactical detail within sliding window)
   */
  compress(
    narratives: NarrativeEntry[],
    currentEventSeq: number,
    missions: MissionCard[] = [],
    codexEntries: CodexEntry[] = []
  ): HierarchicalContext {
    const windowResult = this.buffer.process(narratives, currentEventSeq, missions, codexEntries);

    const archivedArcs: ArcSummaryRecord[] = windowResult.compressedHistoricalArcs.map((arc) => ({
      arcId: arc.arcId,
      actLabel: arc.label,
      startEventSeq: arc.startSeq,
      endEventSeq: arc.endSeq,
      summaryText: arc.salientFacts,
      majorCasualties: arc.casualties,
      keyItemsExpended: arc.expendedAssets,
      canonEventsTriggered: arc.canonDeviations,
    }));

    const recentTurns: RecentTurnDetail[] = windowResult.activeWindowTurns.map((turn) => ({
      eventSeq: turn.eventSeq,
      playerAction: turn.playerAction,
      narrativeExcerpt: turn.narrativeExcerpt,
      openSceneHook: turn.openSceneRef,
    }));

    return {
      campaignMacro: windowResult.macroSummary,
      archivedArcs,
      recentTurns,
      uncompressedTurnCount: windowResult.activeWindowCount,
      slidingWindowResult: windowResult,
    };
  }

  /**
   * Formats the compressed sliding window context into a concise markdown section for the prompt.
   */
  formatForPrompt(compressed: HierarchicalContext): string {
    if (compressed.slidingWindowResult) {
      return compressed.slidingWindowResult.formattedPromptSection;
    }

    const lines: string[] = [];
    lines.push(`### [BỐI CẢNH TỔNG QUAN CHIẾN DỊCH]`);
    lines.push(compressed.campaignMacro);

    if (compressed.archivedArcs.length > 0) {
      lines.push(`\n### [KÝ ỨC CÁC PHÂN ĐOẠN TRƯỚC (COMPRESSED ARCS)]`);
      for (const arc of compressed.archivedArcs) {
        lines.push(`- **${arc.actLabel}**: ${arc.summaryText}`);
        if (arc.majorCasualties.length > 0) {
          lines.push(`  + Thương vong: ${arc.majorCasualties.join(', ')}`);
        }
        if (arc.canonEventsTriggered.length > 0) {
          lines.push(`  + Sự kiện Canon đã kích hoạt: ${arc.canonEventsTriggered.join(', ')}`);
        }
      }
    }

    lines.push(`\n### [CÁC LƯỢT HÀNH ĐỘNG GẦN NHẤT (HIGH-FIDELITY RECENT TURNS)]`);
    for (const turn of compressed.recentTurns) {
      lines.push(`- **Lượt #${turn.eventSeq}**`);
      lines.push(`  + Người chơi: "${turn.playerAction}"`);
      lines.push(`  + Diễn biến: ${turn.narrativeExcerpt}`);
    }

    return lines.join('\n');
  }
}
