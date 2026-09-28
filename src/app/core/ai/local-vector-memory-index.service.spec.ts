import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { LocalVectorMemoryIndexService } from './local-vector-memory-index.service';
import { IndexedDbStorageService } from '../services/indexed-db-storage.service';
import { EmbeddingIndexCoordinatorService } from './embedding-index-coordinator.service';
import { TokenBudgetService } from './token-budget.service';
import { CampaignSnapshot } from '../../../types';
import { NarrativeVectorChunk } from '../models/narrative-vector.models';

describe('LocalVectorMemoryIndexService', () => {
  let service: LocalVectorMemoryIndexService;
  let indexedDbMock: any;
  let mockStoredChunks: NarrativeVectorChunk[] = [];

  const mockCampaign: CampaignSnapshot = {
    id: 'campaign-resident-evil-1',
    name: 'Sinh tồn Biệt thự Spencer',
    status: 'active',
    eventSeq: 10,
    narratives: [
      {
        eventSeq: 1,
        playerAction: 'Tỉnh dậy trên toa tàu điện ngầm và quan sát Trương Kiệt',
        narrative: 'Mặt sàn toa tàu lạnh buốt, tiếng rít kim loại ken két vang lên khi đoàn tàu lao qua đường hầm ngầm.',
        narrativeBeats: ['Thức tỉnh trên tàu ngầm', 'Gặp Trương Kiệt'],
        createdAt: '2026-08-23T10:00:00Z',
        openSceneRef: 'scene-1',
      },
      {
        eventSeq: 3,
        playerAction: 'Tìm thấy chìa khóa đồng gỉ sét dưới gầm bàn phòng điều khiển',
        narrative: 'Bạn cúi người luồn tay vào khe hẹp và chạm phải một chùm chìa khóa đồng rỉ sét khắc biểu tượng gia tộc Spencer.',
        narrativeBeats: ['Thu thập chìa khóa Spencer'],
        createdAt: '2026-08-23T10:06:00Z',
        openSceneRef: 'scene-3',
      },
      {
        eventSeq: 5,
        playerAction: 'Đồng đội Kaplan phá khóa cửa phòng thí nghiệm B',
        narrative: 'Kaplan dùng máy giải mã điện tử mở tung cánh cửa hợp kim, mùi hóa chất sát trùng nồng nặc xộc vào mũi.',
        narrativeBeats: ['Mở cửa phòng thí nghiệm B'],
        createdAt: '2026-08-23T10:12:00Z',
        openSceneRef: 'scene-5',
      },
      {
        eventSeq: 8,
        playerAction: 'Tiêu diệt Zombie trong hành lang laser bằng súng lục M9',
        narrative: 'Tiếng nổ đanh thép của khẩu súng lục xé toạc màn đêm, sinh vật biến dị ngã gục xuống sàn vương vãi máu đen.',
        narrativeBeats: ['Hạ gục Zombie hành lang'],
        createdAt: '2026-08-23T10:20:00Z',
        openSceneRef: 'scene-8',
      },
      {
        eventSeq: 10,
        playerAction: 'Tôi chuẩn bị mở cánh cửa sắt bị khóa bằng chùm chìa khóa cũ',
        narrative: 'Trước mặt bạn là cánh cửa sắt kiên cố dẫn vào khu hỏa thiêu bí mật.',
        createdAt: '2026-08-23T10:25:00Z',
        openSceneRef: 'scene-10',
      },
    ],
    episodicSummaries: [
      {
        chapterIndex: 1,
        title: 'Hồi 1: Lượt 1 đến 5',
        startEventSeq: 1,
        endEventSeq: 5,
        summary: 'Tiểu đội tiến vào lòng đất, tìm thấy chìa khóa bí mật và đột nhập phòng thí nghiệm B.',
        keyMilestones: ['Chìa khóa Spencer', 'Phòng thí nghiệm B'],
      },
    ],
    codexEntries: [
      {
        id: 'item_chia_khoa_spencer',
        name: 'Chìa khóa đồng Spencer',
        kind: 'item',
        description: 'Chìa khóa gỉ sét mở các cửa sắt khu thí nghiệm phía tây.',
        tags: ['item', 'inventory', 'key'],
      },
    ],
    missions: [
      {
        id: 'mission_song_sot',
        title: 'Nhiệm vụ chính: Thoát khỏi The Hive',
        goal: 'Sống sót và đến được ga xe lửa trong 3 giờ.',
        reward: '1.000 điểm thưởng; 1 Chi tiết phụ tuyến cấp D',
        status: 'active',
        isMain: true,
      } as any,
    ],
    sidebar: {
      sceneContext: {
        locationLabel: 'The Hive - Tầng hầm B2',
        timeLabel: 'Ngày 1 - 00:30',
      },
    } as any,
  };

  beforeEach(() => {
    mockStoredChunks = [];

    indexedDbMock = {
      getNarrativeVectorChunks: vi.fn().mockImplementation(async (campId: string) => {
        return mockStoredChunks.filter((c) => c.campaignId === campId);
      }),
      saveNarrativeVectorChunksBatch: vi.fn().mockImplementation(async (chunks: NarrativeVectorChunk[]) => {
        mockStoredChunks.push(...chunks);
      }),
      deleteNarrativeVectorChunks: vi.fn().mockImplementation(async (campId: string) => {
        mockStoredChunks = mockStoredChunks.filter((c) => c.campaignId !== campId);
      }),
    };

    TestBed.configureTestingModule({
      providers: [
        LocalVectorMemoryIndexService,
        TokenBudgetService,
        EmbeddingIndexCoordinatorService,
        { provide: IndexedDbStorageService, useValue: indexedDbMock },
      ],
    });

    service = TestBed.inject(LocalVectorMemoryIndexService);
  });

  it('should create the LocalVectorMemoryIndexService', () => {
    expect(service).toBeTruthy();
  });

  it('should index campaign narrative turns, chapter arcs, and codex discoveries incrementally', async () => {
    const count = await service.indexCampaignNarrative(mockCampaign);
    expect(count).toBeGreaterThan(0);
    expect(indexedDbMock.saveNarrativeVectorChunksBatch).toHaveBeenCalled();

    // Second run with identical campaign data should recognize existing chunks and not re-embed
    const secondRunCount = await service.indexCampaignNarrative(mockCampaign);
    expect(secondRunCount).toBe(0);
  });

  it('should retrieve relevant memories matching query with high semantic similarity and entity overlap', async () => {
    await service.indexCampaignNarrative(mockCampaign);

    const results = await service.retrieveRelevantNarrativeMemories({
      campaignId: mockCampaign.id,
      queryText: 'Tôi tra chìa khóa đồng Spencer vào ổ khóa cửa sắt',
      entities: ['Chìa khóa đồng Spencer', 'The Hive'],
      activeWindowMinSeq: 7, // turns before 7 are outside the sliding window
      topK: 3,
      minSimilarity: 0.15,
      tokenBudget: 500,
    });

    expect(results.length).toBeGreaterThan(0);

    // The turn with chìa khóa (Turn 3) or item codex should be retrieved
    const keyMatch = results.find((r) => r.chunk.text.includes('chìa khóa') || r.chunk.title.includes('Chìa khóa'));
    expect(keyMatch).toBeDefined();
    if (keyMatch) {
      expect(keyMatch.isOutsideSlidingWindow).toBe(true);
      expect(keyMatch.similarity).toBeGreaterThan(0);
    }
  });

  it('should prioritize memories outside the active sliding window to prevent historical amnesia', async () => {
    await service.indexCampaignNarrative(mockCampaign);

    // Query synchronous cache
    const results = service.queryCachedMemoriesSync({
      campaignId: mockCampaign.id,
      queryText: 'Tôi muốn nhớ lại cánh cửa phòng thí nghiệm B do Kaplan mở',
      entities: ['Kaplan', 'phòng thí nghiệm B'],
      activeWindowMinSeq: 7, // Turns 1, 3, 5 are outside window; turns 8, 10 are inside window
      topK: 3,
      minSimilarity: 0.1,
      tokenBudget: 600,
    });

    expect(results.length).toBeGreaterThan(0);
    const outsideMemories = results.filter((r) => r.isOutsideSlidingWindow);
    expect(outsideMemories.length).toBeGreaterThan(0);
  });

  it('should format retrieved supplementary vector memories into a structured markdown prompt section', () => {
    const mockMemories = [
      {
        chunk: {
          id: 'nvc_test_turn_3',
          campaignId: 'camp-1',
          eventSeq: 3,
          type: 'narrative_turn' as const,
          title: 'Lượt #3: Tìm chìa khóa',
          text: '[Lượt #3] Hành động: Nhặt chìa khóa đồng. Diễn biến: Tìm thấy chìa khóa dưới gầm bàn.',
          embedding: [0.1, 0.2],
          entities: ['Chìa khóa đồng'],
          tokenEstimate: 30,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        similarity: 0.85,
        combinedScore: 0.92,
        isOutsideSlidingWindow: true,
      },
    ];

    const formatted = service.formatSupplementaryContext(mockMemories);
    expect(formatted).toContain('TRUY XUẤT KÝ ỨC NGỮ NGHĨA NGOÀI VÙNG TRƯỢT');
    expect(formatted).toContain('Lượt #3: Tìm chìa khóa');
    expect(formatted).toContain('Nhặt chìa khóa đồng');
  });

  it('should clear campaign vector memory upon campaign deletion', async () => {
    await service.indexCampaignNarrative(mockCampaign);
    await service.clearCampaignVectors(mockCampaign.id);

    expect(indexedDbMock.deleteNarrativeVectorChunks).toHaveBeenCalledWith(mockCampaign.id);
  });
});
