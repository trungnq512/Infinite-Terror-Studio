import { describe, it, expect, beforeEach } from 'vitest';
import { EntityRecognitionLinkingService } from './entity-recognition-linking.service';
import { CampaignSnapshot } from '../../../types';

describe('EntityRecognitionLinkingService', () => {
  let service: EntityRecognitionLinkingService;

  beforeEach(() => {
    service = new EntityRecognitionLinkingService();
    localStorage.clear();
  });

  const mockCampaign: CampaignSnapshot = {
    id: 'test-campaign-123',
    name: 'Chiến dịch thử nghiệm',
    status: 'active',
    eventSeq: 2,
    sidebar: {
      eventSeq: 2,
      sceneContext: {
        timeLabel: 'Ngày 1',
        locationLabel: 'The Hive',
        locationDetail: 'Tầng B2',
        updatedEventSeq: 2,
      },
      character: { name: 'Trịnh Xá', publicIdentity: 'Nhân viên văn phòng' },
      attributes: {} as any,
      assets: {} as any,
      skillsSummary: { knownCount: 0 },
      statusSummary: { activeIssueCount: 0 },
      inventorySummary: { carriedCount: 0 },
      codexSummary: { entryCount: 3 },
    },
    narratives: [
      {
        eventSeq: 1,
        playerAction: 'Thức tỉnh',
        narrative: 'Trịnh Xá tỉnh dậy trên toa tàu cùng với Trương Kiệt. Trương Kiệt cảnh báo về Red Queen và T-Virus.',
        createdAt: new Date().toISOString(),
        openSceneRef: 'scene-1',
      },
      {
        eventSeq: 2,
        playerAction: 'Tiến vào The Hive',
        narrative: 'Trịnh Xá cầm Súng Lục Sa Mạc và đi cùng Trương Kiệt vào The Hive.',
        createdAt: new Date().toISOString(),
        openSceneRef: 'scene-2',
      },
    ],
    missions: [
      {
        id: 'm1',
        title: 'Sống sót qua 24 giờ',
        description: 'Nhiệm vụ sinh tồn tại The Hive',
        goal: 'Sống sót trong The Hive cho tới khi hết giờ',
        status: 'active',
        difficulty: 'D',
        reward: '1000 điểm',
      },
    ],
    codexEntries: [
      {
        id: 'c1',
        name: 'Trương Kiệt',
        kind: 'npc',
        description: 'Cựu binh dày dạn kinh nghiệm, người hướng dẫn tân thủ',
        tags: ['npc', 'dong-doi', 'resident-evil'],
      },
      {
        id: 'c2',
        name: 'The Hive',
        kind: 'location',
        description: 'Căn cứ nghiên cứu ngầm của tập đoàn Umbrella',
        tags: ['location', 'umbrella', 'resident-evil'],
      },
      {
        id: 'c3',
        name: 'Súng Lục Sa Mạc',
        kind: 'item',
        description: 'Vũ khí bán tự động uy lực lớn',
        tags: ['item', 'vu-khi', 'nhiệm-vụ'],
      },
    ],
  };

  it('extracts structured graph containing nodes from codex, missions, and story state', () => {
    const graph = service.processCampaignGraph(mockCampaign);
    expect(graph).toBeDefined();
    expect(graph.nodes.length).toBeGreaterThanOrEqual(4);

    const nodeNames = graph.nodes.map(n => n.name);
    expect(nodeNames).toContain('Trương Kiệt');
    expect(nodeNames).toContain('The Hive');
    expect(nodeNames).toContain('Súng Lục Sa Mạc');
    expect(nodeNames).toContain('Sống sót qua 24 giờ');
  });

  it('creates edges with weighted strength based on co-occurrence and shared tags', () => {
    const graph = service.processCampaignGraph(mockCampaign);
    expect(graph.edges.length).toBeGreaterThan(0);

    // Trương Kiệt and The Hive share tag 'resident-evil' and co-occur in narrative
    const hasRelation = graph.edges.some(
      e => (e.source.includes('c1') && e.target.includes('c2')) || (e.source.includes('c2') && e.target.includes('c1'))
    );
    expect(hasRelation).toBe(true);
  });

  it('persists graph cache in localStorage and retrieves correctly', () => {
    const graph1 = service.processCampaignGraph(mockCampaign);
    const cached = service.getGraph(mockCampaign.id);
    expect(cached).toEqual(graph1);
  });
});
