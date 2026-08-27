import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { convertToParamMap, provideRouter, Router, ActivatedRoute } from '@angular/router';
import { of } from 'rxjs';
import { CampaignSnapshot, ProviderProfile } from '../../../types';
import { HostApiService } from '../../core/services/host-api.service';
import { HostPreferencesService } from '../../core/services/host-preferences.service';
import { StoryMemoryService } from '../../core/services/story-memory.service';
import { ContextEngineService } from '../../core/ai/context-engine.service';
import { PlayComponent } from './play.component';

describe('PlayComponent', () => {
  const profile: ProviderProfile = {
    profileId: 'google-default',
    label: 'Google',
    providerId: 'google',
    modelId: 'gemini-2.5-flash',
    latencyMode: 'low_latency',
    intelligenceMode: 'auto',
    credentialState: 'stored',
    apiKey: 'secret',
    updatedAt: new Date().toISOString(),
  };

  function makeCampaign(): CampaignSnapshot {
    return {
      id: 'cmp-1',
      name: 'Chiến dịch',
      status: 'active',
      eventSeq: 1,
      sidebar: {
        eventSeq: 1,
        sceneContext: {
          timeLabel: 'Ngày 1',
          locationLabel: 'Toa tàu điện ngầm',
          locationDetail: 'RE1',
          updatedEventSeq: 1,
        },
        character: { name: 'Chiến dịch', publicIdentity: 'Kỹ sư' },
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
          lastUpdatedEventSeq: 1,
        },
        skillsSummary: { knownCount: 1 },
        statusSummary: { activeIssueCount: 0 },
        inventorySummary: { carriedCount: 2 },
        codexSummary: { entryCount: 1 },
      },
      narratives: [
        {
          eventSeq: 1,
          playerAction: 'Khởi tạo chiến dịch',
          narrative: 'Cảnh mở đầu...',
          createdAt: new Date().toISOString(),
          openSceneRef: 'scene-1',
        },
      ],
      missions: [],
      codexEntries: [{ id: 'world-1', name: 'The Hive', description: 'Mô tả', kind: 'location', tags: [] }],
    };
  }

  async function setup(foundCampaign: CampaignSnapshot | null = makeCampaign()) {
    const mockStoryMemory = {
      getCampaign: vi.fn(() => foundCampaign),
      saveCampaign: vi.fn(),
      exportCampaignJson: vi.fn(),
      shouldSummarize: vi.fn(() => false),
      summarizeTurnsLocally: vi.fn(),
    };
    const mockPrefs = {
      getActiveProfile: vi.fn(() => profile),
      devModeEnabled: signal(false),
      toggleDevMode: vi.fn(),
    };
    const mockApi = {
      submitTurn: vi.fn().mockResolvedValue({ kind: 'success', campaign: foundCampaign ?? makeCampaign() }),
      fetchEnvKeys: vi.fn().mockResolvedValue({ google: false, groq: false, 'agnes-ai': false, devMode: false }),
    };
    const mockContextEngine = {
      assembleContext: vi.fn(() => ({
        stableSystemInstruction: 'Mock stable prompt',
        authoritativeStateSnapshotJson: '{}',
        retrievedLoreText: '',
        memorySummariesText: '',
        recentTurnWindowText: '',
        currentPlayerAction: '',
        fullAssembledText: 'Mock assembled prompt',
        tokenReport: {
          estimatedTotalTokens: 100,
          maxInputBudget: 6000,
          maxOutputTokens: 1500,
          sections: [],
          trimmedItems: [],
        },
        debugMetadata: {
          corePromptVersion: 'mock',
          stablePrefixHash: 'mock-hash',
          isCacheEligible: true,
          modelId: 'mock-model',
          maxOutputTokens: 1500,
          selectedChunks: [],
          excludedChunks: [],
          selectedMemories: [],
          trimmedSections: [],
          assembledAt: new Date().toISOString(),
        },
      })),
    };

    await TestBed.configureTestingModule({
      imports: [PlayComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of(convertToParamMap({ campaignId: 'cmp-1' })),
          },
        },
        { provide: StoryMemoryService, useValue: mockStoryMemory },
        { provide: HostPreferencesService, useValue: mockPrefs },
        { provide: HostApiService, useValue: mockApi },
        { provide: ContextEngineService, useValue: mockContextEngine },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(PlayComponent);
    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture.detectChanges();

    return { fixture, storyMemory: mockStoryMemory, api: mockApi, navigateSpy };
  }

  it('Shows loading state when campaign is null', async () => {
    const { fixture } = await setup(null);

    expect(fixture.nativeElement.textContent).toContain('Đang tải chiến dịch...');
  });

  it('Shows campaign name when loaded', async () => {
    const { fixture } = await setup();

    expect(fixture.nativeElement.textContent).toContain('Chiến dịch');
  });

  it('sendAction() calls api.submitTurn', async () => {
    const { fixture, api } = await setup();
    fixture.componentInstance.actionText = 'Tôi quan sát kỹ xung quanh';

    await fixture.componentInstance.sendAction();

    expect(api.submitTurn).toHaveBeenCalled();
  });

  it("openDialog(type) sets activeDialog signal", async () => {
    const { fixture } = await setup();

    fixture.componentInstance.openDialog('skills');

    expect(fixture.componentInstance.activeDialog()).toBe('skills');
  });

  it("closeDialog() sets activeDialog to 'none'", async () => {
    const { fixture } = await setup();
    fixture.componentInstance.openDialog('skills');

    fixture.componentInstance.closeDialog();

    expect(fixture.componentInstance.activeDialog()).toBe('none');
  });

  it("goHome() navigates to '/'", async () => {
    const { fixture, navigateSpy } = await setup();

    fixture.componentInstance.goHome();

    expect(navigateSpy).toHaveBeenCalledWith(['/']);
  });

  it("calculates allDiscoveredEntities and discoveredStats correctly", async () => {
    const { fixture } = await setup();
    const component = fixture.componentInstance;

    expect(component.allDiscoveredEntities().length).toBeGreaterThanOrEqual(1);
    const stats = component.discoveredStats();
    expect(stats.total).toBeGreaterThanOrEqual(1);
    expect(stats.lore).toBeGreaterThanOrEqual(1);
  });

  it("filters sidebar entities by category and search text", async () => {
    const { fixture } = await setup();
    const component = fixture.componentInstance;

    component.setSidebarCategory('lore');
    expect(component.sidebarCategoryFilter()).toBe('lore');

    component.sidebarSearchText.set('The Hive');
    const filtered = component.sidebarFilteredEntities();
    expect(filtered.length).toBe(1);
    expect(filtered[0].name).toBe('The Hive');

    component.clearSidebarSearch();
    expect(component.sidebarSearchText()).toBe('');
  });

  it("selects sidebar entity and computes relations", async () => {
    const { fixture } = await setup();
    const component = fixture.componentInstance;

    const entity = component.allDiscoveredEntities()[0];
    component.selectSidebarEntity(entity);

    expect(component.selectedCodexEntry()).toEqual(entity);
  });
});
