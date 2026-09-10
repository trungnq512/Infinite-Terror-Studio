import { NarrativeEntry, CodexEntry, MissionCard } from '../../types.js';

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
}

export class HierarchicalArcCompressor {
  /**
   * Compresses narrative history into 3 hierarchical layers:
   * 1. Campaign / Macro layer
   * 2. Arc / Chapter milestones layer (older turns compressed)
   * 3. Turn layer (recent 3-4 turns in full tactical detail)
   */
  compress(
    narratives: NarrativeEntry[],
    currentEventSeq: number,
    missions: MissionCard[] = [],
    codexEntries: CodexEntry[] = []
  ): HierarchicalContext {
    const sorted = [...(narratives || [])].sort((a, b) => (a.eventSeq || 0) - (b.eventSeq || 0));
    
    // Campaign Macro level summary
    const completedMissions = missions.filter((m) => m.status === 'completed');
    const deadNpcs = codexEntries.filter((c) => c.kind === 'npc' && c.tags?.includes('deceased'));
    const macroSummary = `Tiến trình thế giới: Lượt #${currentEventSeq}. Đã hoàn thành ${completedMissions.length}/${missions.length} nhiệm vụ. Số thương vong ghi nhận: ${deadNpcs.length}.`;

    // Slit into recent turns (last 3 turns) vs historical turns to be compressed
    const RECENT_TURN_WINDOW = 3;
    const historicalEntries = sorted.slice(0, Math.max(0, sorted.length - RECENT_TURN_WINDOW));
    const recentEntries = sorted.slice(Math.max(0, sorted.length - RECENT_TURN_WINDOW));

    // Compress historical turns into Arc Summaries
    const archivedArcs: ArcSummaryRecord[] = [];
    if (historicalEntries.length > 0) {
      // Chunk historical entries into 4-turn arc blocks
      const CHUNK_SIZE = 4;
      for (let i = 0; i < historicalEntries.length; i += CHUNK_SIZE) {
        const chunk = historicalEntries.slice(i, i + CHUNK_SIZE);
        const startSeq = chunk[0].eventSeq || 1;
        const endSeq = chunk[chunk.length - 1].eventSeq || startSeq;
        const arcIndex = Math.floor(i / CHUNK_SIZE) + 1;

        const summaryText = chunk
          .map((c) => `[#${c.eventSeq}] ${c.playerAction ? `Hành động: ${c.playerAction} -> ` : ''}${this.extractSalientFact(c.narrative)}`)
          .join('; ');

        const casualties = this.extractCasualties(chunk);
        const keyItems = this.extractExpendedItems(chunk);
        const canonEvents = this.extractCanonEvents(chunk);

        archivedArcs.push({
          arcId: `arc-${arcIndex}`,
          actLabel: `Phân đoạn lịch sử ${arcIndex} (Lượt #${startSeq} - #${endSeq})`,
          startEventSeq: startSeq,
          endEventSeq: endSeq,
          summaryText,
          majorCasualties: casualties,
          keyItemsExpended: keyItems,
          canonEventsTriggered: canonEvents,
        });
      }
    }

    // Detail format for recent turns
    const recentTurns: RecentTurnDetail[] = recentEntries.map((entry) => ({
      eventSeq: entry.eventSeq,
      playerAction: entry.playerAction || 'Quan sát và thăm dò tình hình',
      narrativeExcerpt: entry.narrative.length > 280 ? `${entry.narrative.slice(0, 280)}...` : entry.narrative,
      openSceneHook: entry.openSceneRef,
    }));

    return {
      campaignMacro: macroSummary,
      archivedArcs,
      recentTurns,
      uncompressedTurnCount: recentEntries.length,
    };
  }

  /**
   * Formats the 3-layer compressed context into a concise markdown section for the prompt.
   */
  formatForPrompt(compressed: HierarchicalContext): string {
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

  private extractSalientFact(narrative: string): string {
    if (!narrative) return 'Diễn biến trôi qua bình thường';
    const sentences = narrative.split(/[.\n]+/).map((s) => s.trim()).filter((s) => s.length > 10);
    return sentences.slice(0, 2).join('. ');
  }

  private extractCasualties(entries: NarrativeEntry[]): string[] {
    const deadKeywords = ['tử vong', 'bị giết', 'ngã xuống', 'thi thể', 'chết', 'hy sinh'];
    const casualties: string[] = [];
    for (const e of entries) {
      for (const kw of deadKeywords) {
        if (e.narrative.includes(kw)) {
          const match = e.narrative.match(new RegExp(`([A-ZÀ-Ỹ][a-zà-ỹ]+(?:\\s+[A-ZÀ-Ỹ][a-zà-ỹ]+)*)\\s+(?:đã\\s+)?${kw}`, 'i'));
          if (match && match[1] && !casualties.includes(match[1])) {
            casualties.push(match[1]);
          }
        }
      }
    }
    return casualties;
  }

  private extractExpendedItems(entries: NarrativeEntry[]): string[] {
    const expendKeywords = ['đã tiêu hao', 'hết đạn', 'uống', 'sử dụng hết', 'tiêu hao'];
    const items: string[] = [];
    for (const e of entries) {
      for (const kw of expendKeywords) {
        if (e.narrative.includes(kw)) {
          items.push(`Vật phẩm tiêu hao lượt #${e.eventSeq}`);
        }
      }
    }
    return items;
  }

  private extractCanonEvents(entries: NarrativeEntry[]): string[] {
    const canonKeywords = ['laser', 'còi báo động', 'đóng sập cửa', 'tự hủy', 'trực thăng', 'thang máy'];
    const events: string[] = [];
    for (const e of entries) {
      for (const kw of canonKeywords) {
        if (e.narrative.toLowerCase().includes(kw) && !events.includes(kw)) {
          events.push(`Sự kiện Canon: ${kw}`);
        }
      }
    }
    return events;
  }
}
