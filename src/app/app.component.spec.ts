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
      currentIntensity: signal<'calm' | 'tense' | 'apocalyptic'>('tense'),
      toggleTheme: vi.fn(),
      setHorrorIntensity: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [AppComponent],
      providers: [provideRouter([]), { provide: ThemeService, useValue: mockThemeService }],
    }).compileComponents();
  });

  it('Renders the version tag', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('v2.8.0');
  });

  it('Renders the status indicator', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Chủ Thần Online');
  });

  it('Injects themeService properly', () => {
    const fixture = TestBed.createComponent(AppComponent);
    const component = fixture.componentInstance;
    expect(component.themeService).toBeTruthy();
  });

  it('Shows router-outlet', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    expect(fixture.debugElement.query(By.directive(RouterOutlet))).toBeTruthy();
  });
});
