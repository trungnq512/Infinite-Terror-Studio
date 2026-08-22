import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, RouterOutlet } from '@angular/router';
import { ThemeService } from './core/services/theme.service';
import { AppComponent } from './app.component';

describe('AppComponent', () => {
  beforeEach(async () => {
    const mockThemeService = {
      currentTheme: signal<'dark' | 'light'>('dark'),
      toggleTheme: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideRouter([]), { provide: ThemeService, useValue: mockThemeService }],
    }).compileComponents();
  });

  it('Renders the "Gunter" wordmark', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Gunter');
  });

  it('Has a theme toggle button', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('button[aria-label*="giao diện"]')).toBeTruthy();
  });

  it('Toggle button calls themeService.toggleTheme()', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const themeService = TestBed.inject(ThemeService);
    fixture.detectChanges();

    fixture.nativeElement.querySelector('button').click();

    expect(themeService.toggleTheme).toHaveBeenCalled();
  });

  it('Shows router-outlet', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    expect(fixture.debugElement.query(By.directive(RouterOutlet))).toBeTruthy();
  });
});
