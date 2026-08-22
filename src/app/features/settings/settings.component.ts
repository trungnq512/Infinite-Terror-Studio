import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { BackButtonComponent } from '../../components/back-button/back-button.component';
import { HostPreferencesService } from '../../core/services/host-preferences.service';
import { HostApiService } from '../../core/services/host-api.service';
import { ProviderProfile } from '../../../types';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [CommonModule, FormsModule, BackButtonComponent],
  template: `
    <div class="max-w-4xl mx-auto p-4 sm:p-6">
      <div class="flex items-center justify-between mb-6 pb-4 border-b border-[var(--border)]">
        <app-back-button to="/" label="Về trang chủ"></app-back-button>
        <h1 class="text-xl sm:text-2xl font-bold font-serif text-[var(--foreground)]">
          Cài đặt chung & Mô hình AI
        </h1>
      </div>

      <!-- Status Notification -->
      <div
        *ngIf="statusMessage()"
        class="mb-6 p-4 rounded-xl text-sm font-mono whitespace-pre-line border transition-all"
        [ngClass]="statusMessage()?.startsWith('❌') ? 'bg-red-950/40 border-red-800/60 text-red-300' : 'bg-emerald-950/40 border-emerald-800/60 text-emerald-300'"
      >
        {{ statusMessage() }}
      </div>

      <div class="space-y-6">
        <!-- Provider Profiles Selection -->
        <section class="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6">
          <h2 class="text-base font-bold text-[var(--foreground)] mb-1 font-serif">
            Chọn Cấu hình Mô hình (Provider Profile)
          </h2>
          <p class="text-xs text-[var(--muted)] mb-4">
            Chọn nhà cung cấp AI để thực hiện mô phỏng chiến dịch và sinh narrative 1.500-3.000 từ.
          </p>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
            <button
              *ngFor="let p of profiles()"
              type="button"
              (click)="selectProfile(p.profileId)"
              class="p-4 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between"
              [ngClass]="
                selectedProfile()?.profileId === p.profileId
                  ? 'border-[var(--accent)] bg-[var(--surface-hover)] ring-2 ring-[var(--accent)]/30'
                  : 'border-[var(--border)] bg-[var(--background)] hover:border-[var(--muted)]'
              "
            >
              <div>
                <strong class="block text-sm text-[var(--foreground)] mb-1">{{ p.label }}</strong>
                <span class="text-xs font-mono text-[var(--muted)]">{{ p.providerId.toUpperCase() }} · {{ p.modelId }}</span>
              </div>
              <div class="mt-3 flex items-center gap-1.5">
                <span
                  class="w-2 h-2 rounded-full"
                  [ngClass]="p.apiKey ? 'bg-emerald-400' : 'bg-amber-400'"
                ></span>
                <span class="text-xs text-[var(--muted)]">
                  {{ p.apiKey ? 'Đã có API Key' : 'Chưa có Key' }}
                </span>
              </div>
            </button>
          </div>

          <!-- Selected Profile Edit Form -->
          <div *ngIf="selectedProfile()" class="pt-6 border-t border-[var(--border)] space-y-4">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label class="block text-xs font-medium mb-1.5 text-[var(--foreground)]">
                  Tên Profile
                </label>
                <input
                  type="text"
                  [(ngModel)]="selectedProfile()!.label"
                  class="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                />
              </div>

              <div>
                <label class="block text-xs font-medium mb-1.5 text-[var(--foreground)]">
                  Model ID
                </label>
                <select
                  [(ngModel)]="selectedProfile()!.modelId"
                  class="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                >
                  <ng-container *ngIf="selectedProfile()!.providerId === 'google'">
                    <option value="gemini-2.5-flash">gemini-2.5-flash (Khuyên dùng)</option>
                    <option value="gemini-2.5-pro">gemini-2.5-pro (Suy luận cao cấp)</option>
                    <option value="gemini-2.0-flash">gemini-2.0-flash</option>
                  </ng-container>

                  <ng-container *ngIf="selectedProfile()!.providerId === 'openai'">
                    <option value="gpt-4o-mini">gpt-4o-mini (Nhanh, tiết kiệm)</option>
                    <option value="gpt-4o">gpt-4o (Đỉnh cao)</option>
                    <option value="o1-mini">o1-mini (Reasoning cao)</option>
                  </ng-container>

                  <ng-container *ngIf="selectedProfile()!.providerId === 'xai'">
                    <option value="grok-2">grok-2</option>
                    <option value="grok-2-mini">grok-2-mini</option>
                  </ng-container>
                </select>
              </div>
            </div>

            <!-- API Key Input -->
            <div>
              <div class="flex items-center justify-between mb-1.5">
                <label class="text-xs font-medium text-[var(--foreground)]">
                  API Key (Bảo mật cục bộ & Server Vault)
                </label>
                <span *ngIf="selectedProfile()!.apiKey" class="text-xs text-emerald-400 font-mono">
                  ✓ Đã lưu ({{ getMaskedKey(selectedProfile()!.apiKey) }})
                </span>
              </div>
              <input
                type="password"
                [(ngModel)]="inputApiKey"
                [placeholder]="selectedProfile()!.apiKey ? 'Nhập key mới nếu muốn thay đổi...' : 'Dán API Key vào đây...'"
                class="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
              />
              <p class="text-xs text-[var(--muted)] mt-1">
                🔒 API Key chỉ được gửi tới Backend để gọi Provider, tuyệt đối không công khai trên trình duyệt.
              </p>
            </div>

            <!-- Action Buttons for Profile -->
            <div class="flex flex-wrap items-center justify-between gap-3 pt-4">
              <div class="flex items-center gap-2">
                <button
                  type="button"
                  (click)="testConnection()"
                  [disabled]="isTesting()"
                  class="px-4 py-2 rounded-xl bg-[var(--surface-hover)] border border-[var(--border)] text-[var(--foreground)] hover:border-[var(--accent)] text-sm font-medium cursor-pointer disabled:opacity-50"
                >
                  <span *ngIf="!isTesting()">🔌 Kiểm tra kết nối</span>
                  <span *ngIf="isTesting()">⏳ Đang test...</span>
                </button>

                <button
                  *ngIf="selectedProfile()!.apiKey"
                  type="button"
                  (click)="deleteKey()"
                  class="px-4 py-2 rounded-xl bg-red-950/30 border border-red-800/40 text-red-300 hover:bg-red-950/50 text-sm font-medium cursor-pointer"
                >
                  Xóa Key
                </button>
              </div>

              <button
                type="button"
                (click)="saveCurrentProfile()"
                class="px-6 py-2.5 rounded-xl bg-[var(--accent)] text-white hover:opacity-90 text-sm font-medium cursor-pointer shadow-sm"
              >
                Lưu cấu hình
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  `,
})
export class SettingsComponent implements OnInit {
  private prefs = inject(HostPreferencesService);
  private api = inject(HostApiService);

  readonly profiles = signal<ProviderProfile[]>([]);
  readonly selectedProfile = signal<ProviderProfile | null>(null);
  readonly statusMessage = signal<string | null>(null);
  readonly isTesting = signal(false);

  inputApiKey = '';

  ngOnInit() {
    this.refreshProfiles();
  }

  refreshProfiles() {
    const list = this.prefs.profiles();
    this.profiles.set(list);
    const active = this.prefs.getActiveProfile();
    this.selectedProfile.set(active ? { ...active } : list[0] ? { ...list[0] } : null);
  }

  selectProfile(id: string) {
    this.prefs.setActiveProfile(id);
    const target = this.prefs.profiles().find((p) => p.profileId === id);
    if (target) {
      this.selectedProfile.set({ ...target });
      this.inputApiKey = '';
    }
  }

  getMaskedKey(key?: string): string {
    if (!key) return '';
    return key.length > 8 ? `...${key.slice(-4)}` : '****';
  }

  saveCurrentProfile() {
    const p = this.selectedProfile();
    if (!p) return;

    if (this.inputApiKey && this.inputApiKey.trim()) {
      p.apiKey = this.inputApiKey.trim();
      p.credentialState = 'stored';
      p.credentialLast4 = p.apiKey.slice(-4);
    }

    this.prefs.saveProfile(p);
    this.prefs.setActiveProfile(p.profileId);
    this.refreshProfiles();
    this.statusMessage.set('✅ Đã lưu cấu hình Provider Profile thành công.');
  }

  deleteKey() {
    const p = this.selectedProfile();
    if (!p) return;
    this.prefs.deleteCredential(p.profileId);
    this.inputApiKey = '';
    this.refreshProfiles();
    this.statusMessage.set('Đã xóa API Key của profile này.');
  }

  async testConnection() {
    const p = this.selectedProfile();
    if (!p) return;

    const testProfile = {
      ...p,
      apiKey: this.inputApiKey.trim() || p.apiKey,
    };

    if (!testProfile.apiKey) {
      this.statusMessage.set('❌ Vui lòng nhập API Key trước khi kiểm tra kết nối.');
      return;
    }

    this.isTesting.set(true);
    this.statusMessage.set('⏳ Đang gửi request kiểm tra tới Provider API...');

    try {
      const res = await this.api.testConnection(testProfile);
      if (res && res.success) {
        this.statusMessage.set(`✅ Kết nối thành công tới ${testProfile.providerId.toUpperCase()} (${testProfile.modelId})!`);
      } else {
        this.statusMessage.set(`❌ Kiểm tra thất bại: ${res?.error || 'Không có phản hồi'}`);
      }
    } catch (err: any) {
      this.statusMessage.set(`❌ Lỗi kết nối: ${err?.message || 'Không thể gọi API'}`);
    } finally {
      this.isTesting.set(false);
    }
  }
}
