import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { HostApiService } from '../../core/services/host-api.service';
import { HostPreferencesService } from '../../core/services/host-preferences.service';
import { ProviderProfile } from '../../../types';
import { SettingsComponent } from './settings.component';

describe('SettingsComponent', () => {
  const profiles = [
    makeProfile('google-default', 'Google Gemini Flash'),
    makeProfile('openrouter-default', 'OpenRouter (Free)', 'openrouter', 'google/gemini-2.5-flash:free'),
    makeProfile('agnes-ai-default', 'Agnes AI 2.5', 'agnes-ai', 'agnes-2.5-flash'),
  ];
  let mockPrefs: any;
  let mockApi: any;

  function makeProfile(
    profileId: string,
    label: string,
    providerId: ProviderProfile['providerId'] = 'google',
    modelId = 'gemini-2.5-flash'
  ): ProviderProfile {
    return {
      profileId,
      label,
      providerId,
      modelId,
      latencyMode: 'balanced',
      intelligenceMode: 'auto',
      credentialState: 'missing',
      updatedAt: new Date().toISOString(),
    };
  }

  beforeEach(async () => {
    mockPrefs = {
      profiles: signal(profiles),
      activeProfileId: signal('google-default'),
      getActiveProfile: vi.fn(() => profiles[0]),
      setActiveProfile: vi.fn(),
      saveProfile: vi.fn(),
      deleteCredential: vi.fn(),
    };

    mockApi = {
      testConnection: vi.fn().mockResolvedValue({ success: true }),
      fetchAvailableModels: vi.fn().mockResolvedValue(['gemini-2.5-flash', 'gemini-2.5-pro']),
      fetchEnvKeys: vi.fn().mockResolvedValue({ google: false, openrouter: false, 'agnes-ai': false }),
    };

    await TestBed.configureTestingModule({
      imports: [SettingsComponent],
      providers: [
        provideRouter([]),
        { provide: HostPreferencesService, useValue: mockPrefs },
        { provide: HostApiService, useValue: mockApi },
      ],
    }).compileComponents();
  });

  it('Renders 3 provider profile cards', () => {
    const fixture = TestBed.createComponent(SettingsComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Google Gemini Flash');
    expect(fixture.nativeElement.textContent).toContain('OpenRouter');
    expect(fixture.nativeElement.textContent).toContain('Agnes AI 2.5');
  });

  it('does not select a profile by default on page load', () => {
    const fixture = TestBed.createComponent(SettingsComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.selectedProfile()).toBeNull();
    expect(mockApi.fetchAvailableModels).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).not.toContain('Tên Profile');
  });

  it('renders the profile form after manually selecting a profile', async () => {
    const fixture = TestBed.createComponent(SettingsComponent);
    fixture.detectChanges();

    fixture.componentInstance.selectProfile('google-default');
    await Promise.resolve();
    fixture.detectChanges();

    expect(fixture.componentInstance.selectedProfile()).not.toBeNull();
    expect(mockApi.fetchAvailableModels).toHaveBeenCalledWith(expect.objectContaining({ profileId: 'google-default' }));
    expect(fixture.nativeElement.textContent).toContain('Tên Profile');
    expect(fixture.nativeElement.textContent).toContain('Model ID');
    expect(fixture.nativeElement.textContent).toContain('API Key');
    expect(fixture.nativeElement.textContent).toContain('Kiểm tra kết nối');
  });

  it('refreshes the model list for the newly selected profile', async () => {
    mockApi.fetchAvailableModels
      .mockResolvedValueOnce(['gemini-2.5-flash', 'gemini-2.5-pro'])
      .mockResolvedValueOnce(['google/gemini-2.5-flash:free', 'meta-llama/llama-3.3-70b-instruct:free']);

    const fixture = TestBed.createComponent(SettingsComponent);
    fixture.detectChanges();

    fixture.componentInstance.selectProfile('google-default');
    await Promise.resolve();
    fixture.componentInstance.selectProfile('openrouter-default');
    await Promise.resolve();

    expect(mockApi.fetchAvailableModels).toHaveBeenNthCalledWith(1, expect.objectContaining({ profileId: 'google-default' }));
    expect(mockApi.fetchAvailableModels).toHaveBeenNthCalledWith(2, expect.objectContaining({ profileId: 'openrouter-default', providerId: 'openrouter' }));
    expect(fixture.componentInstance.availableModels()).toEqual(['google/gemini-2.5-flash:free', 'meta-llama/llama-3.3-70b-instruct:free']);
  });

  it('saveCurrentProfile() calls prefs.saveProfile', () => {
    const fixture = TestBed.createComponent(SettingsComponent);
    const prefs = TestBed.inject(HostPreferencesService);
    fixture.detectChanges();

    fixture.componentInstance.selectProfile('google-default');
    fixture.componentInstance.saveCurrentProfile();

    expect(prefs.saveProfile).toHaveBeenCalled();
  });

  it('testConnection() calls api.testConnection', async () => {
    const fixture = TestBed.createComponent(SettingsComponent);
    const api = TestBed.inject(HostApiService);
    fixture.detectChanges();

    fixture.componentInstance.selectProfile('google-default');
    fixture.componentInstance.inputApiKey = 'secret-key';

    await fixture.componentInstance.testConnection();

    expect(api.testConnection).toHaveBeenCalled();
  });

  it('filters available models based on search query', async () => {
    mockApi.fetchAvailableModels.mockResolvedValueOnce(['google/gemini-2.5-flash:free', 'meta-llama/llama-3.3-70b-instruct:free', 'deepseek/deepseek-r1:free']);

    const fixture = TestBed.createComponent(SettingsComponent);
    fixture.detectChanges();

    fixture.componentInstance.selectProfile('openrouter-default');
    await Promise.resolve();

    expect(fixture.componentInstance.filteredModels()).toEqual(['google/gemini-2.5-flash:free', 'meta-llama/llama-3.3-70b-instruct:free', 'deepseek/deepseek-r1:free']);

    fixture.componentInstance.modelSearchQuery.set('llama');
    expect(fixture.componentInstance.filteredModels()).toEqual(['meta-llama/llama-3.3-70b-instruct:free']);
  });

  it('Status message is shown when set', () => {
    const fixture = TestBed.createComponent(SettingsComponent);
    fixture.detectChanges();

    fixture.componentInstance.statusMessage.set('✅ Saved');
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('✅ Saved');
  });
});
