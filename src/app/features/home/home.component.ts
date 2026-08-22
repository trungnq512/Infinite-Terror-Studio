import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <main class="min-h-[85vh] flex flex-col items-center justify-center p-6 text-center">
      <div class="max-w-md w-full flex flex-col items-center">
        <!-- Hero Fox Mark -->
        <div class="mb-6 flex justify-center">
          <img
            src="/assets/brand/infinity-terror-mark.svg"
            alt=""
            class="w-24 h-24 sm:w-28 sm:h-28 object-contain rounded-2xl shadow-md border border-[var(--border)]"
          />
        </div>

        <!-- Title -->
        <h1 class="text-3xl sm:text-4xl font-bold tracking-tight mb-2 text-[var(--foreground)] font-serif">
          Thế giới Chủ Thần
        </h1>
        <p class="text-[var(--muted)] text-sm sm:text-base mb-10 max-w-sm">
          Không gian Luân Hồi · Mô phỏng sinh tồn khắc nghiệt · Tiểu thuyết nhập vai tương tác
        </p>

        <!-- 4 Primary Actions Grid -->
        <div class="w-full grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <a
            routerLink="/new-campaign"
            class="flex items-center justify-center gap-2.5 px-5 py-4 rounded-xl border border-[var(--accent)] bg-[var(--accent)] text-white hover:opacity-90 font-medium text-base transition-all shadow-sm cursor-pointer"
          >
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path>
            </svg>
            <span>Khởi tạo thế giới</span>
          </a>

          <a
            routerLink="/saved-games"
            class="flex items-center justify-center gap-2.5 px-5 py-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] hover:bg-[var(--surface-hover)] font-medium text-base transition-all cursor-pointer"
          >
            <svg class="w-5 h-5 text-[var(--muted)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4"></path>
            </svg>
            <span>Saved Game</span>
          </a>

          <a
            routerLink="/settings"
            class="flex items-center justify-center gap-2.5 px-5 py-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] hover:bg-[var(--surface-hover)] font-medium text-base transition-all cursor-pointer"
          >
            <svg class="w-5 h-5 text-[var(--muted)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"></path>
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path>
            </svg>
            <span>Cài đặt chung</span>
          </a>

          <a
            routerLink="/general-info"
            class="flex items-center justify-center gap-2.5 px-5 py-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] hover:bg-[var(--surface-hover)] font-medium text-base transition-all cursor-pointer"
          >
            <svg class="w-5 h-5 text-[var(--muted)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path>
            </svg>
            <span>Thông tin chung</span>
          </a>
        </div>
      </div>
    </main>
  `,
})
export class HomeComponent {}
