import { Injectable, signal } from '@angular/core';
import { ProviderProfile } from '../../../types';

@Injectable({
  providedIn: 'root',
})
export class HostPreferencesService {
  private readonly STORAGE_KEY = 'it.host-provider.v1.profiles';
  private readonly ACTIVE_KEY = 'it.host-provider.v1.active-profile-id';

  private readonly DEV_MODE_KEY = 'it.host-provider.v1.dev-mode';
  private readonly NARRATIVE_PAGE_SIZE_KEY = 'it.play.v1.narrative-page-size';

  readonly profiles = signal<ProviderProfile[]>([]);
  readonly activeProfileId = signal<string>('google-default');
  readonly devModeEnabled = signal<boolean>(false);
  readonly narrativePageSize = signal<number>(10);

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

    try {
      const rawPageSize = localStorage.getItem(this.NARRATIVE_PAGE_SIZE_KEY);
      if (rawPageSize) {
        const num = parseInt(rawPageSize, 10);
        if (!isNaN(num) && num > 0) {
          this.narrativePageSize.set(num);
        }
      }
    } catch {
      // ignore
    }

    const defaultProfiles: ProviderProfile[] = [
      {
        profileId: 'google-default',
        label: 'Google Gemini',
        providerId: 'google',
        modelId: 'gemini-3.8-flash',
        latencyMode: 'low_latency',
        intelligenceMode: 'auto',
        credentialState: 'missing',
        revision: 1,
        updatedAt: new Date().toISOString(),
      },
      {
        profileId: 'cerebras-default',
        label: 'Cerebras AI (Free Llama 3.3 70B)',
        providerId: 'cerebras',
        modelId: 'llama-3.3-70b',
        apiKey: 'csk-rxcwdd8pe24nvmmfdk6p8erej6dftnd3xhpkpjdnw3k4hdfk',
        latencyMode: 'low_latency',
        intelligenceMode: 'auto',
        credentialState: 'stored',
        revision: 1,
        updatedAt: new Date().toISOString(),
      },
      {
        profileId: 'openrouter-default',
        label: 'OpenRouter',
        providerId: 'openrouter',
        modelId: 'space-bunny/space-bunny-alpha',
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
        const cleaned = parsed.filter((p) => p && (p.providerId === 'google' || p.providerId === 'cerebras' || p.providerId === 'agnes-ai' || p.providerId === 'openrouter'));
        const migrated = cleaned.map((p) => {
          if (p.providerId === 'google') {
            p.label = 'Google Gemini';
            const m = (p.modelId || '').toLowerCase().trim();
            const isDeprecatedOrEmpty =
              !m ||
              m.startsWith('gemini-1.5-') ||
              m.startsWith('gemini-2.0-') ||
              m === 'gemini-pro' ||
              m === 'gemini-flash' ||
              m === 'gemini-flash-lite';
            if (isDeprecatedOrEmpty) {
              p.modelId = 'gemini-3.8-flash';
            }
          } else if (p.providerId === 'cerebras' || p.providerId === 'agnes-ai') {
            p.providerId = 'cerebras';
            p.label = 'Cerebras AI (Free Llama 3.3 70B)';
            p.profileId = 'cerebras-default';
            if (!p.modelId || !String(p.modelId).trim()) {
              p.modelId = 'llama-3.3-70b';
            }
            if (!p.apiKey || !String(p.apiKey).trim()) {
              p.apiKey = 'csk-rxcwdd8pe24nvmmfdk6p8erej6dftnd3xhpkpjdnw3k4hdfk';
              p.credentialState = 'stored';
            }
          } else if (p.providerId === 'openrouter') {
            p.label = 'OpenRouter';
            p.profileId = 'openrouter-default';
            if (!p.modelId) {
              p.modelId = 'space-bunny/space-bunny-alpha';
            }
          }
          return p;
        });

        // Ensure unique by profileId
        const uniqueProfilesMap = new Map<string, ProviderProfile>();
        migrated.forEach((p) => {
          if (p.profileId === 'google-default' || p.profileId === 'cerebras-default' || p.profileId === 'openrouter-default') {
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

  setNarrativePageSize(size: number) {
    const normalized = Math.max(1, size || 10);
    this.narrativePageSize.set(normalized);
    try {
      localStorage.setItem(this.NARRATIVE_PAGE_SIZE_KEY, String(normalized));
    } catch {
      // ignore
    }
  }
}
