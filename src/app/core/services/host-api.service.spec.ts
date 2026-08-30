import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { CampaignSnapshot, CharacterSetupFormValue, ProviderProfile } from '../../../types';
import { HostApiService } from './host-api.service';

describe('HostApiService', () => {
  let service: HostApiService;
  let httpMock: HttpTestingController;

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

  const form: CharacterSetupFormValue = {
    name: 'Nhân vật',
    age: 26,
    occupation: 'Lập trình viên',
    background: 'Bối cảnh',
    bgOrigin: 'Origin',
    bgPersonality: 'Personality',
    bgTurningPoint: 'Turning point',
    humanTalents: 'Quan sát',
    basicItems: 'Điện thoại',
    adultConfirmed: false,
    writingStyle: 'creative_free',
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

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
    });

    service = TestBed.inject(HostApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('generateCharacter() calls POST /api/generate-character', async () => {
    const promise = service.generateCharacter(profile);
    const req = httpMock.expectOne('/api/generate-character');

    expect(req.request.method).toBe('POST');
    req.flush({ success: true, character: { name: 'AI Name' } });

    await expect(promise).resolves.toEqual({ name: 'AI Name' });
  });

  it('initializeCampaign() calls POST /api/initialize-campaign', async () => {
    const promise = service.initializeCampaign(form, profile);
    const req = httpMock.expectOne('/api/initialize-campaign');

    expect(req.request.method).toBe('POST');
    req.flush({ kind: 'success', campaign });

    await expect(promise).resolves.toEqual({ kind: 'success', campaign });
  });

  it('submitTurn() calls POST /api/submit-turn', async () => {
    const promise = service.submitTurn(campaign, 'Hành động', profile);
    const req = httpMock.expectOne('/api/submit-turn');

    expect(req.request.method).toBe('POST');
    expect(req.request.body).toMatchObject({
      campaignId: campaign.id,
      expectedEventSeq: campaign.eventSeq,
      actionText: 'Hành động',
    });
    expect(typeof req.request.body.idempotencyKey).toBe('string');
    req.flush({ kind: 'success', campaign });

    await expect(promise).resolves.toEqual({ kind: 'success', campaign });
  });

  it('testConnection() calls POST /api/test-connection', async () => {
    const promise = service.testConnection(profile);
    const req = httpMock.expectOne('/api/test-connection');

    expect(req.request.method).toBe('POST');
    req.flush({ valid: true, availableModels: ['gemini-2.5-flash'] });

    await expect(promise).resolves.toEqual({ valid: true, availableModels: ['gemini-2.5-flash'] });
  });

  it('testConnection() returns the API error payload on invalid credentials', async () => {
    const promise = service.testConnection(profile);
    const req = httpMock.expectOne('/api/test-connection');

    req.flush(
      { valid: false, error: 'API key Google Gemini không hợp lệ.' },
      { status: 401, statusText: 'Unauthorized' }
    );

    await expect(promise).resolves.toEqual({
      success: false,
      valid: false,
      error: 'API key Google Gemini không hợp lệ.',
      availableModels: [],
    });
  });

  it('fetchAvailableModels() returns the provider model list', async () => {
    const promise = service.fetchAvailableModels(profile);
    const req = httpMock.expectOne('/api/settings/providers/gemini/models?apiKey=secret');

    expect(req.request.method).toBe('GET');
    req.flush({
      providerId: 'google',
      providerName: 'Google Gemini',
      status: 'available',
      models: [{ modelId: 'gemini-2.5-flash' }, { modelId: 'gemini-2.5-pro' }],
    });

    await expect(promise).resolves.toEqual(['gemini-2.5-flash', 'gemini-2.5-pro']);
  });

  it('On HTTP error, generateCharacter() throws (no fallback)', async () => {
    const promise = service.generateCharacter(profile);
    const req = httpMock.expectOne('/api/generate-character');

    req.flush({ error: 'boom' }, { status: 500, statusText: 'Server Error' });

    await expect(promise).rejects.toBeTruthy();
  });

  it('On HTTP error, initializeCampaign() throws (no fallback)', async () => {
    const promise = service.initializeCampaign(form, profile);
    const req = httpMock.expectOne('/api/initialize-campaign');

    req.flush({ error: 'boom' }, { status: 500, statusText: 'Server Error' });

    await expect(promise).rejects.toBeTruthy();
  });

  it('On HTTP error, submitTurn() throws (no fallback)', async () => {
    const promise = service.submitTurn(campaign, 'Hành động', profile);
    const req = httpMock.expectOne('/api/submit-turn');

    req.flush({ error: 'boom' }, { status: 500, statusText: 'Server Error' });

    await expect(promise).rejects.toBeTruthy();
  });
});
