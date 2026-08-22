import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, Router, RouterLink } from '@angular/router';
import { HomeComponent } from './home.component';

describe('HomeComponent', () => {
  let router: Router;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HomeComponent],
      providers: [provideRouter([])],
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
      .find((item) => item.nativeElement.textContent.includes('Saved Game'))
      ?.injector.get(RouterLink);

    expect(router.serializeUrl(link!.urlTree!)).toBe('/saved-games');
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
});
