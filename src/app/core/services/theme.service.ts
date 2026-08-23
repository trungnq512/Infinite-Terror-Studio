import { Injectable, signal } from '@angular/core';

export type ThemeMode = 'dark' | 'light';
export type AccentColor = 'orange' | 'green' | 'blue' | 'purple';

@Injectable({
  providedIn: 'root',
})
export class ThemeService {
  private readonly STORAGE_KEY = 'it.host-ui.v1.preferences';
  readonly currentTheme = signal<ThemeMode>('dark');
  readonly currentAccent = signal<AccentColor>('orange');

  constructor() {
    this.initPreferences();
  }

  private initPreferences() {
    try {
      const saved = localStorage.getItem(this.STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.theme === 'light' || parsed.theme === 'dark') {
          this.applyTheme(parsed.theme);
        } else {
          this.applyTheme('dark');
        }
        
        if (['orange', 'green', 'blue', 'purple'].includes(parsed.accent)) {
          this.applyAccent(parsed.accent);
        } else {
          this.applyAccent('orange');
        }
        return;
      }
    } catch {
      // ignore
    }
    this.applyTheme('dark');
    this.applyAccent('orange');
  }

  toggleTheme() {
    const next = this.currentTheme() === 'dark' ? 'light' : 'dark';
    this.applyTheme(next);
  }

  cycleAccent() {
    const accents: AccentColor[] = ['orange', 'green', 'blue', 'purple'];
    const currentIndex = accents.indexOf(this.currentAccent());
    const nextIndex = (currentIndex + 1) % accents.length;
    this.applyAccent(accents[nextIndex]);
  }

  private applyTheme(theme: ThemeMode) {
    this.currentTheme.set(theme);
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.classList.remove('dark', 'light');
    document.documentElement.classList.add(theme);
    this.savePreferences();
  }

  private applyAccent(accent: AccentColor) {
    this.currentAccent.set(accent);
    document.documentElement.setAttribute('data-accent', accent);
    this.savePreferences();
  }

  private savePreferences() {
    try {
      localStorage.setItem(
        this.STORAGE_KEY,
        JSON.stringify({
          format: 'infinite-terror-host-ui-preferences',
          schemaVersion: 1,
          theme: this.currentTheme(),
          accent: this.currentAccent(),
          updatedAt: new Date().toISOString(),
        })
      );
    } catch {
      // ignore
    }
  }
}
