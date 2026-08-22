import { Component, inject, signal, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { StoryMemoryService } from '../../core/services/story-memory.service';
import { HostPreferencesService } from '../../core/services/host-preferences.service';
import { HostApiService } from '../../core/services/host-api.service';
import { CampaignSnapshot } from '../../../types';

type ActiveDialog = 'none' | 'skills' | 'status' | 'inventory' | 'codex' | 'save_exit';

@Component({
  selector: 'app-play',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div *ngIf="!campaign()" class="p-12 text-center">
      <p class="text-[var(--muted)] text-base mb-4">Đang tải chiến dịch...</p>
      <button (click)="goHome()" class="px-4 py-2 bg-[var(--surface-hover)] border border-[var(--border)] rounded-xl text-sm">
        Về trang chủ
      </button>
    </div>

    <div *ngIf="campaign()" class="max-w-7xl mx-auto p-3 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 min-h-[90vh]">
      <!-- LEFT COLUMN: Narrative Reader & Action Composer -->
      <main class="lg:col-span-8 flex flex-col space-y-4">
        <!-- Top bar -->
        <div class="flex items-center justify-between p-3.5 bg-[var(--surface)] border border-[var(--border)] rounded-2xl">
          <div class="flex items-center gap-3">
            <button
              (click)="goHome()"
              class="px-3 py-1 rounded-lg border border-[var(--border)] bg-[var(--background)] hover:bg-[var(--surface-hover)] text-xs font-medium cursor-pointer"
            >
              ← Trang chủ
            </button>
            <h1 class="font-bold text-base text-[var(--foreground)] font-serif truncate max-w-xs sm:max-w-md">
              {{ campaign()?.name }}
            </h1>
          </div>
          <div class="flex items-center gap-2">
            <span class="px-2.5 py-0.5 rounded-full text-xs font-mono bg-emerald-950/40 text-emerald-300 border border-emerald-800/50">
              Lượt #{{ campaign()?.eventSeq || 1 }}
            </span>
          </div>
        </div>

        <!-- Status Message Banner -->
        <div
          *ngIf="statusMessage()"
          class="p-4 rounded-xl text-xs sm:text-sm font-mono whitespace-pre-line border transition-all"
          [ngClass]="statusMessage()?.startsWith('❌') ? 'bg-red-950/40 border-red-800/60 text-red-300' : 'bg-emerald-950/40 border-emerald-800/60 text-emerald-300'"
        >
          {{ statusMessage() }}
        </div>

        <!-- Narrative Reader Timeline -->
        <div class="flex-1 bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-4 sm:p-6 overflow-y-auto max-h-[60vh] space-y-6">
          <div
            *ngFor="let item of campaign()?.narratives; let i = index"
            class="space-y-3 pb-6 border-b border-[var(--border)] last:border-b-0 last:pb-0"
          >
            <!-- Player Action Header -->
            <div *ngIf="item.playerAction && item.playerAction !== 'Khởi tạo chiến dịch'" class="flex items-start gap-2 text-xs font-mono text-[var(--muted)]">
              <span class="px-2 py-0.5 rounded bg-[var(--surface-hover)] border border-[var(--border)] text-[var(--foreground)]">
                Lượt #{{ item.eventSeq }}
              </span>
              <span class="italic text-[var(--muted)]">"{{ item.playerAction }}"</span>
            </div>

            <!-- Narrative Text Body -->
            <div class="text-[var(--foreground)] font-serif leading-relaxed text-sm sm:text-base whitespace-pre-line">
              {{ item.narrative }}
            </div>
          </div>
        </div>

        <!-- Action Composer -->
        <div class="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-4 space-y-3">
          <div class="flex items-center justify-between text-xs text-[var(--muted)]">
            <span>Hành động / Lời thoại / Quan sát:</span>
            <span>{{ actionText.length }}/1000 ký tự (Ctrl+Enter để gửi)</span>
          </div>

          <textarea
            rows="3"
            [(ngModel)]="actionText"
            (keydown)="onKeyDown($event)"
            placeholder="Viết nhân vật của bạn làm, nói, nghĩ hoặc quan sát điều gì..."
            class="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)] resize-y"
          ></textarea>

          <div class="flex items-center justify-between pt-1">
            <span class="text-xs text-[var(--muted)]">
              💡 Nêu ý định và quan sát. Tránh tự khẳng định kết quả trúng đích hoặc sinh đồ bất hợp lệ.
            </span>

            <button
              type="button"
              (click)="sendAction()"
              [disabled]="!actionText.trim() || isSubmitting()"
              class="px-6 py-2.5 rounded-xl bg-[var(--accent)] text-white hover:opacity-90 font-medium text-sm transition-all shadow-sm cursor-pointer disabled:opacity-50"
            >
              <span *ngIf="!isSubmitting()">Gửi hành động ➜</span>
              <span *ngIf="isSubmitting()">⏳ Đang xử lý...</span>
            </button>
          </div>
        </div>
      </main>

      <!-- RIGHT COLUMN: Sidebar Snapshot & Panel Drawer Triggers -->
      <aside class="lg:col-span-4 space-y-4">
        <!-- 1. Thời gian & địa điểm -->
        <div class="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-4 space-y-2">
          <div class="flex items-center justify-between">
            <strong class="text-xs uppercase tracking-wider text-[var(--muted)] font-mono">Thời gian & Địa điểm</strong>
            <span class="w-2 h-2 rounded-full bg-emerald-400"></span>
          </div>
          <div class="text-sm font-medium text-[var(--foreground)]">
            📍 {{ campaign()?.sidebar?.sceneContext?.locationLabel || 'The Hive' }}
          </div>
          <div class="text-xs text-[var(--muted)]">
            ⏳ {{ campaign()?.sidebar?.sceneContext?.timeLabel || 'Ngày 1' }}
          </div>
          <div *ngIf="campaign()?.sidebar?.sceneContext?.locationDetail" class="text-xs italic text-[var(--muted)]">
            {{ campaign()?.sidebar?.sceneContext?.locationDetail }}
          </div>
        </div>

        <!-- 2. Thông tin nhân vật & Sáu tố chất -->
        <div class="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-4 space-y-3">
          <div class="flex items-center justify-between border-b border-[var(--border)] pb-2">
            <div>
              <h2 class="font-bold text-sm text-[var(--foreground)] font-serif">
                {{ campaign()?.sidebar?.character?.name || campaign()?.name }}
              </h2>
              <span class="text-xs text-[var(--muted)]">
                {{ campaign()?.sidebar?.character?.publicIdentity || 'Người mới' }}
              </span>
            </div>
            <span class="text-xs font-mono text-[var(--muted)]">Sáu tố chất</span>
          </div>

          <div class="grid grid-cols-2 gap-2 text-xs">
            <div class="p-2 bg-[var(--surface-hover)] rounded-lg">
              <span class="text-[var(--muted)] block">Trí lực</span>
              <strong class="text-[var(--foreground)] text-sm">
                {{ campaign()?.sidebar?.attributes?.intelligence?.current || 100 }}
              </strong>
            </div>
            <div class="p-2 bg-[var(--surface-hover)] rounded-lg">
              <span class="text-[var(--muted)] block">Tinh thần lực</span>
              <strong class="text-[var(--foreground)] text-sm">
                {{ campaign()?.sidebar?.attributes?.mentalForce?.current || 100 }}
              </strong>
            </div>
            <div class="p-2 bg-[var(--surface-hover)] rounded-lg">
              <span class="text-[var(--muted)] block">Phản xạ thần kinh</span>
              <strong class="text-[var(--foreground)] text-sm">
                {{ campaign()?.sidebar?.attributes?.neuralReflex?.current || 100 }}
              </strong>
            </div>
            <div class="p-2 bg-[var(--surface-hover)] rounded-lg">
              <span class="text-[var(--muted)] block">Sức mạnh cơ bắp</span>
              <strong class="text-[var(--foreground)] text-sm">
                {{ campaign()?.sidebar?.attributes?.muscleStrength?.current || 100 }}
              </strong>
            </div>
            <div class="p-2 bg-[var(--surface-hover)] rounded-lg">
              <span class="text-[var(--muted)] block">Tế bào hoạt lực</span>
              <strong class="text-[var(--foreground)] text-sm">
                {{ campaign()?.sidebar?.attributes?.cellVitality?.current || 100 }}
              </strong>
            </div>
            <div class="p-2 bg-[var(--surface-hover)] rounded-lg">
              <span class="text-[var(--muted)] block">Miễn dịch lực</span>
              <strong class="text-[var(--foreground)] text-sm">
                {{ campaign()?.sidebar?.attributes?.immunity?.current || 100 }}
              </strong>
            </div>
          </div>
        </div>

        <!-- 3. Tài sản (Điểm thưởng + Chi tiết phụ tuyến) -->
        <div class="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-4 space-y-2.5">
          <div class="flex items-center justify-between">
            <strong class="text-xs uppercase tracking-wider text-[var(--muted)] font-mono">Tài sản</strong>
            <span class="text-xs font-mono text-[var(--accent)] font-bold">
              {{ campaign()?.sidebar?.assets?.rewardPoints || 0 }} Điểm
            </span>
          </div>

          <div class="grid grid-cols-4 gap-1.5 text-center text-xs">
            <div class="p-1.5 bg-[var(--surface-hover)] rounded">
              <span class="text-[var(--muted)] block text-[10px]">F</span>
              <strong>{{ campaign()?.sidebar?.assets?.sidePlotDetails?.F || 0 }}</strong>
            </div>
            <div class="p-1.5 bg-[var(--surface-hover)] rounded">
              <span class="text-[var(--muted)] block text-[10px]">D</span>
              <strong>{{ campaign()?.sidebar?.assets?.sidePlotDetails?.D || 0 }}</strong>
            </div>
            <div class="p-1.5 bg-[var(--surface-hover)] rounded">
              <span class="text-[var(--muted)] block text-[10px]">C</span>
              <strong>{{ campaign()?.sidebar?.assets?.sidePlotDetails?.C || 0 }}</strong>
            </div>
            <div class="p-1.5 bg-[var(--surface-hover)] rounded">
              <span class="text-[var(--muted)] block text-[10px]">B</span>
              <strong>{{ campaign()?.sidebar?.assets?.sidePlotDetails?.B || 0 }}</strong>
            </div>
            <div class="p-1.5 bg-[var(--surface-hover)] rounded">
              <span class="text-[var(--muted)] block text-[10px]">A</span>
              <strong>{{ campaign()?.sidebar?.assets?.sidePlotDetails?.A || 0 }}</strong>
            </div>
            <div class="p-1.5 bg-[var(--surface-hover)] rounded">
              <span class="text-[var(--muted)] block text-[10px]">S</span>
              <strong>{{ campaign()?.sidebar?.assets?.sidePlotDetails?.S || 0 }}</strong>
            </div>
            <div class="p-1.5 bg-[var(--surface-hover)] rounded">
              <span class="text-[var(--muted)] block text-[10px]">SS</span>
              <strong>{{ campaign()?.sidebar?.assets?.sidePlotDetails?.SS || 0 }}</strong>
            </div>
            <div class="p-1.5 bg-[var(--surface-hover)] rounded">
              <span class="text-[var(--muted)] block text-[10px]">SSS</span>
              <strong>{{ campaign()?.sidebar?.assets?.sidePlotDetails?.SSS || 0 }}</strong>
            </div>
          </div>
        </div>

        <!-- 4. Quick Panel Buttons -->
        <div class="grid grid-cols-2 gap-2">
          <button
            (click)="openDialog('skills')"
            class="p-3 rounded-xl bg-[var(--surface)] border border-[var(--border)] hover:bg-[var(--surface-hover)] text-xs font-medium text-[var(--foreground)] flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span>⚡ Kỹ năng</span>
          </button>

          <button
            (click)="openDialog('status')"
            class="p-3 rounded-xl bg-[var(--surface)] border border-[var(--border)] hover:bg-[var(--surface-hover)] text-xs font-medium text-[var(--foreground)] flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span>❤️ Trạng thái</span>
          </button>

          <button
            (click)="openDialog('inventory')"
            class="p-3 rounded-xl bg-[var(--surface)] border border-[var(--border)] hover:bg-[var(--surface-hover)] text-xs font-medium text-[var(--foreground)] flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span>🎒 Túi đồ</span>
          </button>

          <button
            (click)="openDialog('codex')"
            class="p-3 rounded-xl bg-[var(--surface)] border border-[var(--border)] hover:bg-[var(--surface-hover)] text-xs font-medium text-[var(--foreground)] flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span>📖 Từ điển Codex</span>
          </button>
        </div>

        <!-- 5. Lưu & Thoát Button -->
        <button
          (click)="openDialog('save_exit')"
          class="w-full py-3 rounded-xl bg-[var(--surface-hover)] border border-[var(--border)] hover:border-[var(--accent)] text-sm font-medium text-[var(--foreground)] transition-all cursor-pointer"
        >
          💾 Lưu & Thoát
        </button>
      </aside>
    </div>

    <!-- DIALOG MODALS -->
    <div
      *ngIf="activeDialog() !== 'none'"
      class="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
    >
      <div class="bg-[var(--surface)] border border-[var(--border)] rounded-2xl max-w-lg w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
        <!-- Dialog Header -->
        <div class="p-4 border-b border-[var(--border)] flex items-center justify-between">
          <h3 class="font-bold text-base text-[var(--foreground)] font-serif">
            <ng-container [ngSwitch]="activeDialog()">
              <span *ngSwitchCase="'skills'">⚡ Kỹ năng đã xác nhận</span>
              <span *ngSwitchCase="'status'">❤️ Tình trạng & Thể trạng</span>
              <span *ngSwitchCase="'inventory'">🎒 Túi đồ mang theo</span>
              <span *ngSwitchCase="'codex'">📖 Từ điển Codex</span>
              <span *ngSwitchCase="'save_exit'">💾 Lưu & Thoát Chiến Dịch</span>
            </ng-container>
          </h3>
          <button (click)="closeDialog()" class="text-[var(--muted)] hover:text-[var(--foreground)] p-1 cursor-pointer">
            ✕
          </button>
        </div>

        <!-- Dialog Body -->
        <div class="p-5 overflow-y-auto flex-1 text-sm space-y-4">
          <!-- Skills Content -->
          <div *ngIf="activeDialog() === 'skills'" class="space-y-3">
            <div class="p-3.5 bg-[var(--surface-hover)] border border-[var(--border)] rounded-xl">
              <strong class="block text-[var(--foreground)] mb-1">Kỹ năng người thường</strong>
              <p class="text-xs text-[var(--muted)]">
                Kỹ năng chuyên môn hoặc kinh nghiệm đời sống đã qua kiểm chứng của nhân vật. Chưa thức tỉnh Cơ nhân tỏa hay cường hóa siêu nhiên.
              </p>
            </div>
          </div>

          <!-- Status Content -->
          <div *ngIf="activeDialog() === 'status'" class="space-y-3">
            <div class="p-3 bg-[var(--surface-hover)] border border-[var(--border)] rounded-xl space-y-1">
              <strong class="block text-xs uppercase text-[var(--muted)] font-mono">1. Thể trạng</strong>
              <p class="text-xs text-[var(--foreground)]">Ý thức tỉnh táo. Thể trạng bình thường, chưa ghi nhận vết thương nặng.</p>
            </div>
            <div class="p-3 bg-[var(--surface-hover)] border border-[var(--border)] rounded-xl space-y-1">
              <strong class="block text-xs uppercase text-[var(--muted)] font-mono">2. Cường hóa & Nền tảng</strong>
              <p class="text-xs text-[var(--muted)]">Chưa có huyết thống hoặc cải tạo cơ thể đặc thù.</p>
            </div>
            <div class="p-3 bg-[var(--surface-hover)] border border-[var(--border)] rounded-xl space-y-1">
              <strong class="block text-xs uppercase text-[var(--muted)] font-mono">3. Hiệu ứng đang tác động</strong>
              <p class="text-xs text-[var(--muted)]">Vòng bảo hộ tân binh (sắp hết hạn).</p>
            </div>
          </div>

          <!-- Inventory Content -->
          <div *ngIf="activeDialog() === 'inventory'" class="space-y-3">
            <div class="p-3 bg-[var(--surface-hover)] border border-[var(--border)] rounded-xl space-y-1">
              <strong class="block text-xs uppercase text-[var(--muted)] font-mono">Đang mang bên mình</strong>
              <p class="text-xs text-[var(--foreground)]">Điện thoại di động (không có sóng), ví tiền, bật lửa mini, chùm chìa khóa.</p>
            </div>
          </div>

          <!-- Codex Content -->
          <div *ngIf="activeDialog() === 'codex'" class="space-y-3">
            <div *ngFor="let entry of campaign()?.codexEntries" class="p-3 bg-[var(--surface-hover)] border border-[var(--border)] rounded-xl space-y-1">
              <div class="flex items-center justify-between">
                <strong class="text-sm text-[var(--foreground)]">{{ entry.name }}</strong>
                <span class="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-[var(--background)] text-[var(--muted)]">{{ entry.kind }}</span>
              </div>
              <p class="text-xs text-[var(--muted)]">{{ entry.description }}</p>
            </div>
          </div>

          <!-- Save & Exit Content -->
          <div *ngIf="activeDialog() === 'save_exit'" class="space-y-4 text-center py-2">
            <p class="text-sm text-[var(--foreground)]">
              Bạn có muốn xuất file <strong>Saved Campaign JSON</strong> để lưu trữ toàn bộ dữ liệu chiến dịch trước khi thoát không?
            </p>
            <div class="flex justify-center gap-3">
              <button
                (click)="exportAndExit()"
                class="px-5 py-2.5 rounded-xl bg-[var(--accent)] text-white font-medium text-sm cursor-pointer shadow-sm"
              >
                Xuất file & Về trang chủ
              </button>
              <button
                (click)="justExit()"
                class="px-5 py-2.5 rounded-xl bg-[var(--surface-hover)] border border-[var(--border)] text-sm cursor-pointer"
              >
                Chỉ về trang chủ
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class PlayComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private storyMemory = inject(StoryMemoryService);
  private prefs = inject(HostPreferencesService);
  private api = inject(HostApiService);

  readonly campaign = signal<CampaignSnapshot | null>(null);
  readonly statusMessage = signal<string | null>(null);
  readonly isSubmitting = signal(false);
  readonly activeDialog = signal<ActiveDialog>('none');

  actionText = '';

  ngOnInit() {
    this.route.paramMap.subscribe((params) => {
      const id = params.get('campaignId');
      if (id) {
        const found = this.storyMemory.getCampaign(id);
        if (found) {
          this.campaign.set(found);
        } else {
          this.statusMessage.set('Không tìm thấy chiến dịch này.');
        }
      }
    });
  }

  onKeyDown(e: KeyboardEvent) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      this.sendAction();
    }
  }

  async sendAction() {
    const act = this.actionText.trim();
    const camp = this.campaign();
    if (!act || !camp || this.isSubmitting()) return;

    this.isSubmitting.set(true);
    this.statusMessage.set('⏳ Đang mô phỏng diễn biến...');

    const profile = this.prefs.getActiveProfile();

    try {
      const res = await this.api.submitTurn(camp, act, profile);

      if (res.kind === 'prompt_invalid') {
        this.statusMessage.set(`❌ [PROMPT KHÔNG HỢP LỆ]\nLý do: ${res.reason}\nCách sửa: ${res.correction}`);
        this.isSubmitting.set(false);
        return;
      }

      if (res.kind === 'success' && res.campaign) {
        this.storyMemory.saveCampaign(res.campaign);
        this.campaign.set(res.campaign);
        this.actionText = '';
        this.statusMessage.set('✅ Đã ghi nhận lượt hành động.');
      }
    } catch {
      this.statusMessage.set('Lỗi thực thi lượt.');
    } finally {
      this.isSubmitting.set(false);
    }
  }

  openDialog(d: ActiveDialog) {
    this.activeDialog.set(d);
  }

  closeDialog() {
    this.activeDialog.set('none');
  }

  exportAndExit() {
    const camp = this.campaign();
    if (camp) {
      this.storyMemory.exportCampaignJson(camp);
    }
    this.closeDialog();
    this.goHome();
  }

  justExit() {
    this.closeDialog();
    this.goHome();
  }

  goHome() {
    this.router.navigate(['/']);
  }
}
