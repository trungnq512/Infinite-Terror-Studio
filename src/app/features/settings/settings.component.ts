import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { BackButtonComponent } from '../../components/back-button/back-button.component';
import { HostPreferencesService } from '../../core/services/host-preferences.service';
import { HostApiService } from '../../core/services/host-api.service';
import { ThemeService, HorrorIntensity } from '../../core/services/theme.service';
import { VoiceNarrationService } from '../../core/services/voice-narration.service';
import { ProviderId, ProviderProfile } from '../../../types';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [CommonModule, FormsModule, BackButtonComponent],
  templateUrl: './settings.component.html',
  styleUrl: './settings.component.scss'
})
export class SettingsComponent implements OnInit {
  readonly prefs = inject(HostPreferencesService);
  private api = inject(HostApiService);
  readonly themeService = inject(ThemeService);
  readonly voiceService = inject(VoiceNarrationService);

  readonly paginationOptions = [
    { label: '5 lượt / trang', value: 5 },
    { label: '10 lượt / trang (Khuyên dùng)', value: 10 },
    { label: '15 lượt / trang', value: 15 },
    { label: '25 lượt / trang', value: 25 },
    { label: '50 lượt / trang', value: 50 },
    { label: 'Tất cả lượt (Không phân trang)', value: 9999 },
  ];

  setPageSize(size: number) {
    this.prefs.setNarrativePageSize(size);
  }

  readonly profiles = signal<ProviderProfile[]>([]);
  readonly selectedProfileId = signal<string | null>(null);
  readonly selectedProfile = signal<ProviderProfile | null>(null);
  readonly statusMessage = signal<string | null>(null);
  readonly popupMessage = signal<string | null>(null);
  readonly isTesting = signal(false);
  readonly availableModels = signal<string[]>([]);
  readonly modelSearchQuery = signal<string>('');
  readonly filteredModels = computed(() => {
    const query = this.modelSearchQuery().trim().toLowerCase();
    const list = this.availableModels();
    const currentModel = this.selectedProfile()?.modelId;

    if (!query) return list;

    const filtered = list.filter((m) => m.toLowerCase().includes(query));
    if (currentModel && !filtered.includes(currentModel) && currentModel.toLowerCase().includes(query)) {
      return [currentModel, ...filtered];
    }
    return filtered;
  });
  readonly isLoadingModels = signal(false);
  readonly modelLoadError = signal<string | null>(null);
  readonly isDropdownOpen = signal(false);
  readonly envKeys = signal<Record<string, boolean>>({
    google: false,
    'agnes-ai': false,
    openrouter: false,
  });

  inputApiKey = '';

  setIntensity(intensity: HorrorIntensity) {
    this.themeService.setHorrorIntensity(intensity);
  }

  showPopup(message: string) {
    this.popupMessage.set(message);
  }

  closePopup() {
    this.popupMessage.set(null);
  }

  private readonly fallbackModelsByProvider: Record<ProviderId, string[]> = {
    google: [
      'gemini-3.8-flash',
      'gemini-3.1-flash-lite',
      'gemini-4-argon',
      'gemini-flash-latest',
    ],
    cerebras: ['llama-3.3-70b', 'llama3.3-70b', 'llama-3.1-70b', 'llama3.1-70b'],
    openrouter: [
      'space-bunny/space-bunny-alpha',
      'meta-llama/llama-3.3-70b-instruct:free',
      'cerebras/llama-3.3-70b:free',
      'deepseek/deepseek-chat',
      'meta-llama/llama-3.3-70b-instruct',
      'anthropic/claude-3.5-sonnet',
      'qwen/qwen-2.5-72b-instruct',
    ],
  };

  async ngOnInit() {
    const list = this.prefs.profiles();
    this.profiles.set(list);

    const activeId = this.prefs.activeProfileId();
    const activeProfile = list.find((p) => p.profileId === activeId);
    if (activeProfile && activeProfile.apiKey && activeProfile.apiKey.trim().length > 0) {
      this.selectedProfileId.set(activeId);
    } else {
      this.selectedProfileId.set(null);
    }

    this.refreshProfiles();

    try {
      const keys = await this.api.fetchEnvKeys();
      this.envKeys.set(keys);
      if (typeof keys.devMode === 'boolean') {
        this.prefs.syncServerDevMode(keys.devMode);
      }
    } catch (err) {
      console.error('Lỗi khi lấy thông tin env keys từ máy chủ:', err);
    }
  }

  refreshProfiles() {
    const list = this.prefs.profiles();
    this.profiles.set(list);

    const currentSelectionId = this.selectedProfileId();
    const nextProfile = currentSelectionId
      ? (list.find((p) => p.profileId === currentSelectionId) ?? null)
      : null;
    this.selectedProfileId.set(nextProfile?.profileId ?? null);
    this.selectedProfile.set(nextProfile ? { ...nextProfile } : null);

    void this.loadAvailableModels(nextProfile ? { ...nextProfile } : null);
  }

  selectProfile(id: string) {
    this.prefs.setActiveProfile(id);
    const target = this.prefs.profiles().find((p) => p.profileId === id);
    const nextProfile = target ? { ...target } : null;

    this.selectedProfileId.set(nextProfile?.profileId ?? null);
    this.selectedProfile.set(nextProfile);
    this.inputApiKey = '';
    this.modelSearchQuery.set('');
    this.statusMessage.set(null);
    this.modelLoadError.set(null);
    this.isDropdownOpen.set(false);
    void this.loadAvailableModels(nextProfile);
  }

  selectModel(modelId: string) {
    const p = this.selectedProfile();
    if (p) {
      const updated: ProviderProfile = { ...p, modelId };
      this.selectedProfile.set(updated);

      const hasStoredOrServerKey =
        (Boolean((this.inputApiKey || updated.apiKey || '').trim()) && updated.credentialState !== 'missing' && updated.credentialState !== 'invalid') ||
        (Boolean(this.envKeys()[updated.providerId]) && !this.inputApiKey.trim() && updated.credentialState !== 'invalid');

      if (hasStoredOrServerKey) {
        this.prefs.saveProfile(updated);
        this.prefs.setActiveProfile(updated.profileId);
        this.profiles.set(this.prefs.profiles());
      }
    }
    this.isDropdownOpen.set(false);
  }

  getMaskedKey(key?: string): string {
    if (!key) return '';
    const keys = key.split(/[,\;\n]+/).map(k => k.trim()).filter(k => k.length > 0);
    if (keys.length === 0) return '';
    if (keys.length === 1) {
      const k = keys[0];
      return k.length > 8 ? `...${k.slice(-4)}` : '****';
    }
    const firstKey = keys[0];
    const maskedFirst = firstKey.length > 8 ? `...${firstKey.slice(-4)}` : '****';
    return `${keys.length} keys (${maskedFirst})`;
  }

  isSaveDisabled(): boolean {
    const p = this.selectedProfile();
    if (!p) return true;

    // Disabled if explicitly checked as invalid
    if (p.credentialState === 'invalid') return true;

    const key = (this.inputApiKey || p.apiKey || '').trim();
    if (key) {
      // Disabled if key was typed/modified without resetting state via save/test
      return p.credentialState === 'missing';
    }

    // Permit saving model/profile changes when Server Key is configured and no pending unsaved custom key was typed
    return !this.envKeys()[p.providerId];
  }

  onApiKeyChange() {
    const p = this.selectedProfile();
    if (p) {
      p.credentialState = 'missing';
    }
  }

  saveCurrentProfile() {
    const p = this.selectedProfile();
    if (!p) return;

    if (this.inputApiKey && this.inputApiKey.trim()) {
      p.apiKey = this.inputApiKey.trim();
      p.credentialState = 'stored';
      p.credentialLast4 = p.apiKey.slice(-4);
    }

    this.prefs.saveProfile(p);
    this.prefs.setActiveProfile(p.profileId);
    this.refreshProfiles();
    this.statusMessage.set(null);
    this.showPopup('✅ Đã lưu cấu hình Provider Profile thành công.');
  }

  deleteKey() {
    const p = this.selectedProfile();
    if (!p) return;
    this.prefs.deleteCredential(p.profileId);
    this.inputApiKey = '';
    this.refreshProfiles();
    this.statusMessage.set(null);
    this.showPopup('Đã xóa API Key của profile này.');
  }

  async testConnection() {
    const p = this.selectedProfile();
    if (!p) return;

    const apiKey = (this.inputApiKey || p.apiKey || '').trim();
    const testProfile = {
      ...p,
      apiKey,
    };

    if (!apiKey) {
      this.statusMessage.set(null);
      this.showPopup('❌ Vui lòng nhập API Key trước khi kiểm tra kết nối.');
      return;
    }

    this.isTesting.set(true);
    this.statusMessage.set('⏳ Đang gửi request kiểm tra tới Provider API...');

    try {
      const res = await this.api.testConnection(testProfile);
      if (res && (res.valid || res.success)) {
        const nextModels = this.buildModelOptions(testProfile.providerId, testProfile.modelId, res?.availableModels);
        const validatedProfile = {
          ...testProfile,
          modelId: testProfile.modelId?.trim() || (nextModels[0] ?? testProfile.modelId),
          credentialState: 'valid' as const,
          credentialLast4: apiKey.slice(-4),
        };

        this.availableModels.set(nextModels);
        this.modelLoadError.set(null);
        this.selectedProfile.set(validatedProfile);
        this.prefs.saveProfile(validatedProfile);
        this.prefs.setActiveProfile(validatedProfile.profileId);
        this.statusMessage.set(null);
        this.showPopup(`✅ Kết nối thành công tới ${validatedProfile.providerId.toUpperCase()} (${validatedProfile.modelId})!`);
        if (nextModels.length === 0) {
          await this.loadAvailableModels(validatedProfile);
        }
      } else {
        const invalidProfile = {
          ...testProfile,
          credentialState: 'invalid' as const,
          credentialLast4: apiKey.slice(-4),
        };
        this.selectedProfile.set(invalidProfile);
        this.prefs.saveProfile(invalidProfile);
        this.statusMessage.set(null);
        this.showPopup(`❌ Kiểm tra thất bại: ${res?.error || 'Không có phản hồi'}`);
        this.availableModels.set(this.buildModelOptions(invalidProfile.providerId, invalidProfile.modelId));
      }
    } catch (err: any) {
      console.error('Lỗi khi kết nối hoặc kiểm tra API:', err);
      const invalidProfile = {
        ...p,
        apiKey,
        credentialState: 'invalid' as const,
        credentialLast4: apiKey.slice(-4),
      };
      this.selectedProfile.set(invalidProfile);
      this.prefs.saveProfile(invalidProfile);
      this.statusMessage.set(null);
      this.showPopup(`❌ Lỗi kết nối: ${err?.message || 'Không thể gọi API'}`);
      this.availableModels.set(this.buildModelOptions(invalidProfile.providerId, invalidProfile.modelId));
    } finally {
      this.isTesting.set(false);
    }
  }

  private async loadAvailableModels(profile: ProviderProfile | null) {
    if (!profile) {
      this.availableModels.set([]);
      this.modelLoadError.set(null);
      return;
    }

    const fallbackModels = this.buildModelOptions(profile.providerId, profile.modelId);

    this.isLoadingModels.set(true);
    this.modelLoadError.set(null);

    try {
      const models = await this.api.fetchAvailableModels(profile);
      const nextModels = this.buildModelOptions(profile.providerId, profile.modelId, models);
      this.availableModels.set(nextModels);

      if (nextModels.length > 0) {
        const latest = this.selectedProfile();
        if (latest && latest.profileId === profile.profileId) {
          const nextModelId = latest.modelId && latest.modelId.trim().length > 0
            ? latest.modelId
            : (profile.modelId && profile.modelId.trim().length > 0
              ? profile.modelId
              : (nextModels[0] || 'space-bunny/space-bunny-alpha'));
          if (nextModelId !== latest.modelId) {
            this.selectedProfile.set({ ...latest, modelId: nextModelId });
          }
        }
      }
    } catch (err: any) {
      this.availableModels.set(fallbackModels);
      this.modelLoadError.set(err?.message || 'Không thể tải danh sách model từ provider.');
    } finally {
      this.isLoadingModels.set(false);
    }
  }

  private buildModelOptions(providerId: ProviderId, currentModelId?: string, models: string[] = []): string[] {
    const availableModels = models.filter((model) => typeof model === 'string' && !!model.trim() && this.isTextGenerationCandidate(providerId, model));
    const baseModels = availableModels.length > 0 ? availableModels : this.fallbackModelsByProvider[providerId] || [];
    const nextModels = currentModelId && !baseModels.includes(currentModelId) && this.isTextGenerationCandidate(providerId, currentModelId)
      ? [currentModelId, ...baseModels]
      : baseModels;
    return Array.from(new Set(nextModels));
  }

  private isTextGenerationCandidate(providerId: ProviderId, modelId: string): boolean {
    if (!modelId || typeof modelId !== 'string') return false;
    const lower = modelId.trim().toLowerCase();

    if (
      lower.includes('embed') ||
      lower.includes('embedding') ||
      lower.includes('audio') ||
      lower.includes('speech') ||
      lower.includes('tts') ||
      lower.includes('whisper') ||
      lower.includes('video') ||
      lower.includes('transcribe') ||
      lower.includes('image') ||
      lower.includes('imagen') ||
      lower.includes('dall-e') ||
      lower.includes('moderation') ||
      lower.includes('aqa') ||
      lower.includes('realtime')
    ) {
      return false;
    }

    switch (providerId) {
      case 'google':
        return (
          lower.startsWith('gemini-') ||
          lower.startsWith('learnlm-') ||
          lower.startsWith('gemma-') ||
          lower.startsWith('text-') ||
          lower.startsWith('chat-')
        );
      case 'cerebras':
        return true;
      case 'openrouter':
        return true;
    }
  }
}
