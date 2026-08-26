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
    missions: [],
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
      validateItemAI: vi.fn().mockResolvedValue({ valid: true }),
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
      bgOrigin: '',
      bgPersonality: '',
    });
    await fixture.whenStable();

    expect(fixture.componentInstance.form.invalid).toBe(true);
  });

  it('Form is valid when all required fields are filled', async () => {
    const { fixture } = await setup();
    fixture.componentInstance.form.patchValue({
      name: 'Nguyễn Văn A',
      occupation: 'Lập trình viên',
      bgOrigin: 'Xuất thân tốt',
      bgPersonality: 'Vui vẻ',
    });
    await fixture.whenStable();

    expect(fixture.componentInstance.form.valid).toBe(true);
  });

  it('onSubmit() calls api.initializeCampaign with form data', async () => {
    const { fixture, api } = await setup();
    fixture.componentInstance.form.patchValue({
      name: 'Nguyễn Văn A',
      occupation: 'Lập trình viên',
      bgOrigin: 'Xuất thân tốt',
      bgPersonality: 'Vui vẻ',
    });

    await fixture.componentInstance.onSubmit();

    expect(api.initializeCampaign).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Nguyễn Văn A',
        occupation: 'Lập trình viên',
        background: 'Xuất thân: Xuất thân tốt\n\nTính cách: Vui vẻ',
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
    await fixture.whenStable();

    await fixture.componentInstance.onSubmit();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('❌ Vui lòng điền đầy đủ các thông tin bắt buộc.');
  });

  it('validates adding realistic and mythical items', async () => {
    const { fixture } = await setup();
    const component = fixture.componentInstance;

    // Adding valid item
    component.newItemName.set('Bật lửa Zippo');
    await component.addItem();
    expect(component.itemList()).toContain('Bật lửa Zippo');

    // Adding magical/mythic item (blocked)
    component.newItemName.set('Gậy phép ma thuật');
    await component.addItem();
    expect(component.itemList()).not.toContain('Gậy phép ma thuật');

    // Adding sci-fi futuristic item (blocked)
    component.newItemName.set('Súng laser cầm tay');
    await component.addItem();
    expect(component.itemList()).not.toContain('Súng laser cầm tay');

    // Adding military heavy weapon (blocked)
    component.newItemName.set('Lựu đạn nổ chậm');
    await component.addItem();
    expect(component.itemList()).not.toContain('Lựu đạn nổ chậm');

    // Adding pop-culture powerful item (blocked)
    component.newItemName.set('Omnitrix v3');
    await component.addItem();
    expect(component.itemList()).not.toContain('Omnitrix v3');

    // Adding Death Note (blocked)
    component.newItemName.set('Sổ sinh tử Death Note');
    await component.addItem();
    expect(component.itemList()).not.toContain('Sổ sinh tử Death Note');
  });

  it('validates occupation and blocks supernatural or superhero jobs', async () => {
    const { fixture } = await setup();
    const component = fixture.componentInstance;

    expect(component.validateOccupation('Lập trình viên').valid).toBe(true);
    expect(component.validateOccupation('Bác sĩ').valid).toBe(true);

    expect(component.validateOccupation('Pháp sư tối cao').valid).toBe(false);
    expect(component.validateOccupation('Siêu nhân').valid).toBe(false);
    expect(component.validateOccupation('Người nhện').valid).toBe(false);
    expect(component.validateOccupation('Tu tiên giả').valid).toBe(false);
    expect(component.validateOccupation('Thần chết').valid).toBe(false);
  });

  it('validates human talents and blocks supernatural abilities', async () => {
    const { fixture } = await setup();
    const component = fixture.componentInstance;

    expect(component.validateHumanTalents('Bơi lội, sơ cứu cơ bản').valid).toBe(true);

    expect(component.validateHumanTalents('Có khả năng phun lửa').valid).toBe(false);
    expect(component.validateHumanTalents('Bay lượn và tàng hình').valid).toBe(false);
    expect(component.validateHumanTalents('Đọc suy nghĩ người khác').valid).toBe(false);
    expect(component.validateHumanTalents('Sở hữu hệ thống hack').valid).toBe(false);
  });

  it('invalid occupation marks form invalid and blocks submission', async () => {
    const { fixture, api } = await setup();
    fixture.componentInstance.form.patchValue({
      name: 'Nguyễn Văn A',
      occupation: 'Pháp sư tối cao',
      bgOrigin: 'Xuất thân tốt',
      bgPersonality: 'Vui vẻ',
    });
    await fixture.whenStable();

    expect(fixture.componentInstance.form.invalid).toBe(true);

    await fixture.componentInstance.onSubmit();
    expect(api.initializeCampaign).not.toHaveBeenCalled();
  });

  it('invalid talent marks form invalid and blocks submission', async () => {
    const { fixture, api } = await setup();
    fixture.componentInstance.form.patchValue({
      name: 'Nguyễn Văn A',
      occupation: 'Lập trình viên',
      bgOrigin: 'Xuất thân tốt',
      bgPersonality: 'Vui vẻ',
      humanTalents: 'Khả năng tàng hình và bay',
    });
    await fixture.whenStable();

    expect(fixture.componentInstance.form.invalid).toBe(true);

    await fixture.componentInstance.onSubmit();
    expect(api.initializeCampaign).not.toHaveBeenCalled();
  });
});
