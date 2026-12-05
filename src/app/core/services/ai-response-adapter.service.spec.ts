import { AIResponseAdapter } from './ai-response-adapter.service.js';
import {
  MalformedPacketError,
  CURRENT_ENVELOPE_VERSION,
} from '../models/narrative-turn-envelope.model.js';
import { CampaignSnapshot } from '../../../types.js';

describe('AIResponseAdapter', () => {
  const sampleValidResponseJson = {
    version: '3.0.0',
    packetType: 'turn_response',
    narrative: {
      sceneDescription: 'Khói mù và ánh đèn đỏ lập lòe trong toa tàu ngầm.',
      dialogue: 'Trương Kiệt: "Tất cả tập hợp, không được rời xa đội hình!"',
      godSystemAnnouncements: ['[00:04:45] Nhiệm vụ chính bắt đầu: Sống sót trong The Hive.'],
      choices: ['Tiến lên phía trước', 'Kiểm tra trang bị cá nhân'],
      timestamp: 'Ngày 1 - 00:06',
      location: 'The Hive - Toa tàu B2',
      stopPoint: 'Bạn sẽ làm gì tiếp theo?',
    },
    stateDeltas: {
      staminaDelta: -4,
      fatigueAccumulation: 4,
      rewardPointsDelta: 100,
      sidePlotDeltas: {
        F: 0,
        D: 1,
        C: 0,
        B: 0,
        A: 0,
        S: 0,
        SS: 0,
        SSS: 0,
      },
      statusConditionsAdded: [
        { name: 'Cảnh giác', severity: 'minor', description: 'Tập trung cao độ vào môi trường' },
      ],
      statusConditionsRemoved: ['Choáng váng'],
      itemsAdded: [{ name: 'Hộp tiếp đạn 9mm', quantity: 2, kind: 'item', durability: { current: 100, max: 100 } }],
      itemsRemoved: ['Băng gạc cứu thương'],
    },
    codexEntities: {
      recognizedEntities: [
        {
          id: 'npc-truong-kiet',
          name: 'Trương Kiệt',
          type: 'character',
          description: 'Cựu binh dày dạn kinh nghiệm.',
        },
      ],
    },
    tacticalMap: {
      gridWidth: 880,
      gridHeight: 540,
      playerPosition: { x: 440, y: 270 },
      sectors: [
        {
          id: 'sec-1',
          name: 'Toa tàu',
          code: 'TRAIN-A',
          type: 'train',
          description: 'Khoang tàu ngầm hướng vào The Hive',
          isCurrentLocation: true,
        },
      ],
      entities: [
        {
          id: 'tac-1',
          name: 'Zombie',
          x: 480,
          y: 270,
          type: 'hostile',
          isHostile: true,
        },
      ],
    },
    skills: [
      {
        id: 'skill-1',
        name: 'Bắn súng quân sự',
        level: 1,
        proficiency: 15,
        unlocked: true,
        description: 'Kỹ năng sử dụng vũ khí tiêu chuẩn.',
      },
    ],
    missions: [
      {
        id: 'mission-main-1',
        title: 'Nhiệm vụ chính: Sống sót',
        description: 'Sống sót trong 3 giờ tại The Hive.',
        type: 'main',
        status: 'active',
        reward: '1.000 điểm thưởng; 1 Chi tiết phụ tuyến cấp D',
        rewardPoints: 1000,
        sidePlotDetails: {
          F: 0,
          D: 1,
          C: 0,
          B: 0,
          A: 0,
          S: 0,
          SS: 0,
          SSS: 0,
        },
      },
    ],
    status: {
      turnCount: 2,
      currentDangerLevel: 'Cực hạn',
      phase: 'active',
    },
  };

  it('should successfully adapt a valid raw object payload', () => {
    const result = AIResponseAdapter.adapt(sampleValidResponseJson);
    expect(result.isValid).toBe(true);
    expect(result.envelope.version).toBe('3.0.0');
    expect(result.envelope.packetType).toBe('turn_response');
    expect(result.envelope.narrative.sceneDescription).toContain('Khói mù');
    expect(result.envelope.stateDeltas.staminaDelta).toBe(-4);
    expect(result.envelope.stateDeltas.fatigueAccumulation).toBe(4);
    expect(result.envelope.stateDeltas.rewardPointsDelta).toBe(100);
    expect(result.envelope.stateDeltas.sidePlotDeltas.D).toBe(1);
    expect(result.envelope.stateDeltas.sidePlotDeltas.F).toBe(0);
    expect(result.envelope.stateDeltas.itemsAdded.length).toBe(1);
    expect(result.envelope.stateDeltas.itemsAdded[0].durability).toEqual({ current: 100, max: 100 });
    expect(result.envelope.missions?.[0].sidePlotDetails?.D).toBe(1);
    expect(result.envelope.codexEntities.recognizedEntities.length).toBe(1);
  });

  it('should extract and adapt payload wrapped in markdown code fence', () => {
    const markdownString = '```json\n' + JSON.stringify(sampleValidResponseJson, null, 2) + '\n```';
    const result = AIResponseAdapter.adapt(markdownString);
    expect(result.isValid).toBe(true);
    expect(result.repaired).toBe(true);
    expect(result.envelope.narrative.sceneDescription).toContain('Khói mù');
  });

  it('should repair trailing commas and unclosed brackets in slightly truncated JSON', () => {
    const badJson = `
    {
      "version": "3.0.0",
      "packetType": "turn_response",
      "narrative": {
        "sceneDescription": "Tiếng bước chân vang lên dồn dập sau cánh cửa thép.",
        "godSystemAnnouncements": ["[Cảnh báo: Licker xuất hiện]"],
      },
      "stateDeltas": {
        "staminaDelta": -12,
      }
    `; // Missing closing brace
    const result = AIResponseAdapter.adapt(badJson);
    expect(result.repaired).toBe(true);
    expect(result.envelope.narrative.sceneDescription).toContain('Tiếng bước chân');
    expect(result.envelope.stateDeltas.staminaDelta).toBe(-12);
  });

  it('should handle completely malformed or empty payloads gracefully', () => {
    const result = AIResponseAdapter.adapt('This is definitely not json at all { [ }');
    expect(result.isValid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.envelope).toBeDefined();
    expect(result.envelope.narrative.sceneDescription).toBeDefined();
  });

  it('should throw MalformedPacketError when calling parseAndValidate with invalid payload in strict mode', () => {
    expect(() => {
      AIResponseAdapter.parseAndValidate(null, true);
    }).toThrowError(MalformedPacketError);
  });

  it('should symmetrically generate a valid turn_request from campaign snapshot', () => {
    const mockCampaign: CampaignSnapshot = {
      id: 'camp-test-123',
      name: 'Chiến dịch The Hive',
      status: 'active',
      eventSeq: 3,
      narratives: [
        {
          eventSeq: 3,
          playerAction: 'Tiến lên',
          narrative: 'Tiểu đội đang đứng trước lối vào Red Queen chamber.',
          createdAt: new Date().toISOString(),
          openSceneRef: 'scene-3',
          godSystemAnnouncement: '[Đếm ngược: 02:45:00]',
        },
      ],
      sidebar: {
        character: { name: 'Lê Minh' } as any,
        sceneContext: {
          timeLabel: 'Ngày 1 - 00:30',
          locationLabel: 'The Hive - Phòng Red Queen',
        } as any,
      } as any,
      codexEntries: [
        {
          id: 'item-1',
          name: 'Súng MP5',
          kind: 'item',
          description: 'Súng tiểu liên tiêu chuẩn',
          tags: ['weapon'],
        },
      ],
      missions: [
        {
          id: 'm-1',
          title: 'Vô hiệu hóa Red Queen',
          description: 'Cắt đường truyền dữ liệu máy chủ',
          status: 'active',
          goal: 'Cắt máy chủ',
          reward: '1000 điểm',
          failurePenalty: 'Xóa sổ',
          isMainMission: true,
          deadline: '02:00:00',
        },
      ],
    };

    const requestEnvelope = AIResponseAdapter.toAIRequest(mockCampaign, 'Tiếp cận bảng điều khiển');

    expect(requestEnvelope.version).toBe(CURRENT_ENVELOPE_VERSION);
    expect(requestEnvelope.packetType).toBe('turn_request');
    expect(requestEnvelope.narrative.playerAction).toBe('Tiếp cận bảng điều khiển');
    expect(requestEnvelope.narrative.timestamp).toBe('Ngày 1 - 00:30');
    expect(requestEnvelope.narrative.location).toBe('The Hive - Phòng Red Queen');
    expect(requestEnvelope.codexEntities.recognizedEntities.length).toBe(1);
    expect(requestEnvelope.codexEntities.recognizedEntities[0].name).toBe('Súng MP5');
    expect(requestEnvelope.missions?.length).toBe(1);
    expect(requestEnvelope.stateDeltas.staminaDelta).toBe(0);
    expect(requestEnvelope.stateDeltas.fatigueAccumulation).toBe(0);
    expect(requestEnvelope.stateDeltas.sidePlotDeltas.F).toBe(0);
    expect(requestEnvelope.stateDeltas.sidePlotDeltas.D).toBe(0);
    expect(requestEnvelope.stateDeltas.sidePlotDeltas.SSS).toBe(0);
    expect((requestEnvelope.stateDeltas as any).hpDelta).toBeUndefined();
    expect((requestEnvelope.stateDeltas as any).mpDelta).toBeUndefined();
    expect(requestEnvelope.status.turnCount).toBe(3);
  });
});
