import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet } from '@angular/router';
import { ThemeService } from './core/services/theme.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, RouterOutlet],
  template: `
    <div class="min-h-screen flex flex-col bg-[var(--background)] text-[var(--foreground)] transition-colors duration-200">
      <!-- Fixed Top Header -->
      <header class="h-14 border-b border-[var(--border)] bg-[var(--surface)]/90 backdrop-blur-md sticky top-0 z-40 px-4 sm:px-6 flex items-center justify-between">
        <!-- Left: Wordmark Gunter (display-only, no navigation) -->
        <div class="flex items-center gap-2 select-none">
          <span
            class="font-bold text-lg tracking-wider font-serif text-[var(--foreground)]"
            title="Gunter Host Shell"
            aria-label="Gunter"
          >
            Gunter
          </span>
          <span class="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-[var(--surface-hover)] border border-[var(--border)] text-[var(--muted)]">
            v1.1
          </span>
        </div>

        <!-- Right: Theme Toggle Button -->
        <button
          type="button"
          (click)="themeService.toggleTheme()"
          [attr.aria-label]="themeService.currentTheme() === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'"
          class="p-2 rounded-xl border border-[var(--border)] bg-[var(--surface-hover)] text-[var(--foreground)] hover:border-[var(--accent)] transition-all cursor-pointer text-sm font-medium"
        >
          <span *ngIf="themeService.currentTheme() === 'dark'">☀</span>
          <span *ngIf="themeService.currentTheme() === 'light'">☾</span>
        </button>
      </header>

      <!-- Main Router Outlet Container -->
      <div class="flex-1 w-full">
        <router-outlet></router-outlet>
      </div>
    </div>
  `,
})
export class AppComponent {
  readonly themeService = inject(ThemeService);
}
