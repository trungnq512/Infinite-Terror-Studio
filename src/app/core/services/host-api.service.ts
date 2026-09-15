import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { CampaignSnapshot, CharacterSetupFormValue, ModelCapabilityDescriptor, ProviderCatalogEntryV1, ProviderProfile } from '../../../types';

@Injectable({
  providedIn: 'root',
})
export class HostApiService {
  private http = inject(HttpClient);

  private getProviderModelsRoute(profile: ProviderProfile): string {
    const providerSegment = profile.providerId === 'google' ? 'gemini' : profile.providerId;
    return `/api/settings/providers/${providerSegment}/models`;
  }

  private extractAvailableModels(payload: unknown): string[] {
    const normalizedModels = Array.isArray((payload as { availableModels?: unknown[] } | null)?.availableModels)
      ? (payload as { availableModels: unknown[] }).availableModels
      : Array.isArray((payload as ProviderCatalogEntryV1 | null)?.models)
        ? (payload as ProviderCatalogEntryV1).models
        : [];

    return normalizedModels
      .map((model) => {
        if (typeof model === 'string') {
          return model;
        }

        const descriptor = model as ModelCapabilityDescriptor;
        return descriptor.modelId || descriptor.id || descriptor.name || '';
      })
      .filter((modelId): modelId is string => typeof modelId === 'string' && !!modelId.trim());
  }

  private extractErrorMessage(error: HttpErrorResponse, fallback: string): string {
    const responseError = error.error;

    if (typeof responseError === 'string' && responseError.trim()) {
      return responseError;
    }

    if (responseError && typeof responseError === 'object') {
      const maybeError = (responseError as { error?: unknown; message?: unknown }).error;
      if (typeof maybeError === 'string' && maybeError.trim()) {
        return maybeError;
      }

      const maybeMessage = (responseError as { message?: unknown }).message;
      if (typeof maybeMessage === 'string' && maybeMessage.trim()) {
        return maybeMessage;
      }
    }

    return fallback;
  }

  async generateCharacter(profile: ProviderProfile | null): Promise<Partial<CharacterSetupFormValue>> {
    const res: any = await firstValueFrom(
      this.http.post('/api/generate-character', {
        providerId: profile?.providerId,
        modelId: profile?.modelId,
        apiKey: profile?.apiKey,
      })
    );
    if (res && res.success && res.character) {
      return res.character;
    }
    throw new Error(res?.error || 'Không thể tạo nhân vật từ AI provider.');
  }

  async generateGodSpaceSetup(profile: ProviderProfile | null): Promise<any> {
    const res: any = await firstValueFrom(
      this.http.post('/api/generate-god-space-setup', {
        providerId: profile?.providerId,
        modelId: profile?.modelId,
        apiKey: profile?.apiKey,
      })
    );
    if (res && res.success && res.setup) {
      return res.setup;
    }
    throw new Error(res?.error || 'Không thể tạo thiết lập God Space từ AI provider.');
  }

  async initializeCampaign(form: CharacterSetupFormValue, profile: ProviderProfile | null, clientRagResult?: any): Promise<any> {
    const rawText = await firstValueFrom(
      this.http.post(
        '/api/initialize-campaign',
        {
          character: form,
          providerId: profile?.providerId,
          modelId: profile?.modelId,
          apiKey: profile?.apiKey,
          contentMode: form.adultConfirmed ? 'mature_subject_to_policy' : 'safe',
          writingStyle: form.writingStyle,
          isHellMode: form.isHellMode,
          ragStrategy: form.ragStrategy,
          clientRagResult,
        },
        {
          responseType: 'text',
          headers: { Accept: 'application/json' },
        }
      )
    );

    if (!rawText || !rawText.trim()) {
      throw new Error('Máy chủ phản hồi rỗng. Vui lòng kiểm tra kết nối mạng và thử lại.');
    }

    const trimmed = rawText.trim();
    if (trimmed.startsWith('<') || trimmed.includes('<!DOCTYPE') || trimmed.includes('<html')) {
      throw new Error('Phiên kết nối hoặc xác thực Google AI Studio bị làm mới (nhận phản hồi HTML). Vui lòng tải lại trang.');
    }

    try {
      const parsed = JSON.parse(trimmed);
      if (parsed?.kind === 'technical_failure') {
        throw new Error(parsed.publicMessage || 'Lỗi kỹ thuật khi khởi tạo chiến dịch.');
      }
      return parsed;
    } catch (parseErr: any) {
      if (parseErr?.message?.includes('Lỗi kỹ thuật khi khởi tạo') || parseErr?.message?.includes('Phiên kết nối')) {
        throw parseErr;
      }
      const repaired = this.tryRepairJson(trimmed);
      if (repaired) {
        if (repaired?.kind === 'technical_failure') {
          throw new Error(repaired.publicMessage || 'Lỗi kỹ thuật khi khởi tạo chiến dịch.');
        }
        return repaired;
      }
      throw new Error(`Dữ liệu máy chủ trả về không thể phân tích cú pháp: ${parseErr?.message || 'Lỗi định dạng JSON'}`);
    }
  }

  private tryRepairJson(str: string): any {
    try {
      let clean = str.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
      clean = clean.replace(/,\s*([\}\]])/g, '$1');
      return JSON.parse(clean);
    } catch {
      return null;
    }
  }

  async fetchCampaignById(id: string): Promise<any | null> {
    try {
      const res: any = await firstValueFrom(this.http.get(`/api/campaign/${encodeURIComponent(id)}`));
      if (res && res.kind === 'success' && res.campaign) {
        return res.campaign;
      }
      return null;
    } catch {
      return null;
    }
  }

  async saveCampaignToServer(campaign: any): Promise<boolean> {
    try {
      const res: any = await firstValueFrom(this.http.post('/api/campaign/save', { campaign }));
      return res && res.kind === 'success';
    } catch {
      return false;
    }
  }

  async initializeGodSpace(
    character: Partial<CharacterSetupFormValue>,
    rewardPoints: number,
    sidePlots: Record<string, number>,
    teammates: any[],
    profile: ProviderProfile | null
  ): Promise<any> {
    const res: any = await firstValueFrom(
      this.http.post('/api/initialize-god-space', {
        character,
        rewardPoints,
        sidePlots,
        teammates,
        providerId: profile?.providerId,
        modelId: profile?.modelId,
        apiKey: profile?.apiKey,
      })
    );
    return res;
  }

  async extractCodex(
    narrative: string,
    existingNames: string[],
    profile: ProviderProfile | null
  ): Promise<any[]> {
    const res: any = await firstValueFrom(
      this.http.post("/api/extract-codex", {
        narrative,
        existingNames,
        providerId: profile?.providerId,
        modelId: profile?.modelId,
        apiKey: profile?.apiKey,
      })
    );
    return res.codexEntries || [];
  }

  async extractEntities(
    narrative: string,
    existingEntities: any[],
    apiKeyOrProfile?: string | ProviderProfile | null,
    modelId?: string,
    currentEventSeq?: number
  ): Promise<{
    kind: string;
    codexEntries: any[];
    entities: any[];
    relationships: any[];
    mergedCount: number;
    newCount: number;
    filteredCount: number;
    rawEntities?: any[];
    auditItems?: any[];
    extractionReport?: any;
  }> {
    let apiKey = '';
    let providerId: string | undefined;
    let selectedModel = modelId;

    if (typeof apiKeyOrProfile === 'string') {
      apiKey = apiKeyOrProfile;
    } else if (apiKeyOrProfile && typeof apiKeyOrProfile === 'object') {
      apiKey = apiKeyOrProfile.apiKey || '';
      providerId = apiKeyOrProfile.providerId;
      selectedModel = apiKeyOrProfile.modelId || selectedModel;
    }

    return await firstValueFrom(
      this.http.post<any>('/api/extract-entities', {
        narrative,
        existingEntities,
        apiKey,
        providerId,
        modelId: selectedModel,
        currentEventSeq: currentEventSeq || 1,
      })
    );
  }

  async auditState(
    campaign: CampaignSnapshot,
    profile: ProviderProfile | null
  ): Promise<any> {
    const res: any = await firstValueFrom(
      this.http.post('/api/dev/audit-state', {
        campaign,
        providerId: profile?.providerId,
        modelId: profile?.modelId,
        apiKey: profile?.apiKey,
      })
    );
    return res;
  }

  async submitTurn(
    campaign: CampaignSnapshot,
    actionText: string,
    profile: ProviderProfile | null,
    assembledContext?: any
  ): Promise<any> {
    const idempotencyKey = typeof crypto?.randomUUID === 'function'
      ? crypto.randomUUID()
      : `turn-${campaign.id}-${campaign.eventSeq}-${Date.now()}`;
    const res: any = await firstValueFrom(
      this.http.post('/api/submit-turn', {
        campaign,
        campaignId: campaign.id,
        expectedEventSeq: campaign.eventSeq,
        idempotencyKey,
        actionText,
        providerId: profile?.providerId,
        modelId: profile?.modelId,
        apiKey: profile?.apiKey,
        assembledContext,
      })
    );
    return res;
  }

  async testConnection(profile: ProviderProfile): Promise<any> {
    if (!profile.apiKey?.trim()) {
      return { success: false, valid: false, error: 'API key is required.' };
    }

    try {
      return await firstValueFrom(
        this.http.post('/api/test-connection', {
          providerId: profile.providerId,
          modelId: profile.modelId,
          apiKey: profile.apiKey,
        })
      );
    } catch (error) {
      if (error instanceof HttpErrorResponse) {
        return {
          success: false,
          valid: false,
          error: this.extractErrorMessage(error, 'Không thể kiểm tra kết nối tới provider.'),
          availableModels: [],
        };
      }

      throw error;
    }
  }

  async fetchAvailableModels(profile: ProviderProfile | null): Promise<string[]> {
    if (!profile) {
      return [];
    }

    try {
      const baseRoute = this.getProviderModelsRoute(profile);
      const url = profile.apiKey?.trim()
        ? `${baseRoute}?apiKey=${encodeURIComponent(profile.apiKey.trim())}`
        : baseRoute;
      const res = await firstValueFrom(this.http.get<ProviderCatalogEntryV1>(url));
      const availableModels = this.extractAvailableModels(res);
      if (availableModels.length > 0) {
        return availableModels;
      }

      throw new Error(res?.error || 'Không thể tải danh sách model từ provider.');
    } catch (error) {
      if (error instanceof HttpErrorResponse) {
        throw new Error(this.extractErrorMessage(error, 'Không thể tải danh sách model từ provider.'));
      }

      throw error;
    }
  }

  async fetchEnvKeys(): Promise<{ google: boolean; groq: boolean; 'agnes-ai': boolean; devMode?: boolean }> {
    try {
      return await firstValueFrom(
        this.http.get<{ google: boolean; groq: boolean; 'agnes-ai': boolean; devMode?: boolean }>('/api/settings/env-keys')
      );
    } catch {
      return { google: false, groq: false, 'agnes-ai': false, devMode: false };
    }
  }

  async validateItemAI(itemName: string, profile: ProviderProfile): Promise<{ valid: boolean; reason?: string }> {
    try {
      return await firstValueFrom(
        this.http.post<{ valid: boolean; reason?: string }>('/api/validate-item-ai', {
          itemName,
          providerId: profile.providerId,
          modelId: profile.modelId,
          apiKey: profile.apiKey,
        })
      );
    } catch {
      throw new Error("Lỗi xác thực vật phẩm từ AI provider.");
    }
  }

  async validateTalentAI(talent: string, profile: ProviderProfile): Promise<{ valid: boolean; reason?: string }> {
    try {
      return await firstValueFrom(
        this.http.post<{ valid: boolean; reason?: string }>('/api/validate-talent-ai', {
          talent,
          providerId: profile.providerId,
          modelId: profile.modelId,
          apiKey: profile.apiKey,
        })
      );
    } catch {
      throw new Error("Lỗi xác thực sở trường từ AI provider.");
    }
  }

  async validateOccupationAI(occupation: string, profile: ProviderProfile): Promise<{ valid: boolean; reason?: string }> {
    try {
      return await firstValueFrom(
        this.http.post<{ valid: boolean; reason?: string }>('/api/validate-occupation-ai', {
          occupation,
          providerId: profile.providerId,
          modelId: profile.modelId,
          apiKey: profile.apiKey,
        })
      );
    } catch {
      throw new Error("Lỗi xác thực nghề nghiệp từ AI provider.");
    }
  }
}
