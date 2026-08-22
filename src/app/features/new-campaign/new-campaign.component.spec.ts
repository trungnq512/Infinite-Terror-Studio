import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { CampaignSnapshot, ProviderProfile } from '../../../types';
import { HostApiService } from '../../core/services/host-api.service';
import { HostPreferencesService } from '../../core/services/host-preferences.service';
import { StoryMemoryService } from '../../core/services/story-memory.service';
import { NewCampaignComponent } from './new-campaign.component';

describe('NewCampaignComponent', () => {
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

  const campaign: CampaignSnapshot = {
    id: 'cmp-1',
    name: 'Chiến dịch',
    status: 'active',
    eventSeq: 1,
    sidebar: {
      eventSeq: 1,
      sceneContext: { timeLabel: 'Ngày 1', locationLabel: 'The Hive', updatedEventSeq: 1 },
      character: { name: 'Chiến dịch' },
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
    codexEntries: [],
  };

  async function setup() {
    const mockApi = {
      initializeCampaign: vi.fn().mockResolvedValue({ kind: 'success', campaign }),
      generateCharacter: vi.fn().mockResolvedValue({
        name: 'AI Name',
        occupation: 'AI Occupation',
        background: 'AI Background',
      }),
    };

    const mockPrefs = {
      getActiveProfile: vi.fn(() => profile),
    };

    const mockStoryMemory = {
      saveCampaign: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [NewCampaignComponent],
      providers: [
        provideRouter([]),
        { provide: HostApiService, useValue: mockApi },
        { provide: HostPreferencesService, useValue: mockPrefs },
        { provide: StoryMemoryService, useValue: mockStoryMemory },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(NewCampaignComponent);
    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture.detectChanges();

    return { fixture, api: mockApi, prefs: mockPrefs, storyMemory: mockStoryMemory, navigateSpy };
  }

  it('Form is invalid when required fields are empty', async () => {
    const { fixture } = await setup();
    fixture.componentInstance.form.patchValue({
      name: '',
      occupation: '',
      background: '',
    });

    expect(fixture.componentInstance.form.invalid).toBe(true);
  });

  it('Form is valid when all required fields are filled', async () => {
    const { fixture } = await setup();
    fixture.componentInstance.form.patchValue({
      name: 'Nguyễn Văn A',
      occupation: 'Lập trình viên',
      background: 'Bối cảnh hợp lệ',
    });

    expect(fixture.componentInstance.form.valid).toBe(true);
  });

  it('onSubmit() calls api.initializeCampaign with form data', async () => {
    const { fixture, api } = await setup();
    fixture.componentInstance.form.patchValue({
      name: 'Nguyễn Văn A',
      occupation: 'Lập trình viên',
      background: 'Bối cảnh hợp lệ',
    });

    await fixture.componentInstance.onSubmit();

    expect(api.initializeCampaign).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Nguyễn Văn A',
        occupation: 'Lập trình viên',
        background: 'Bối cảnh hợp lệ',
      }),
      profile
    );
  });

  it('generateByAi() calls api.generateCharacter', async () => {
    const { fixture, api } = await setup();

    await fixture.componentInstance.generateByAi();

    expect(api.generateCharacter).toHaveBeenCalledWith(profile);
  });

  it('Status message shows validation errors', async () => {
    const { fixture } = await setup();
    fixture.componentInstance.form.patchValue({
      name: '',
      occupation: '',
      background: '',
    });

    await fixture.componentInstance.onSubmit();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('❌ Vui lòng điền đầy đủ các thông tin bắt buộc.');
  });
});
