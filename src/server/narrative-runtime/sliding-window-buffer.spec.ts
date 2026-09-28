import { describe, it, expect } from 'vitest';
import { SlidingWindowContextBuffer } from './sliding-window-buffer.js';
import { NarrativeEntry, CodexEntry, MissionCard } from '../../types.js';

describe('SlidingWindowContextBuffer', () => {
  const createMockNarratives = (count: number): NarrativeEntry[] => {
    return Array.from({ length: count }, (_, idx) => {
      const seq = idx + 1;
      return {
        eventSeq: seq,
        playerAction: `Hành động của lượt #${seq}: Di chuyển và khảo sát khu vực`,
        narrative: `Đoạn văn tự sự của lượt #${seq}. Nhân vật tiến vào căn phòng tối. Không khí lạnh buốt và có mùi ẩm mốc. Tiếng kim loại va chạm vang lên từ phía xa.`,
        createdAt: new Date().toISOString(),
        openSceneRef: `scene-${seq}`,
        narrativeBeats: [`Nhịp sự kiện lượt ${seq}`],
      };
    });
  };

  it('correctly processes short narrative history (within sliding window)', () => {
    const buffer = new SlidingWindowContextBuffer({ maxRecentTurns: 4 });
    const mockNarratives = createMockNarratives(3);

    const result = buffer.process(mockNarratives, 3);

    expect(result.totalTurnCount).toBe(3);
    expect(result.activeWindowCount).toBe(3);
    expect(result.compressedHistoryCount).toBe(0);
    expect(result.compressedHistoricalArcs.length).toBe(0);
    expect(result.activeWindowTurns.length).toBe(3);
    expect(result.formattedPromptSection).toContain('[BỘ NHỚ NGỮ CẢNH CUỘN & CỬA SỔ TRƯỢT');
    expect(result.formattedPromptSection).toContain('Lượt #3');
  });

  it('correctly splits into high-fidelity sliding window and compressed historical arcs for long histories', () => {
    const buffer = new SlidingWindowContextBuffer({ maxRecentTurns: 4, arcChunkSize: 5 });
    const mockNarratives = createMockNarratives(15);

    const result = buffer.process(mockNarratives, 15);

    expect(result.totalTurnCount).toBe(15);
    expect(result.activeWindowCount).toBe(4);
    expect(result.compressedHistoryCount).toBe(11);
    expect(result.compressedHistoricalArcs.length).toBeGreaterThan(0);
    expect(result.activeWindowTurns.map((t) => t.eventSeq)).toEqual([12, 13, 14, 15]);
    expect(result.formattedPromptSection).toContain('Ký ức các hồi trước (Compressed Historical Arcs)');
    expect(result.formattedPromptSection).toContain('Cửa sổ trượt các lượt gần nhất (High-Fidelity Sliding Window)');
  });

  it('estimates token usage and keeps budget within limits', () => {
    const buffer = new SlidingWindowContextBuffer({ maxTokenBudget: 2000 });
    const mockNarratives = createMockNarratives(50);

    const result = buffer.process(mockNarratives, 50);

    expect(result.estimatedTotalTokens).toBeLessThan(3000);
    expect(result.formattedPromptSection.length).toBeGreaterThan(100);
  });

  it('extracts casualties and deceased NPCs in macro and arc summaries', () => {
    const buffer = new SlidingWindowContextBuffer({ maxRecentTurns: 2 });
    const narratives: NarrativeEntry[] = [
      {
        eventSeq: 1,
        playerAction: 'Bắn súng yểm trợ',
        narrative: 'Kaplan đã hy sinh sau khi bị trúng đạn của quái vật.',
        createdAt: new Date().toISOString(),
        openSceneRef: 'scene-1',
      },
      {
        eventSeq: 2,
        playerAction: 'Rút lui',
        narrative: 'Tiểu đội rút vào đường hầm ngầm.',
        createdAt: new Date().toISOString(),
        openSceneRef: 'scene-2',
      },
      {
        eventSeq: 3,
        playerAction: 'Khóa cửa',
        narrative: 'Cánh cửa thép đóng chặt lại.',
        createdAt: new Date().toISOString(),
        openSceneRef: 'scene-3',
      },
    ];

    const deceasedNpc: CodexEntry = {
      id: 'npc-kaplan',
      name: 'Kaplan',
      kind: 'npc',
      tags: ['deceased'],
      description: 'Cựu binh đã tử vong',
    };

    const result = buffer.process(narratives, 3, [], [deceasedNpc]);

    expect(result.macroSummary).toContain('1 người');
    expect(result.compressedHistoricalArcs[0]?.casualties).toContain('Kaplan');
  });

  it('handles empty narrative history gracefully without errors', () => {
    const buffer = new SlidingWindowContextBuffer();
    const result = buffer.process([], 1, [], []);

    expect(result.totalTurnCount).toBe(0);
    expect(result.activeWindowCount).toBe(0);
    expect(result.compressedHistoryCount).toBe(0);
    expect(result.activeWindowTurns).toEqual([]);
    expect(result.compressedHistoricalArcs).toEqual([]);
    expect(result.formattedPromptSection).toContain('[BỘ NHỚ NGỮ CẢNH CUỘN & CỬA SỔ TRƯỢT');
  });

  it('extracts expended assets and canon deviations accurately', () => {
    const buffer = new SlidingWindowContextBuffer({ maxRecentTurns: 1 });
    const narratives: NarrativeEntry[] = [
      {
        eventSeq: 1,
        playerAction: 'Dùng hết bình xịt cầm máu và ném lựu đạn khói',
        narrative: 'Người chơi đã cứu sống nhân vật phụ và thay đổi kịch bản nguyên tác.',
        createdAt: new Date().toISOString(),
        openSceneRef: 'scene-1',
      },
      {
        eventSeq: 2,
        playerAction: 'Chạy về phía trước',
        narrative: 'Đoạn đường phía trước không có quái vật.',
        createdAt: new Date().toISOString(),
        openSceneRef: 'scene-2',
      },
    ];

    const result = buffer.process(narratives, 2);
    expect(result.compressedHistoricalArcs.length).toBe(1);
    expect(result.compressedHistoricalArcs[0].expendedAssets.length).toBeGreaterThan(0);
    expect(result.compressedHistoricalArcs[0].canonDeviations.length).toBeGreaterThan(0);
  });

  it('strictly bounds token footprint for 100+ turns through multi-tier compaction', () => {
    const buffer = new SlidingWindowContextBuffer({ maxTokenBudget: 2200, maxRecentTurns: 4, arcChunkSize: 5 });
    const mockNarratives = createMockNarratives(100);

    const result = buffer.process(mockNarratives, 100);

    expect(result.totalTurnCount).toBe(100);
    expect(result.activeWindowCount).toBe(4);
    expect(result.compressedHistoryCount).toBe(96);
    expect(result.estimatedTotalTokens).toBeLessThan(3500);
    expect(result.formattedPromptSection).toBeDefined();
  });
});
