import { Injectable, signal } from '@angular/core';

export type ThemeMode = 'dark' | 'light';
export type HorrorIntensity = 'calm' | 'tense' | 'apocalyptic';

@Injectable({
  providedIn: 'root',
})
export class ThemeService {
  private readonly STORAGE_KEY = 'it.host-ui.v1.preferences';
  readonly currentTheme = signal<ThemeMode>('dark');
  readonly currentIntensity = signal<HorrorIntensity>('tense');

  constructor() {
    this.initPreferences();
  }

  private safeParseJson<T>(raw: string | null): T | null {
    if (!raw || typeof raw !== 'string') return null;
    const trimmed = raw.trim();
    if (!trimmed || trimmed === 'undefined' || trimmed === 'null') return null;
    try {
      return JSON.parse(trimmed) as T;
    } catch {
      return null;
    }
  }

  private initPreferences() {
    try {
      const saved = localStorage.getItem(this.STORAGE_KEY);
      const parsed = this.safeParseJson<any>(saved);
      if (parsed && typeof parsed === 'object') {
        if (parsed.theme === 'light' || parsed.theme === 'dark') {
          this.applyTheme(parsed.theme);
        } else {
          this.applyTheme('dark');
        }

        if (['calm', 'tense', 'apocalyptic'].includes(parsed.intensity)) {
          this.applyHorrorIntensity(parsed.intensity);
        } else {
          this.applyHorrorIntensity('tense');
        }
        return;
      }
    } catch {
      // ignore
    }
    this.applyTheme('dark');
    this.applyHorrorIntensity('tense');
  }

  toggleTheme() {
    const next = this.currentTheme() === 'dark' ? 'light' : 'dark';
    this.applyTheme(next);
  }

  setHorrorIntensity(intensity: HorrorIntensity) {
    this.applyHorrorIntensity(intensity);
  }

  private applyTheme(theme: ThemeMode) {
    this.currentTheme.set(theme);
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.classList.remove('dark', 'light');
    document.documentElement.classList.add(theme);
    this.savePreferences();
  }

  private applyHorrorIntensity(intensity: HorrorIntensity) {
    this.currentIntensity.set(intensity);
    document.documentElement.setAttribute('data-horror-intensity', intensity);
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
          intensity: this.currentIntensity(),
          updatedAt: new Date().toISOString(),
        })
      );
    } catch {
      // ignore
    }
  }
}
