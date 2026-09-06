import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, Router, RouterLink } from '@angular/router';
import { HostPreferencesService } from '../../core/services/host-preferences.service';
import { HomeComponent } from './home.component';

describe('HomeComponent', () => {
  let router: Router;
  const mockPrefs = {
    getActiveProfile: vi.fn(() => ({
      profileId: 'google-default',
      label: 'Google Gemini Flash',
      providerId: 'google',
      modelId: 'gemini-2.5-flash',
      latencyMode: 'balanced',
      intelligenceMode: 'auto',
      credentialState: 'stored',
      apiKey: 'secret',
      updatedAt: new Date().toISOString(),
    })),
    isProviderProfileValid: vi.fn(() => true),
  };

  beforeEach(async () => {
    mockPrefs.getActiveProfile.mockReturnValue({
      profileId: 'google-default',
      label: 'Google Gemini Flash',
      providerId: 'google',
      modelId: 'gemini-2.5-flash',
      latencyMode: 'balanced',
      intelligenceMode: 'auto',
      credentialState: 'stored',
      apiKey: 'secret',
      updatedAt: new Date().toISOString(),
    });
    mockPrefs.isProviderProfileValid.mockReturnValue(true);

    await TestBed.configureTestingModule({
      imports: [HomeComponent],
      providers: [
        provideRouter([]),
        { provide: HostPreferencesService, useValue: mockPrefs },
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
  });

  it('Renders the h1 heading "Thế giới Chủ Thần"', () => {
    const fixture = TestBed.createComponent(HomeComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('h1')?.textContent).toContain('Thế giới Chủ Thần');
  });

  it('Has a link to /new-campaign', () => {
    const fixture = TestBed.createComponent(HomeComponent);
    fixture.detectChanges();

    const link = fixture.debugElement
      .queryAll(By.directive(RouterLink))
      .find((item) => item.nativeElement.textContent.includes('Khởi tạo thế giới'))
      ?.injector.get(RouterLink);

    expect(router.serializeUrl(link!.urlTree!)).toBe('/new-campaign');
  });

  it('Has a link to /saved-games', () => {
    const fixture = TestBed.createComponent(HomeComponent);
    fixture.detectChanges();

    const link = fixture.debugElement
      .queryAll(By.directive(RouterLink))
      .find((item) => item.nativeElement.textContent.includes('Trở về thế giới cũ'))
      ?.injector.get(RouterLink);

    expect(router.serializeUrl(link!.urlTree!)).toBe('/saved-games');
  });

  it('Disables the provider-gated actions when the active profile is invalid', () => {
    mockPrefs.isProviderProfileValid.mockReturnValue(false);

    const fixture = TestBed.createComponent(HomeComponent);
    fixture.detectChanges();

    const newCampaignLink = fixture.debugElement
      .queryAll(By.directive(RouterLink))
      .find((item) => item.nativeElement.textContent.includes('Khởi tạo thế giới'));
    const savedGamesLink = fixture.debugElement
      .queryAll(By.directive(RouterLink))
      .find((item) => item.nativeElement.textContent.includes('Trở về thế giới cũ'));

    expect(newCampaignLink?.nativeElement.getAttribute('aria-disabled')).toBe('true');
    expect(savedGamesLink?.nativeElement.getAttribute('aria-disabled')).toBe('true');
  });

  it('Has a link to /settings', () => {
    const fixture = TestBed.createComponent(HomeComponent);
    fixture.detectChanges();

    const link = fixture.debugElement
      .queryAll(By.directive(RouterLink))
      .find((item) => item.nativeElement.textContent.includes('Cài đặt chung'))
      ?.injector.get(RouterLink);

    expect(router.serializeUrl(link!.urlTree!)).toBe('/settings');
  });

  it('Has a link to /general-info', () => {
    const fixture = TestBed.createComponent(HomeComponent);
    fixture.detectChanges();

    const link = fixture.debugElement
      .queryAll(By.directive(RouterLink))
      .find((item) => item.nativeElement.textContent.includes('Thông tin chung'))
      ?.injector.get(RouterLink);

    expect(router.serializeUrl(link!.urlTree!)).toBe('/general-info');
  });

  it('Has a link to /user-guide', () => {
    const fixture = TestBed.createComponent(HomeComponent);
    fixture.detectChanges();

    const link = fixture.debugElement
      .queryAll(By.directive(RouterLink))
      .find((item) => item.nativeElement.textContent.includes('Hướng dẫn sử dụng'))
      ?.injector.get(RouterLink);

    expect(router.serializeUrl(link!.urlTree!)).toBe('/user-guide');
  });
});
