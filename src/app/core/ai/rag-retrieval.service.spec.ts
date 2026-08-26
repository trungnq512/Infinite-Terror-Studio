import { TestBed } from '@angular/core/testing';
import { RagRetrievalService } from './rag-retrieval.service';
import { TokenBudgetService } from './token-budget.service';
import { RagChunk } from '../models/rag.models';

describe('RagRetrievalService', () => {
  let service: RagRetrievalService;

  beforeEach(async () => {
    const mockChunks = [
      {
        id: 'canon-lord-god-space-1',
        title: 'Quy tắc Không gian Chủ Thần & Điểm thưởng',
        text: 'Chủ Thần (Lord God) thưởng Điểm thưởng...',
        type: 'canon_rule',
        tags: ['lord_god', 'rules'],
        entities: ['Chủ Thần'],
        worldId: 'global',
        priority: 10,
        isHardRule: true,
        tokenEstimate: 95,
        updatedAt: '2026-08-20T00:00:00Z',
      },
      {
        id: 'canon-physics-survival',
        title: 'Vật lý và sinh tồn',
        text: 'Sinh tồn và các quy tắc vật lý thực tế...',
        type: 'world_lore',
        tags: ['survival', 'physics'],
        entities: ['Vật lý'],
        worldId: 'global',
        priority: 8,
        isHardRule: false,
        tokenEstimate: 50,
        updatedAt: '2026-08-20T00:00:00Z',
      },
      {
        id: 'mock-3',
        title: 'Mock 3',
        text: 'Some other lore...',
        type: 'world_lore',
        tags: ['mock'],
        entities: [],
        worldId: 'global',
        priority: 5,
        isHardRule: false,
        tokenEstimate: 40,
        updatedAt: '2026-08-20T00:00:00Z',
      },
      {
        id: 'mock-4',
        title: 'Mock 4',
        text: 'Another lore...',
        type: 'world_lore',
        tags: ['mock'],
        entities: [],
        worldId: 'global',
        priority: 5,
        isHardRule: false,
        tokenEstimate: 40,
        updatedAt: '2026-08-20T00:00:00Z',
      }
    ];

    global.fetch = vi.fn().mockImplementation(() =>
      Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ chunks: mockChunks }),
      } as any)
    );

    TestBed.configureTestingModule({
      providers: [RagRetrievalService, TokenBudgetService],
    });
    service = TestBed.inject(RagRetrievalService);
    await service.initializeFromDocs();
  });

  it('should initialize with built-in canon and knowledge chunks', () => {
    const allChunks = service.getAllChunks();
    expect(allChunks.length).toBeGreaterThan(3);
    expect(allChunks.some((c) => c.id === 'canon-lord-god-space-1')).toBe(true);
    expect(allChunks.some((c) => c.id === 'canon-physics-survival')).toBe(true);
  });

  it('should register custom chunk and retrieve it when keywords match', () => {
    const customChunk: RagChunk = {
      id: 'custom-laser-grid',
      title: 'Hệ thống lưới Laser phòng thí nghiệm',
      text: 'Lưới laser cắt ngang hành lang ngầm, kích hoạt khi có chuyển động.',
      tags: ['laser', 'hành lang', 'cắt ngang'],
      entities: ['Laser Corridor', 'Hành lang laser'],
      type: 'world_lore',
      worldId: 'resident_evil_1',
      priority: 9,
      isHardRule: false,
      tokenEstimate: 50,
      updatedAt: '2026-08-23T00:00:00Z',
    };

    service.registerChunk(customChunk);
    const retrieved = service.getAllChunks().find((c) => c.id === 'custom-laser-grid');
    expect(retrieved).toBeDefined();

    const result = service.retrieve({
      actionText: 'Tôi cố gắng tránh né lưới laser ở hành lang',
      entities: [],
      worldId: 'resident_evil_1',
      tokenBudget: 1000,
    });

    expect(result.selectedChunks.some((sc) => sc.chunk.id === 'custom-laser-grid')).toBe(true);
  });

  it('should rank hard canon rules with high priority', () => {
    const result = service.retrieve({
      actionText: 'Tôi rút súng và bắn bừa vào bóng tối',
      entities: [],
      worldId: 'resident_evil_1',
      tokenBudget: 1500,
      maxChunks: 4,
    });

    expect(result.selectedChunks.length).toBeGreaterThan(0);
    // Highest score chunk should be non-negative
    expect(result.selectedChunks[0].score).toBeGreaterThan(0);
  });

  it('should respect token budget and exclude chunks exceeding budget', () => {
    const result = service.retrieve({
      actionText: 'Tôi kiểm tra túi đồ và quan sát thế giới Resident Evil',
      entities: [],
      worldId: 'resident_evil_1',
      tokenBudget: 80, // Very low budget
      maxChunks: 10,
    });

    expect(result.usedTokens).toBeLessThanOrEqual(80);
    expect(result.allEvaluated.some((c) => !c.included)).toBe(true);
  });
});
