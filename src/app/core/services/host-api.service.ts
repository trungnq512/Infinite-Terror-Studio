import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { CharacterSetupFormValue, ProviderProfile, CampaignSnapshot } from '../../../types';

@Injectable({
  providedIn: 'root',
})
export class HostApiService {
  private http = inject(HttpClient);

  async generateCharacter(profile: ProviderProfile | null): Promise<Partial<CharacterSetupFormValue>> {
    const res: any = await firstValueFrom(
      this.http.post('/api/generate-character', {
        providerId: profile?.providerId || 'google',
        modelId: profile?.modelId,
        apiKey: profile?.apiKey,
      })
    );
    if (res && res.success && res.character) {
      return res.character;
    }
    throw new Error(res?.error || 'Không thể tạo nhân vật từ AI provider.');
  }

  async initializeCampaign(form: CharacterSetupFormValue, profile: ProviderProfile | null): Promise<any> {
    const res: any = await firstValueFrom(
      this.http.post('/api/initialize-campaign', {
        character: form,
        providerId: profile?.providerId,
        modelId: profile?.modelId,
        apiKey: profile?.apiKey,
        contentMode: form.adultConfirmed ? 'mature_subject_to_policy' : 'safe',
        writingStyle: form.writingStyle,
      })
    );
    return res;
  }

  async submitTurn(campaign: CampaignSnapshot, actionText: string, profile: ProviderProfile | null): Promise<any> {
    const res: any = await firstValueFrom(
      this.http.post('/api/submit-turn', {
        campaign,
        actionText,
        providerId: profile?.providerId,
        modelId: profile?.modelId,
        apiKey: profile?.apiKey,
      })
    );
    return res;
  }

  async testConnection(profile: ProviderProfile): Promise<any> {
    if (!profile.apiKey?.trim()) {
      return { success: false, valid: false, error: 'API key is required.' };
    }

    return firstValueFrom(
      this.http.post('/api/test-connection', {
        providerId: profile.providerId,
        modelId: profile.modelId,
        apiKey: profile.apiKey,
      })
    );
  }

  async fetchAvailableModels(profile: ProviderProfile | null, apiKey?: string): Promise<string[]> {
    const effectiveApiKey = (apiKey ?? profile?.apiKey ?? '').trim();
    if (!effectiveApiKey) {
      return [];
    }

    const res: any = await firstValueFrom(
      this.http.post('/api/test-connection', {
        providerId: profile?.providerId || 'google',
        modelId: profile?.modelId,
        apiKey: effectiveApiKey,
      })
    );

    if (Array.isArray(res?.availableModels)) {
      return res.availableModels.filter((model: unknown): model is string => typeof model === 'string' && !!model.trim());
    }

    return [];
  }
}
