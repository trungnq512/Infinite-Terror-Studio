import { TestBed } from '@angular/core/testing';
import { ProviderProfile } from '../../../types';
import { HostPreferencesService } from './host-preferences.service';

describe('HostPreferencesService', () => {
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
      },
    });

    TestBed.resetTestingModule();
  });

  function createService() {
    TestBed.configureTestingModule({});
    return TestBed.inject(HostPreferencesService);
  }

  function profile(overrides: Partial<ProviderProfile> = {}): ProviderProfile {
    return {
      profileId: 'google-default',
      label: 'Google Gemini Flash (Mặc định)',
      providerId: 'google',
      modelId: 'gemini-2.5-flash',
      latencyMode: 'low_latency',
      intelligenceMode: 'auto',
      credentialState: 'missing',
      revision: 1,
      updatedAt: new Date().toISOString(),
      ...overrides,
    };
  }

  it('profiles() has 3 default profiles when localStorage is empty', () => {
    const service = createService();

    expect(service.profiles()).toHaveLength(3);
  });

  it('getActiveProfile() returns the active profile', () => {
    const service = createService();

    expect(service.getActiveProfile()?.profileId).toBe('google-default');
  });

  it('isProviderProfileValid() returns true only for profiles with a key and valid state', () => {
    const service = createService();

    expect(service.isProviderProfileValid(null)).toBe(false);
    expect(service.isProviderProfileValid(profile())).toBe(false);
    expect(service.isProviderProfileValid(profile({ apiKey: 'secret', credentialState: 'stored' }))).toBe(true);
    expect(service.isProviderProfileValid(profile({ apiKey: 'secret', credentialState: 'valid' }))).toBe(true);
    expect(service.isProviderProfileValid(profile({ apiKey: 'secret', credentialState: 'invalid' }))).toBe(false);
  });

  it('setActiveProfile(id) updates activeProfileId signal', () => {
    const service = createService();

    service.setActiveProfile('openai-default');

    expect(service.activeProfileId()).toBe('openai-default');
  });

  it('saveProfile(profile) upserts a profile', () => {
    const service = createService();
    const updatedProfile = profile({ label: 'Google Edited' });

    service.saveProfile(updatedProfile);

    expect(service.profiles().find((item) => item.profileId === 'google-default')?.label).toBe('Google Edited');
  });

  it("deleteCredential(profileId) clears apiKey and sets credentialState to 'missing'", () => {
    const service = createService();
    service.saveProfile(
      profile({
        apiKey: 'secret-key',
        credentialState: 'stored',
        credentialLast4: '1234',
      })
    );

    service.deleteCredential('google-default');

    const updated = service.profiles().find((item) => item.profileId === 'google-default');
    expect(updated?.apiKey).toBeUndefined();
    expect(updated?.credentialState).toBe('missing');
  });

  it('preserves user-selected active Google and Cerebras models from localStorage without overwriting them', () => {
    storage['it.host-provider.v1.profiles'] = JSON.stringify([
      profile({ profileId: 'google-default', providerId: 'google', modelId: 'gemini-2.5-flash', apiKey: 'gk-1', credentialState: 'valid' }),
      profile({ profileId: 'cerebras-default', providerId: 'cerebras', modelId: 'llama-3.1-70b', apiKey: 'ck-1', credentialState: 'stored' }),
    ]);
    storage['it.host-provider.v1.active-profile-id'] = 'google-default';

    const service = createService();
    expect(service.getActiveProfile()?.modelId).toBe('gemini-2.5-flash');
    expect(service.profiles().find((p) => p.profileId === 'cerebras-default')?.modelId).toBe('llama-3.1-70b');
  });
});
