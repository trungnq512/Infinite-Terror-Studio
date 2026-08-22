import { TestBed } from '@angular/core/testing';
import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  let storage: Record<string, string>;

  beforeEach(() => {
    storage = {};
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      value: {
        getItem: vi.fn((key: string) => storage[key] ?? null),
        setItem: vi.fn((key: string, value: string) => {
          storage[key] = value;
        }),
        removeItem: vi.fn((key: string) => {
          delete storage[key];
        }),
        clear: vi.fn(() => {
          storage = {};
        }),
      },
    });

    document.documentElement.removeAttribute('data-theme');
    document.documentElement.className = '';

    TestBed.configureTestingModule({});
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('currentTheme() defaults to dark', () => {
    const service = TestBed.inject(ThemeService);

    expect(service.currentTheme()).toBe('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });

  it('toggleTheme() switches between dark and light', () => {
    const service = TestBed.inject(ThemeService);

    service.toggleTheme();

    expect(service.currentTheme()).toBe('light');
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
  });

  it('toggleTheme() twice returns to dark', () => {
    const service = TestBed.inject(ThemeService);

    service.toggleTheme();
    service.toggleTheme();

    expect(service.currentTheme()).toBe('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });

  it('reads theme from localStorage on init', () => {
    TestBed.resetTestingModule();
    storage['it.host-ui.v1.preferences'] = JSON.stringify({ theme: 'light' });
    TestBed.configureTestingModule({});

    const service = TestBed.inject(ThemeService);

    expect(service.currentTheme()).toBe('light');
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
  });
});
