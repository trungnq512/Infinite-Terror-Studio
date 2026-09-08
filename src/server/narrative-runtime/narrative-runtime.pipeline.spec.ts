// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { CampaignSnapshot } from '../../types.js';
import { NarrativeDirectorService, ContextSelectorService } from './narrative-director.service.js';
import { NarrativeValidatorService } from './narrative-validator.service.js';
import { StateDeltaExtractorService } from './state-delta-extractor.service.js';
import { projectStoryState } from './story-state.schemas.js';

const campaign: CampaignSnapshot = {
  id: 'campaign-1', name: 'Lan', status: 'active', eventSeq: 4,
  sidebar: { eventSeq: 4, sceneContext: { locationLabel: 'The Hive', timeLabel: 'Ngày 1 - 17:30', updatedEventSeq: 4 }, character: { name: 'Lan', stamina: { current: 90, max: 100 } }, attributes: {} as any, assets: { rewardPoints: 0, sidePlotDetails: { F: 0, D: 0, C: 0, B: 0, A: 0, S: 0, SS: 0, SSS: 0 }, lastUpdatedEventSeq: 4 }, skillsSummary: { knownCount: 0 }, statusSummary: { activeIssueCount: 0 }, inventorySummary: { carriedCount: 1 }, codexSummary: { entryCount: 1 } },
  narratives: [{ eventSeq: 4, playerAction: 'Tôi quan sát', narrative: 'Hành lang tối và im lặng.', createdAt: '2026-01-01', openSceneRef: 'scene-4' }],
  missions: [{ id: 'm-1', title: 'Nhiệm vụ chính', description: '', goal: 'Thoát khỏi The Hive', reward: '1000', status: 'active', isMainMission: true }],
  codexEntries: [{ id: 'item-knife', name: 'Dao gấp', description: 'Dao mang theo.', kind: 'item', tags: [] }], npcs: [],
};

const request = { schemaVersion: 1 as const, campaignId: campaign.id, expectedEventSeq: 4, actionText: 'Tôi dùng Dao gấp.', idempotencyKey: 'turn-1' };
const retrieval = { schemaVersion: 1 as const, campaignId: campaign.id, baseEventSeq: 4, queryPlan: { route: 'use_item' as const, actionText: request.actionText, referencedEntities: [], protectedPredicates: ['owns', 'can_use'] as Array<'owns' | 'can_use'> }, authoritative: { scene: { locationLabel: 'The Hive', timeLabel: 'Ngày 1 - 17:30' }, inventory: [], skills: [], activeMissions: [], visibleNpcs: [] }, episodicEvidence: [], exclusions: [] };

describe('state-centric narrative pipeline', () => {
  it('selects canonical state before supporting retrieval', () => {
    const state = projectStoryState(campaign);
    const contract = new NarrativeDirectorService().buildContract(state, request, retrieval);
    const pack = new ContextSelectorService().select(state, contract, retrieval);
    expect(pack.state.inventory.map((item) => item.id)).toEqual(['item-knife']);
    expect(pack.contract.continuityChecks).toEqual(['owns', 'can_use']);
    expect(pack.activeThreads[0].id).toBe('mission:m-1');
  });

  it('rejects stale or invalid deltas before legacy mutation', () => {
    const delta = new StateDeltaExtractorService().fromSimulation({ sidebarDelta: { staminaChange: -25 }, missionDelta: { update: [{ id: 'missing', status: 'completed' }] } }, 3);
    const result = new NarrativeValidatorService().validateDelta(delta, campaign);
    expect(result.valid).toBe(false);
    expect(result.issues.map((issue) => issue.code)).toEqual(expect.arrayContaining(['DV-STALE-BASE', 'DV-FATIGUE-RANGE', 'DV-UNKNOWN-MISSION']));
  });
});
