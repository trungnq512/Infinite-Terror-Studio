import { describe, it, expect } from 'vitest';
import { NpcAutonomousAgentService } from './npc-autonomous-agent.service.js';
import { CampaignSnapshot } from '../../types.js';

describe('NpcAutonomousAgentService.detectSurroundingNpcs', () => {
  const baseCampaign: CampaignSnapshot = {
    id: 'test_camp',
    name: 'Chiến dịch thử nghiệm',
    status: 'active',
    eventSeq: 5,
    missions: [],
    codexEntries: [],
    sidebar: {
      eventSeq: 5,
      sceneContext: {
        timeLabel: '12:00',
        locationLabel: 'Phòng riêng của Trung',
        locationDetail: 'Không gian cá nhân tại Không Gian Chủ Thần',
        updatedEventSeq: 5
      },
      character: { name: 'Trung' },
      attributes: {} as any,
      assets: {} as any,
      skillsSummary: {} as any,
      statusSummary: {} as any,
      inventorySummary: {} as any,
      codexSummary: {} as any
    },
    npcs: [
      {
        npcId: 'squad_1',
        npcName: 'Trương Kiệt',
        npcType: 'squad_teammate',
        status: 'active',
        trust: 60,
        affection: 50,
        description: 'Cựu binh luân hồi',
        skills: ['Xạ kích']
      },
      {
        npcId: 'squad_2',
        npcName: 'Chiêm Lam',
        npcType: 'squad_teammate',
        status: 'active',
        trust: 55,
        affection: 60,
        description: 'Tác chiến hỗ trợ',
        skills: ['Phân tích']
      }
    ],
    narratives: [
      {
        eventSeq: 4,
        playerAction: 'Tôi trở về phòng riêng của mình và đóng chặt cửa lại.',
        narrative: 'Trung quay trở về căn phòng riêng của mình trong Không Gian Chủ Thần, cánh cửa đóng sầm lại, cách biệt hoàn toàn với quảng trường bên ngoài.',
        createdAt: '2026-10-26T00:00:00Z',
        openSceneRef: ''
      }
    ]
  };

  it('recognizes player alone in private room with no NPCs around', () => {
    const action = 'Tôi ngồi xếp bằng trên giường, tập trung luyện hóa nguồn oán khí Natre thành bảo bối hộ thể.';
    const result = NpcAutonomousAgentService.detectSurroundingNpcs(baseCampaign, action);

    expect(result.isPlayerAlone).toBe(true);
    expect(result.surroundingNpcs.length).toBe(0);
    expect(result.reason).toContain('phòng riêng');
  });

  it('does not trigger NPC presence when player uses words like "bảo bối" in their room', () => {
    const action = 'Tôi kiểm tra bảo bối hộ thân và bảo quản thuốc trị thương cẩn thận.';
    const result = NpcAutonomousAgentService.detectSurroundingNpcs(baseCampaign, action);

    expect(result.isPlayerAlone).toBe(true);
    expect(result.surroundingNpcs.length).toBe(0);
  });

  it('detects NPC presence when an NPC was invited and is in the room', () => {
    const campaignWithNpcInRoom: CampaignSnapshot = {
      ...baseCampaign,
      narratives: [
        {
          eventSeq: 4,
          playerAction: 'Tôi mời Chiêm Lam vào phòng riêng để bàn chiến thuật.',
          narrative: 'Chiêm Lam bước vào phòng riêng của Trung, ngồi xuống ghế và quan sát xung quanh.',
          createdAt: '2026-10-26T00:00:00Z',
          openSceneRef: ''
        }
      ]
    };

    const action = 'Tôi hỏi Chiêm Lam về cách kích hoạt kết giới.';
    const result = NpcAutonomousAgentService.detectSurroundingNpcs(campaignWithNpcInRoom, action);

    expect(result.isPlayerAlone).toBe(false);
    expect(result.surroundingNpcs.length).toBe(1);
    expect(result.surroundingNpcs[0].npcName).toBe('Chiêm Lam');
  });

  it('detects surrounding squad teammates when at the God Space plaza', () => {
    const plazaCampaign: CampaignSnapshot = {
      ...baseCampaign,
      sidebar: {
        ...baseCampaign.sidebar,
        sceneContext: {
          timeLabel: '12:00',
          locationLabel: 'Quảng trường Chủ Thần',
          locationDetail: 'Bên dưới Quả cầu Chủ Thần khổng lồ',
          updatedEventSeq: 5
        }
      },
      narratives: [
        {
          eventSeq: 4,
          playerAction: 'Tôi bước ra quảng trường Chủ Thần tập hợp cùng mọi người.',
          narrative: 'Trương Kiệt và Chiêm Lam đang đứng trước Quả cầu Chủ Thần, quay sang gật đầu chào Trung.',
          createdAt: '2026-10-26T00:00:00Z',
          openSceneRef: ''
        }
      ]
    };

    const action = 'Tôi bước lại gần Trương Kiệt và hỏi kinh nghiệm qua màn.';
    const result = NpcAutonomousAgentService.detectSurroundingNpcs(plazaCampaign, action);

    expect(result.isPlayerAlone).toBe(false);
    expect(result.surroundingNpcs.length).toBeGreaterThan(0);
    expect(result.surroundingNpcs.some(n => n.npcName === 'Trương Kiệt')).toBe(true);
  });
});
