import { TestBed } from '@angular/core/testing';
import { CampaignSnapshot } from '../../../types';
import { StoryMemoryService } from './story-memory.service';

describe('StoryMemoryService', () => {
  let storage: Record<string, string>;

  beforeEach(() => {
    storage = {};
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      value: {
        getItem: vi.fn((key: string) => storage[key] ?? null),
        setItem: vi.fn((key: string, value: string) => {
          storage[key] = value;
        }),
        removeItem: vi.fn((key: string) => {
          delete storage[key];
        }),
        clear: vi.fn(() => {
          storage = {};
        }),
      },
    });

    TestBed.resetTestingModule();
  });

  function campaign(id: string, eventSeq: number, name = id): CampaignSnapshot {
    return {
      id,
      name,
      status: 'active',
      eventSeq,
      sidebar: {
        eventSeq,
        sceneContext: {
          timeLabel: 'Ngày 1',
          locationLabel: 'The Hive',
          updatedEventSeq: eventSeq,
        },
        character: { name },
        attributes: {
          intelligence: { mode: 'numeric', current: 100, modifiers: [] },
          mentalForce: { mode: 'numeric', current: 100, modifiers: [] },
          neuralReflex: { mode: 'numeric', current: 100, modifiers: [] },
          muscleStrength: { mode: 'numeric', current: 100, modifiers: [] },
          cellVitality: { mode: 'numeric', current: 100, modifiers: [] },
          immunity: { mode: 'numeric', current: 100, modifiers: [] },
        },
        assets: {
          rewardPoints: 0,
          sidePlotDetails: { F: 0, D: 0, C: 0, B: 0, A: 0, S: 0, SS: 0, SSS: 0 },
          lastUpdatedEventSeq: eventSeq,
        },
        skillsSummary: { knownCount: 0 },
        statusSummary: { activeIssueCount: 0 },
        inventorySummary: { carriedCount: 0 },
        codexSummary: { entryCount: 0 },
      },
      narratives: [],
      missions: [],
      codexEntries: [],
    };
  }

  function createService() {
    TestBed.configureTestingModule({});
    return TestBed.inject(StoryMemoryService);
  }

  it('saveCampaign() persists to localStorage', () => {
    const service = createService();
    const saved = campaign('cmp-1', 1, 'Campaign 1');

    service.saveCampaign(saved);

    expect(JSON.parse(storage['it.story-rag.v1.campaign.cmp-1']).name).toBe('Campaign 1');
    expect(JSON.parse(storage['it.story-rag.v1.campaigns.index'])).toEqual(['cmp-1']);
  });

  it('getCampaign(id) retrieves by id', () => {
    const saved = campaign('cmp-2', 2, 'Campaign 2');
    storage['it.story-rag.v1.campaign.cmp-2'] = JSON.stringify(saved);

    const service = createService();

    expect(service.getCampaign('cmp-2')).toEqual(saved);
  });

  it('deleteCampaign(id) removes from index and storage', () => {
    storage['it.story-rag.v1.campaign.cmp-3'] = JSON.stringify(campaign('cmp-3', 3));
    storage['it.story-rag.v1.campaigns.index'] = JSON.stringify(['cmp-3']);
    const service = createService();

    service.deleteCampaign('cmp-3');

    expect(storage['it.story-rag.v1.campaign.cmp-3']).toBeUndefined();
    expect(JSON.parse(storage['it.story-rag.v1.campaigns.index'])).toEqual([]);
  });

  it('refreshList() returns sorted campaigns', () => {
    const first = campaign('cmp-1', 1, 'Older');
    const second = campaign('cmp-2', 5, 'Newer');
    storage['it.story-rag.v1.campaign.cmp-1'] = JSON.stringify(first);
    storage['it.story-rag.v1.campaign.cmp-2'] = JSON.stringify(second);
    storage['it.story-rag.v1.campaigns.index'] = JSON.stringify(['cmp-1', 'cmp-2']);
    const service = createService();

    const list = service.refreshList();

    expect(list.map((item) => item.id)).toEqual(['cmp-2', 'cmp-1']);
  });

  it('campaigns signal reflects current state', () => {
    const service = createService();

    service.saveCampaign(campaign('cmp-1', 1));
    service.saveCampaign(campaign('cmp-2', 4));

    expect(service.campaigns().map((item) => item.id)).toEqual(['cmp-2', 'cmp-1']);
  });
});
