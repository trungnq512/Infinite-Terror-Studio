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
    makeProfile('openai-default', 'OpenAI GPT-4o-mini', 'openai', 'gpt-4o-mini'),
    makeProfile('xai-default', 'xAI Grok-2', 'xai', 'grok-2'),
  ];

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
    const mockPrefs = {
      profiles: signal(profiles),
      activeProfileId: signal('google-default'),
      getActiveProfile: vi.fn(() => profiles[0]),
      setActiveProfile: vi.fn(),
      saveProfile: vi.fn(),
      deleteCredential: vi.fn(),
    };

    const mockApi = {
      testConnection: vi.fn().mockResolvedValue({ success: true }),
      fetchAvailableModels: vi.fn().mockResolvedValue(['gemini-2.5-flash', 'gemini-2.5-pro']),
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
    expect(fixture.nativeElement.textContent).toContain('OpenAI GPT-4o-mini');
    expect(fixture.nativeElement.textContent).toContain('xAI Grok-2');
  });

  it('does not select a profile by default on page load', () => {
    const fixture = TestBed.createComponent(SettingsComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.selectedProfile()).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('Tên Profile');
  });

  it('renders the profile form after manually selecting a profile', () => {
    const fixture = TestBed.createComponent(SettingsComponent);
    fixture.detectChanges();

    fixture.componentInstance.selectProfile('google-default');
    fixture.detectChanges();

    expect(fixture.componentInstance.selectedProfile()).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Tên Profile');
    expect(fixture.nativeElement.textContent).toContain('Model ID');
    expect(fixture.nativeElement.textContent).toContain('API Key');
    expect(fixture.nativeElement.textContent).toContain('Kiểm tra kết nối');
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

  it('Status message is shown when set', () => {
    const fixture = TestBed.createComponent(SettingsComponent);
    fixture.detectChanges();

    fixture.componentInstance.statusMessage.set('✅ Saved');
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('✅ Saved');
  });
});
