import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { CampaignSnapshot } from '../../../types';
import { StoryMemoryService } from '../../core/services/story-memory.service';
import { SavedGamesComponent } from './saved-games.component';

describe('SavedGamesComponent', () => {
  function makeCampaign(id: string, name: string): CampaignSnapshot {
    return {
      id,
      name,
      status: 'active',
      eventSeq: 1,
      sidebar: {
        eventSeq: 1,
        sceneContext: { timeLabel: 'Ngày 1', locationLabel: 'The Hive', updatedEventSeq: 1 },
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
          lastUpdatedEventSeq: 1,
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

  async function setup(campaigns: CampaignSnapshot[] = []) {
    const mockStoryMemory = {
      refreshList: vi.fn(() => campaigns),
      deleteCampaign: vi.fn(),
      exportCampaignJson: vi.fn(),
      saveCampaign: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [SavedGamesComponent],
      providers: [
        provideRouter([]),
        { provide: StoryMemoryService, useValue: mockStoryMemory },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(SavedGamesComponent);
    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture.detectChanges();

    return { fixture, storyMemory: mockStoryMemory, navigateSpy };
  }

  it('Shows empty state when no campaigns', async () => {
    const { fixture } = await setup();

    expect(fixture.nativeElement.textContent).toContain('Chưa có chiến dịch nào được lưu');
  });

  it('Shows campaign list when campaigns exist', async () => {
    const { fixture } = await setup([makeCampaign('cmp-1', 'Chiến dịch 1')]);

    expect(fixture.nativeElement.textContent).toContain('Chiến dịch 1');
  });

  it('deleteSave(id) calls storyMemory.deleteCampaign', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const { fixture, storyMemory } = await setup([makeCampaign('cmp-1', 'Chiến dịch 1')]);

    fixture.componentInstance.deleteSave('cmp-1');

    expect(confirmSpy).toHaveBeenCalled();
    expect(storyMemory.deleteCampaign).toHaveBeenCalledWith('cmp-1');
  });

  it('openCampaign(id) navigates to /play/:id', async () => {
    const { fixture, navigateSpy } = await setup();

    fixture.componentInstance.openCampaign('cmp-1');

    expect(navigateSpy).toHaveBeenCalledWith(['/play', 'cmp-1']);
  });

  it('exportSave(campaign) calls storyMemory.exportCampaignJson', async () => {
    const saved = makeCampaign('cmp-1', 'Chiến dịch 1');
    const { fixture, storyMemory } = await setup([saved]);

    fixture.componentInstance.exportSave(saved);

    expect(storyMemory.exportCampaignJson).toHaveBeenCalledWith(saved);
  });
});
