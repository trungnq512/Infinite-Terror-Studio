import { describe, it, expect } from 'vitest';
import { AuditorLightService } from './auditor-light.service.js';
import { ResolvedTurnPacket } from './prompt-builder.service.js';

describe('AuditorLightService', () => {
  const basePacket: ResolvedTurnPacket = {
    turnKind: 'action',
    playerAction: 'Tôi tiến về phía trước',
    styleMode: 'serious',
    contentMode: 'non_18_plus',
    observableScene: { location: 'Hành lang B' },
    knowledgeBoundary: {},
    approvedFacts: [],
    visibleEntities: [],
    officialRosterProjection: [],
    operationalGroups: [],
    sceneAssociations: [],
    stopPoint: 'Dừng khi người chơi đối mặt nguy cơ.',
    targetWordRange: { min: 500, max: 1000 },
    approvedStatePatch: {
      badStatuses: [{ label: 'Gãy xương đùi' }],
      staminaChange: -10,
      discoveredCodex: [],
    },
    approvedGodSystemAnnouncement: null,
    relevantCodexEntries: [{ kind: 'item', name: 'Súng lục Desert Eagle' }],
  };

  it('detects physical contradiction when character has severe fracture but moves effortlessly', () => {
    const contradictoryProse = 'Trịnh Xá bị gãy xương đùi nhưng vẫn thoăn thoắt nhảy qua chướng ngại vật.';
    const report = AuditorLightService.audit(contradictoryProse, basePacket);

    expect(report.passed).toBe(true); // Warning level
    expect(report.issues.some((i) => i.code === 'AUDIT-PHYSICAL-CONTRADICTION')).toBe(true);
  });

  it('detects hallucinated items in inventory ledger', () => {
    const proseWithBazooka = 'Anh ta lôi từ sau lưng ra một khẩu bazooka hạng nặng và bắn nát cánh cửa.';
    const report = AuditorLightService.audit(proseWithBazooka, basePacket);

    expect(report.issues.some((i) => i.code === 'AUDIT-INVENTORY-HALLUCINATION')).toBe(true);
  });

  it('detects memory leak and formats correctly', () => {
    const leakedProse = 'Hành lang tối đen. <think>Đây là suy nghĩ AI</think> Cửa sắt hé mở.';
    const report = AuditorLightService.audit(leakedProse, basePacket);

    expect(report.passed).toBe(false);
    expect(report.issues.some((i) => i.code === 'AUDIT-MEMORY-LEAK')).toBe(true);
  });

  it('sanitizes trailing question mark according to Open Scene Protocol', () => {
    const questionProse = 'Cánh cửa sắt từ từ mở ra, để lộ bóng đen khổng lồ. Liệu bạn có chạy không?';
    const report = AuditorLightService.audit(questionProse, basePacket);

    expect(report.issues.some((i) => i.code === 'AUDIT-OPEN-SCENE-QUESTION')).toBe(true);
    expect(report.sanitizedProse).toBeDefined();
    expect(report.sanitizedProse?.endsWith('.')).toBe(true);
  });
});
