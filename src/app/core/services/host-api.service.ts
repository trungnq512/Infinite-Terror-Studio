import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { CampaignSnapshot, CharacterSetupFormValue, ModelCapabilityDescriptor, MovieWorldValidationResponse, ProviderCatalogEntryV1, ProviderProfile } from '../../../types';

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
    const rawText = await firstValueFrom(
      this.http.post(
        '/api/generate-character',
        {
          providerId: profile?.providerId,
          modelId: profile?.modelId,
          apiKey: profile?.apiKey,
        },
        {
          responseType: 'text',
          headers: { Accept: 'application/json' },
        }
      )
    );

    const parsed = this.parseResponseSafely(rawText, 'Không thể tạo nhân vật từ AI provider.');
    if (parsed && parsed.success && parsed.character) {
      return parsed.character;
    }
    throw new Error(parsed?.error || 'Không thể tạo nhân vật từ AI provider.');
  }

  async generateGodSpaceSetup(profile: ProviderProfile | null): Promise<any> {
    const rawText = await firstValueFrom(
      this.http.post(
        '/api/generate-god-space-setup',
        {
          providerId: profile?.providerId,
          modelId: profile?.modelId,
          apiKey: profile?.apiKey,
        },
        {
          responseType: 'text',
          headers: { Accept: 'application/json' },
        }
      )
    );

    const parsed = this.parseResponseSafely(rawText, 'Không thể tạo thiết lập God Space từ AI provider.');
    if (parsed && parsed.success && parsed.setup) {
      return parsed.setup;
    }
    throw new Error(parsed?.error || 'Không thể tạo thiết lập God Space từ AI provider.');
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

    const parsed = this.parseResponseSafely(rawText, 'Lỗi kỹ thuật khi khởi tạo chiến dịch.');
    if (parsed?.kind === 'technical_failure') {
      throw new Error(parsed.publicMessage || 'Lỗi kỹ thuật khi khởi tạo chiến dịch.');
    }
    return parsed;
  }

  private parseResponseSafely(rawText: string, fallbackErrorMsg: string): any {
    if (!rawText || !rawText.trim()) {
      throw new Error('Máy chủ phản hồi rỗng. Vui lòng kiểm tra kết nối mạng và thử lại.');
    }

    const trimmed = rawText.trim();
    if (trimmed.startsWith('<') || trimmed.includes('<!DOCTYPE') || trimmed.includes('<html')) {
      const lower = trimmed.toLowerCase();
      if (lower.includes('504') || lower.includes('gateway time-out') || lower.includes('gateway timeout')) {
        throw new Error('Mô hình AI mất nhiều thời gian hơn dự kiến để phản hồi (504 Gateway Timeout). Vui lòng thử lại.');
      }
      if (lower.includes('502') || lower.includes('bad gateway')) {
        throw new Error('Máy chủ đang bận xử lý hoặc kết nối lại (502 Bad Gateway). Vui lòng thử lại sau giây lát.');
      }
      if (lower.includes('503') || lower.includes('service unavailable') || lower.includes('overloaded') || lower.includes('high demand')) {
        throw new Error('Hệ thống máy chủ hoặc mô hình AI đang quá tải tạm thời (503 Service Unavailable). Vui lòng thử lại sau vài giây.');
      }
      if (lower.includes('429') || lower.includes('too many requests')) {
        throw new Error('Hệ thống AI đạt giới hạn tốc độ (429 Rate Limit). Vui lòng thử lại sau vài giây.');
      }

      // Extract title or h1 tag if present for context
      const titleMatch = trimmed.match(/<title>([^<]+)<\/title>/i);
      const h1Match = trimmed.match(/<h1>([^<]+)<\/h1>/i);
      const detail = (titleMatch ? titleMatch[1].trim() : '') || (h1Match ? h1Match[1].trim() : '');
      if (detail && !detail.toLowerCase().includes('infinite')) {
        throw new Error(`Dịch vụ gián đoạn tạm thời (${detail}). Vui lòng thử lại.`);
      }

      throw new Error('Phiên kết nối hoặc dịch vụ bị gián đoạn. Vui lòng thử lại.');
    }

    try {
      return JSON.parse(trimmed);
    } catch (parseErr: any) {
      const repaired = this.tryRepairJson(trimmed);
      if (repaired) {
        return repaired;
      }
      throw new Error(`${fallbackErrorMsg} (${parseErr?.message || 'Lỗi định dạng JSON'})`);
    }
  }

  private tryRepairJson(str: string): any {
    try {
      let clean = str.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
      clean = clean.replace(/,\s*([\}\]])/g, '$1');
      clean = clean.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');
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
    const rawText = await firstValueFrom(
      this.http.post(
        '/api/initialize-god-space',
        {
          character,
          rewardPoints,
          sidePlots,
          teammates,
          providerId: profile?.providerId,
          modelId: profile?.modelId,
          apiKey: profile?.apiKey,
        },
        {
          responseType: 'text',
          headers: { Accept: 'application/json' },
        }
      )
    );
    return this.parseResponseSafely(rawText, 'Lỗi khởi tạo God Space.');
  }

  async extractCodex(
    narrative: string,
    existingNames: string[],
    profile: ProviderProfile | null
  ): Promise<any[]> {
    const rawText = await firstValueFrom(
      this.http.post(
        "/api/extract-codex",
        {
          narrative,
          existingNames,
          providerId: profile?.providerId,
          modelId: profile?.modelId,
          apiKey: profile?.apiKey,
        },
        {
          responseType: 'text',
          headers: { Accept: 'application/json' },
        }
      )
    );
    const parsed = this.parseResponseSafely(rawText, 'Lỗi trích xuất Codex.');
    return parsed?.codexEntries || [];
  }

  async extractEntities(
    narrative: string,
    existingEntities: any[],
    apiKeyOrProfile?: string | ProviderProfile | null,
    modelId?: string,
    currentEventSeq?: number,
    npcs?: any[],
    newbies?: any[],
    playerCharacterName?: string
  ): Promise<{
    kind: string;
    codexEntries: any[];
    entities: any[];
    npcs?: any[];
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

    const rawText = await firstValueFrom(
      this.http.post(
        '/api/extract-entities',
        {
          narrative,
          existingEntities,
          apiKey,
          providerId,
          modelId: selectedModel,
          currentEventSeq: currentEventSeq || 1,
          npcs,
          newbies,
          playerCharacterName,
        },
        {
          responseType: 'text',
          headers: { Accept: 'application/json' },
        }
      )
    );
    return this.parseResponseSafely(rawText, 'Lỗi trích xuất thực thể.');
  }

  async auditState(
    campaign: CampaignSnapshot,
    profile: ProviderProfile | null
  ): Promise<any> {
    const rawText = await firstValueFrom(
      this.http.post(
        '/api/dev/audit-state',
        {
          campaign,
          providerId: profile?.providerId,
          modelId: profile?.modelId,
          apiKey: profile?.apiKey,
        },
        {
          responseType: 'text',
          headers: { Accept: 'application/json' },
        }
      )
    );
    return this.parseResponseSafely(rawText, 'Lỗi kiểm toán trạng thái.');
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

    let rawText: string;
    try {
      rawText = await firstValueFrom(
        this.http.post(
          '/api/submit-turn',
          {
            campaign,
            campaignId: campaign.id,
            expectedEventSeq: campaign.eventSeq,
            idempotencyKey,
            actionText,
            providerId: profile?.providerId,
            modelId: profile?.modelId,
            apiKey: profile?.apiKey,
            assembledContext,
          },
          {
            responseType: 'text',
            headers: { Accept: 'application/json' },
          }
        )
      );
    } catch (httpErr: any) {
      if (httpErr?.error && typeof httpErr.error === 'string') {
        const trimmed = httpErr.error.trim();
        if (trimmed.startsWith('{')) {
          try {
            const parsedError = JSON.parse(trimmed);
            if (parsedError?.publicMessage) {
              throw new Error(parsedError.publicMessage);
            }
            if (parsedError?.error) {
              throw new Error(parsedError.error);
            }
          } catch (jsonErr: any) {
            if (jsonErr && jsonErr !== httpErr && jsonErr.message && !jsonErr.message.includes('JSON')) {
              throw jsonErr;
            }
          }
        }
        // If server returned HTML error page during 500/502/504
        return this.parseResponseSafely(trimmed, 'Lỗi kỹ thuật khi thực thi lượt.');
      }
      throw httpErr;
    }

    const parsed = this.parseResponseSafely(rawText, 'Lỗi kỹ thuật khi thực thi lượt.');
    if (parsed?.kind === 'technical_failure') {
      throw new Error(parsed.publicMessage || 'Lỗi kỹ thuật khi thực thi lượt.');
    }
    return parsed;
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

  async validateMovieWorldAI(movieName: string, profile: ProviderProfile | null): Promise<MovieWorldValidationResponse> {
    try {
      const rawText = await firstValueFrom(
        this.http.post(
          '/api/validate-movie-world',
          {
            movieName,
            providerId: profile?.providerId,
            modelId: profile?.modelId,
            apiKey: profile?.apiKey,
          },
          {
            responseType: 'text',
            headers: { Accept: 'application/json' },
          }
        )
      );
      return this.parseResponseSafely(rawText, 'Không thể xác thực thế giới phim.');
    } catch (error: any) {
      if (error instanceof HttpErrorResponse) {
        return {
          valid: false,
          reason: this.extractErrorMessage(error, 'Lỗi kết nối khi kiểm tra thế giới phim.'),
        };
      }
      return {
        valid: false,
        reason: error?.message || 'Lỗi xác thực thế giới phim từ AI provider.',
      };
    }
  }

  async refineSkills(campaign: any, skills: any[], profile: ProviderProfile): Promise<any> {
    const rawText = await firstValueFrom(
      this.http.post(
        '/api/refine-skills',
        {
          campaign,
          skills,
          providerId: profile.providerId,
          modelId: profile.modelId,
          apiKey: profile.apiKey,
        },
        {
          responseType: 'text',
          headers: { Accept: 'application/json' },
        }
      )
    );

    return this.parseResponseSafely(rawText, 'Lỗi kỹ thuật khi tái cấu trúc kỹ năng.');
  }

  async refineStatuses(campaign: any, statuses: any[], profile: ProviderProfile): Promise<any> {
    const rawText = await firstValueFrom(
      this.http.post(
        '/api/refine-statuses',
        {
          campaign,
          statuses,
          providerId: profile.providerId,
          modelId: profile.modelId,
          apiKey: profile.apiKey,
        },
        {
          responseType: 'text',
          headers: { Accept: 'application/json' },
        }
      )
    );

    return this.parseResponseSafely(rawText, 'Lỗi kỹ thuật khi chuẩn hóa trạng thái.');
  }
}
