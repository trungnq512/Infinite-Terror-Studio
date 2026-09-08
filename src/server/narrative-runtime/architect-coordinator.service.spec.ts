// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { CampaignSnapshot } from '../../types.js';
import { ArchitectCoordinatorService } from './architect-coordinator.service.js';

const campaign = (): CampaignSnapshot => ({
  id: 'campaign-1', name: 'Lan', status: 'active', eventSeq: 4,
  sidebar: {
    eventSeq: 4,
    sceneContext: { locationLabel: 'The Hive', timeLabel: 'Ngày 1 - 17:30', updatedEventSeq: 4 },
    character: { name: 'Lan', stamina: { current: 90, max: 100 } }, attributes: {} as any,
    assets: { rewardPoints: 0, sidePlotDetails: { F: 0, D: 0, C: 0, B: 0, A: 0, S: 0, SS: 0, SSS: 0 }, lastUpdatedEventSeq: 4 },
    skillsSummary: { knownCount: 0 }, statusSummary: { activeIssueCount: 0 }, inventorySummary: { carriedCount: 1 }, codexSummary: { entryCount: 1 },
  },
  narratives: [{ eventSeq: 4, playerAction: 'Tôi quan sát', narrative: 'Hành lang tối và im lặng.', createdAt: '2026-01-01', openSceneRef: 'scene-4' }],
  missions: [{ id: 'm-1', title: 'Nhiệm vụ chính', description: '', goal: 'Thoát khỏi The Hive', reward: '1000', status: 'active' }],
  codexEntries: [{ id: 'item-knife', name: 'Dao gấp', description: 'Dao mang theo.', kind: 'item', tags: [] }],
  npcs: [],
});

describe('ArchitectCoordinatorService', () => {
  it('builds canonical retrieval for an owned item action', () => {
    const result = new ArchitectCoordinatorService().prepare({ campaign: campaign(), actionText: 'Tôi dùng Dao gấp.', expectedEventSeq: 4, idempotencyKey: 'turn-1' });
    expect(result.kind).toBe('ready');
    if (result.kind === 'ready') {
      expect(result.retrieval.queryPlan.route).toBe('use_item');
      expect(result.retrieval.authoritative.inventory).toEqual([{ entityId: 'item-knife', label: 'Dao gấp', kind: 'item' }]);
      expect(result.retrieval.queryPlan.protectedPredicates).toContain('owns');
    }
  });

  it('rejects a stale event sequence before model work', () => {
    const coordinator = new ArchitectCoordinatorService();
    coordinator.prepare({ campaign: campaign(), actionText: 'Tôi quan sát.', expectedEventSeq: 4, idempotencyKey: 'turn-1' });
    const result = coordinator.prepare({ campaign: campaign(), actionText: 'Tôi quan sát.', expectedEventSeq: 3, idempotencyKey: 'turn-2' });
    expect(result).toMatchObject({ kind: 'reject', code: 'FV-STALE-SEQUENCE' });
  });

  it('does not infer ownership from prose for an unrecorded asset', () => {
    const result = new ArchitectCoordinatorService().prepare({ campaign: campaign(), actionText: 'Tôi rút súng lục.', expectedEventSeq: 4, idempotencyKey: 'turn-1' });
    expect(result).toMatchObject({ kind: 'reject', code: 'IV-UNRECORDED-ASSET' });
  });

  it('rejects a committed idempotency key', () => {
    const coordinator = new ArchitectCoordinatorService();
    const first = coordinator.prepare({ campaign: campaign(), actionText: 'Tôi quan sát.', expectedEventSeq: 4, idempotencyKey: 'turn-1' });
    expect(first.kind).toBe('ready');
    if (first.kind === 'ready') coordinator.commit({ ...first.campaign, eventSeq: 5 }, first.request);

    const result = coordinator.prepare({ campaign: campaign(), actionText: 'Tôi quan sát.', expectedEventSeq: 5, idempotencyKey: 'turn-1' });
    expect(result).toMatchObject({ kind: 'reject', code: 'FV-DUPLICATE-TURN' });
  });
});
