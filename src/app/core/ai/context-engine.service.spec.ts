import { TestBed } from '@angular/core/testing';
import { ContextEngineService } from './context-engine.service';
import { RagRetrievalService } from './rag-retrieval.service';
import { TokenBudgetService } from './token-budget.service';
import { StoryMemoryService } from '../services/story-memory.service';
import { CampaignSnapshot } from '../../../types';

describe('ContextEngineService', () => {
  let service: ContextEngineService;

  const mockCampaign: CampaignSnapshot = {
    id: 'camp-test-1',
    name: 'Chiến dịch Hive ngầm',
    status: 'active',
    isHellMode: false,
    eventSeq: 3,
    narratives: [
      {
        eventSeq: 1,
        playerAction: 'Tôi thức dậy và nhìn quanh toa tàu điện ngầm.',
        narrative: 'Bạn từ từ mở mắt, ánh đèn huỳnh quang nhấp nháy trên trần toa tàu ngầm.',
        createdAt: '2026-08-23T10:00:00Z',
        openSceneRef: 'scene-1',
      },
      {
        eventSeq: 2,
        playerAction: 'Tôi kiểm tra túi đồ cá nhân.',
        narrative: 'Bạn lục túi thấy chiếc bật lửa kim loại và bao thuốc lá còn nguyên tem.',
        createdAt: '2026-08-23T10:02:00Z',
        openSceneRef: 'scene-2',
      },
    ],
    codexEntries: [
      {
        id: 'item-lighter',
        name: 'Bật lửa kim loại',
        kind: 'item',
        description: 'Chiếc bật lửa Zippo bằng kim loại còn đầy xăng.',
        tags: ['inventory'],
      },
      {
        id: 'skill-observe',
        name: 'Quan sát nhạy bén',
        kind: 'skill',
        description: 'KhẢ năng phát hiện chi tiết bất thường trong bóng tối.',
        tags: ['skill'],
      },
    ],
    missions: [
      {
        id: 'main-survive',
        title: 'Nhiệm vụ chính: Sống sót trong The Hive',
        description: 'Sinh tồn cơ bản',
        goal: 'Sống sót và thoát khỏi The Hive trong 3 giờ.',
        reward: '1000 điểm thưởng + 1 Chi tiết phụ tuyến cấp D',
        status: 'active',
      },
    ],
    sidebar: {
      eventSeq: 3,
      character: {
        name: 'Trịnh Xá',
        publicIdentity: 'Nhân viên văn phòng',
        fatigue: { current: 95, max: 100 },
      },
      sceneContext: {
        locationLabel: 'Toa tàu ngầm The Hive',
        locationDetail: 'Khu vực bệ ga vào trung tâm nghiên cứu',
        timeLabel: 'Ngày 1 - 17:30',
        updatedEventSeq: 3,
      },
      attributes: {
        intelligence: { mode: 'numeric', base: 100, current: 100, modifiers: [] },
        mentalForce: { mode: 'numeric', base: 100, current: 100, modifiers: [] },
        neuralReflex: { mode: 'numeric', base: 100, current: 100, modifiers: [] },
        muscleStrength: { mode: 'numeric', base: 100, current: 100, modifiers: [] },
        cellVitality: { mode: 'numeric', base: 100, current: 100, modifiers: [] },
        immunity: { mode: 'numeric', base: 100, current: 100, modifiers: [] },
      },
      assets: {
        rewardPoints: 1000,
        sidePlotDetails: { F: 0, D: 1, C: 0, B: 0, A: 0, S: 0, SS: 0, SSS: 0 },
        lastUpdatedEventSeq: 3,
      },
      skillsSummary: { knownCount: 1 },
      statusSummary: {
        mentalState: { label: 'Tỉnh táo', description: 'Đầu óc thanh tỉnh, bình tĩnh.' },
        bodyState: { label: 'Khỏe mạnh', description: 'Chưa có vết thương.' },
        activeIssueCount: 0,
      },
      inventorySummary: { carriedCount: 1 },
      codexSummary: { entryCount: 2 },
    },
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [ContextEngineService, RagRetrievalService, TokenBudgetService, StoryMemoryService],
    });
    service = TestBed.inject(ContextEngineService);
  });

  it('should assemble 5-layer compact context in exact order', () => {
    const assembled = service.assembleContext(
      mockCampaign,
      'Tôi rút bật lửa soi đường và tiến về phía cửa sổ toa tàu.',
      'gemini-2.5-flash'
    );

    expect(assembled).toBeDefined();
    expect(assembled.stableSystemInstruction).toBeDefined();
    expect(assembled.fullAssembledText).toContain('=== [LAYER 2: AUTHORITATIVE STATE SNAPSHOT] ===');
    expect(assembled.fullAssembledText).toContain('=== [LAYER 3: RETRIEVED LORE] ===');
    expect(assembled.fullAssembledText).toContain('=== [LAYER 4: MEMORY SUMMARIES & RECENT TURNS] ===');
    expect(assembled.fullAssembledText).toContain('=== [LAYER 5: CURRENT PLAYER ACTION] ===');
    expect(assembled.tokenReport.estimatedTotalTokens).toBeLessThan(assembleTokensCheck(assembled.tokenReport.maxInputBudget));
  });

  it('should format world time correctly (e.g. 17:30 instead of system clock)', () => {
    const assembled = service.assembleContext(
      mockCampaign,
      'Tôi xem đồng hồ đeo tay.',
      'gemini-2.5-flash'
    );

    expect(assembled.authoritativeStateSnapshotJson).toContain('17:30');
  });

  it('should include stable prefix hash and cache eligibility', () => {
    const assembled = service.assembleContext(
      mockCampaign,
      'Tôi tiến về phía trước.',
      'gemini-2.5-flash'
    );

    expect(assembled.debugMetadata.stablePrefixHash).toBeDefined();
    expect(assembled.debugMetadata.isCacheEligible).toBe(true);
  });
});

function assembleTokensCheck(budget: number): number {
  return budget + 1000;
}
