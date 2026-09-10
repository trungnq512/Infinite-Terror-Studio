import { Injectable, signal } from '@angular/core';
import { ProviderProfile } from '../../../types';

@Injectable({
  providedIn: 'root',
})
export class HostPreferencesService {
  private readonly STORAGE_KEY = 'it.host-provider.v1.profiles';
  private readonly ACTIVE_KEY = 'it.host-provider.v1.active-profile-id';

  private readonly DEV_MODE_KEY = 'it.host-provider.v1.dev-mode';

  readonly profiles = signal<ProviderProfile[]>([]);
  readonly activeProfileId = signal<string>('google-default');
  readonly devModeEnabled = signal<boolean>(false);

  constructor() {
    this.loadInitial();
  }

  private safeParseJson<T>(raw: string | null): T | null {
    if (!raw || typeof raw !== 'string') return null;
    const trimmed = raw.trim();
    if (!trimmed || trimmed === 'undefined' || trimmed === 'null') return null;
    try {
      return JSON.parse(trimmed) as T;
    } catch {
      return null;
    }
  }

  private loadInitial() {
    try {
      const devRaw = localStorage.getItem(this.DEV_MODE_KEY);
      if (devRaw !== null && devRaw.trim() !== 'undefined') {
        this.devModeEnabled.set(devRaw.trim() === 'true');
      } else {
        this.devModeEnabled.set(false);
      }
    } catch {
      this.devModeEnabled.set(false);
    }

    const defaultProfiles: ProviderProfile[] = [
      {
        profileId: 'google-default',
        label: 'Google Gemini',
        providerId: 'google',
        modelId: 'gemini-2.5-flash',
        latencyMode: 'low_latency',
        intelligenceMode: 'auto',
        credentialState: 'missing',
        revision: 1,
        updatedAt: new Date().toISOString(),
      },
      {
        profileId: 'agnes-ai-default',
        label: 'Agnes AI',
        providerId: 'agnes-ai',
        modelId: 'agnes-1',
        latencyMode: 'balanced',
        intelligenceMode: 'auto',
        credentialState: 'missing',
        revision: 1,
        updatedAt: new Date().toISOString(),
      },
      {
        profileId: 'openrouter-default',
        label: 'OpenRouter',
        providerId: 'openrouter',
        modelId: 'google/gemini-2.5-flash',
        latencyMode: 'low_latency',
        intelligenceMode: 'auto',
        credentialState: 'missing',
        revision: 1,
        updatedAt: new Date().toISOString(),
      },
    ];

    try {
      const raw = localStorage.getItem(this.STORAGE_KEY);
      const parsed = this.safeParseJson<any[]>(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const cleaned = parsed.filter((p) => p && (p.providerId === 'google' || p.providerId === 'agnes-ai' || p.providerId === 'openrouter'));
        const migrated = cleaned.map((p) => {
          if (p.providerId === 'google') {
            p.label = 'Google Gemini';
          } else if (p.providerId === 'agnes-ai') {
            p.label = 'Agnes AI';
            p.profileId = 'agnes-ai-default';
            p.modelId = 'agnes-1';
          } else if (p.providerId === 'openrouter') {
            p.label = 'OpenRouter';
            p.profileId = 'openrouter-default';
            if (!p.modelId) {
              p.modelId = 'google/gemini-2.5-flash';
            }
          }
          return p;
        });

        // Ensure unique by profileId
        const uniqueProfilesMap = new Map<string, ProviderProfile>();
        migrated.forEach((p) => {
          if (p.profileId === 'google-default' || p.profileId === 'agnes-ai-default' || p.profileId === 'openrouter-default') {
            uniqueProfilesMap.set(p.profileId, p);
          }
        });

        // Ensure all defaultProfiles exist in uniqueProfilesMap
        defaultProfiles.forEach((dp) => {
          if (!uniqueProfilesMap.has(dp.profileId)) {
            uniqueProfilesMap.set(dp.profileId, dp);
          }
        });

        this.profiles.set(Array.from(uniqueProfilesMap.values()));
      } else {
        this.profiles.set(defaultProfiles);
      }

      const activeId = localStorage.getItem(this.ACTIVE_KEY)?.trim();
      if (activeId && activeId !== 'undefined' && activeId !== 'null' && this.profiles().some((p) => p.profileId === activeId)) {
        this.activeProfileId.set(activeId);
      } else if (this.profiles().length > 0) {
        this.activeProfileId.set(this.profiles()[0].profileId);
      }
    } catch {
      this.profiles.set(defaultProfiles);
    }
  }

  getActiveProfile(): ProviderProfile | null {
    const id = this.activeProfileId();
    return this.profiles().find((p) => p.profileId === id) || this.profiles()[0] || null;
  }

  isProviderProfileValid(profile: ProviderProfile | null): boolean {
    if (!profile) return false;
    const hasKey = !!profile.apiKey && profile.apiKey.trim().length > 0;
    const hasModel = !!profile.modelId && profile.modelId.trim().length > 0;
    const stateIsValid = profile.credentialState === 'stored' || profile.credentialState === 'valid';
    return hasKey && hasModel && stateIsValid;
  }

  isProfileReady(profile: ProviderProfile | null): boolean {
    return this.isProviderProfileValid(profile);
  }

  setActiveProfile(profileId: string) {
    if (!profileId || profileId === 'undefined') return;
    this.activeProfileId.set(profileId);
    try {
      localStorage.setItem(this.ACTIVE_KEY, profileId);
    } catch {
      // ignore
    }
  }

  saveProfile(profile: ProviderProfile) {
    const list = this.profiles();
    const index = list.findIndex((p) => p.profileId === profile.profileId);
    let updated: ProviderProfile[];

    if (index >= 0) {
      updated = [...list];
      updated[index] = {
        ...profile,
        updatedAt: new Date().toISOString(),
        revision: (profile.revision || 1) + 1,
      };
    } else {
      updated = [
        ...list,
        {
          ...profile,
          updatedAt: new Date().toISOString(),
          revision: 1,
        },
      ];
    }

    this.profiles.set(updated);
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // ignore
    }
  }

  deleteCredential(profileId: string) {
    const list = this.profiles();
    const target = list.find((p) => p.profileId === profileId);
    if (!target) return;

    this.saveProfile({
      ...target,
      apiKey: undefined,
      credentialState: 'missing',
      credentialLast4: undefined,
    });
  }

  syncServerDevMode(serverDevMode?: boolean) {
    if (serverDevMode === true) {
      this.devModeEnabled.set(true);
      return;
    }
    try {
      const devRaw = localStorage.getItem(this.DEV_MODE_KEY);
      if (devRaw !== null && devRaw.trim() !== 'undefined') {
        this.devModeEnabled.set(devRaw.trim() === 'true');
      } else if (typeof serverDevMode === 'boolean') {
        this.devModeEnabled.set(serverDevMode);
      }
    } catch {
      // ignore
    }
  }

  setDevMode(enabled: boolean) {
    this.devModeEnabled.set(enabled);
    try {
      localStorage.setItem(this.DEV_MODE_KEY, String(enabled));
    } catch {
      // ignore
    }
  }

  toggleDevMode() {
    this.setDevMode(!this.devModeEnabled());
  }
}
