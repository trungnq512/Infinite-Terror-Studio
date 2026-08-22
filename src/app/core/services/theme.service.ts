import { Injectable, signal } from '@angular/core';

export type ThemeMode = 'dark' | 'light';

@Injectable({
  providedIn: 'root',
})
export class ThemeService {
  private readonly STORAGE_KEY = 'it.host-ui.v1.preferences';
  readonly currentTheme = signal<ThemeMode>('dark');

  constructor() {
    this.initTheme();
  }

  private initTheme() {
    try {
      const saved = localStorage.getItem(this.STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.theme === 'light' || parsed.theme === 'dark') {
          this.applyTheme(parsed.theme);
          return;
        }
      }
    } catch {
      // ignore
    }
    this.applyTheme('dark');
  }

  toggleTheme() {
    const next = this.currentTheme() === 'dark' ? 'light' : 'dark';
    this.applyTheme(next);
  }

  private applyTheme(theme: ThemeMode) {
    this.currentTheme.set(theme);
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.classList.remove('dark', 'light');
    document.documentElement.classList.add(theme);

    try {
      localStorage.setItem(
        this.STORAGE_KEY,
        JSON.stringify({
          format: 'infinite-terror-host-ui-preferences',
          schemaVersion: 1,
          theme,
          updatedAt: new Date().toISOString(),
        })
      );
    } catch {
      // ignore
    }
  }
}
