import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { BackButtonComponent } from '../../components/back-button/back-button.component';
import { StoryMemoryService } from '../../core/services/story-memory.service';
import { CampaignSnapshot } from '../../../types';

@Component({
  selector: 'app-saved-games',
  standalone: true,
  imports: [CommonModule, RouterLink, BackButtonComponent],
  template: `
    <div class="max-w-4xl mx-auto p-4 sm:p-6">
      <div class="flex items-center justify-between mb-6 pb-4 border-b border-[var(--border)]">
        <app-back-button to="/" label="Về trang chủ"></app-back-button>
        <h1 class="text-xl sm:text-2xl font-bold font-serif text-[var(--foreground)]">
          Saved Games (Chiến dịch đã lưu)
        </h1>
      </div>

      <!-- Action Toolbar -->
      <div class="flex items-center justify-between gap-4 mb-6 p-4 bg-[var(--surface)] border border-[var(--border)] rounded-2xl">
        <div>
          <strong class="block text-sm text-[var(--foreground)]">Nhập / Khôi phục Save File</strong>
          <span class="text-xs text-[var(--muted)]">Nhập file .json chứa snapshot đầy đủ của thế giới để chơi tiếp</span>
        </div>

        <label class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--accent)] text-white hover:opacity-90 font-medium text-sm transition-all cursor-pointer shadow-sm">
          <span>📥 Nhập Saved JSON</span>
          <input type="file" accept=".json" (change)="onImportSaveJson($event)" class="hidden" />
        </label>
      </div>

      <!-- Status notification -->
      <div *ngIf="statusMessage()" class="mb-6 p-4 rounded-xl text-sm font-mono whitespace-pre-line border bg-[var(--surface-hover)] border-[var(--border)] text-[var(--foreground)]">
        {{ statusMessage() }}
      </div>

      <!-- Campaign List -->
      <div *ngIf="campaignList().length === 0" class="p-12 text-center bg-[var(--surface)] border border-[var(--border)] rounded-2xl">
        <div class="text-4xl mb-3">📜</div>
        <h3 class="text-lg font-bold mb-1 text-[var(--foreground)] font-serif">Chưa có chiến dịch nào được lưu</h3>
        <p class="text-sm text-[var(--muted)] mb-6">Hãy khởi tạo một thế giới mới hoặc nhập file Save để tiếp tục cuộc phiêu lưu.</p>
        <a routerLink="/new-campaign" class="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--accent)] text-white font-medium text-sm">
          Khởi tạo thế giới mới
        </a>
      </div>

      <div *ngIf="campaignList().length > 0" class="space-y-4">
        <div
          *ngFor="let camp of campaignList()"
          class="p-5 bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--accent)] rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all"
        >
          <div class="space-y-1">
            <div class="flex items-center gap-2.5">
              <h3 class="font-bold text-base text-[var(--foreground)] font-serif">{{ camp.name }}</h3>
              <span class="px-2.5 py-0.5 rounded-full text-xs font-mono bg-[var(--surface-hover)] border border-[var(--border)] text-[var(--muted)]">
                Lượt #{{ camp.eventSeq || 1 }}
              </span>
              <span class="px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-950/40 text-emerald-300 border border-emerald-800/50">
                Đang hoạt động
              </span>
            </div>
            <p class="text-xs text-[var(--muted)]">
              Địa điểm: {{ camp.sidebar?.sceneContext?.locationLabel || 'The Hive' }} · Thời gian: {{ camp.sidebar?.sceneContext?.timeLabel || 'Ngày 1' }}
            </p>
          </div>

          <div class="flex items-center gap-2">
            <button
              (click)="openCampaign(camp.id)"
              class="px-4 py-2 rounded-xl bg-[var(--accent)] text-white hover:opacity-90 font-medium text-sm cursor-pointer shadow-sm"
            >
              Chơi tiếp ➜
            </button>
            <button
              (click)="exportSave(camp)"
              title="Xuất file Save JSON"
              class="p-2 rounded-xl bg-[var(--surface-hover)] border border-[var(--border)] text-[var(--foreground)] hover:border-[var(--accent)] cursor-pointer"
            >
              📥
            </button>
            <button
              (click)="deleteSave(camp.id)"
              title="Xóa chiến dịch này"
              class="p-2 rounded-xl bg-[var(--surface-hover)] border border-[var(--border)] text-red-400 hover:bg-red-950/30 cursor-pointer"
            >
              🗑️
            </button>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class SavedGamesComponent implements OnInit {
  private storyMemory = inject(StoryMemoryService);
  private router = inject(Router);

  readonly campaignList = signal<CampaignSnapshot[]>([]);
  readonly statusMessage = signal<string | null>(null);

  ngOnInit() {
    this.refresh();
  }

  refresh() {
    this.campaignList.set(this.storyMemory.refreshList());
  }

  openCampaign(id: string) {
    this.router.navigate(['/play', id]);
  }

  exportSave(campaign: CampaignSnapshot) {
    this.storyMemory.exportCampaignJson(campaign);
    this.statusMessage.set('Đã xuất file Saved Campaign JSON thành công.');
  }

  deleteSave(id: string) {
    if (confirm('Bạn có chắc chắn muốn xóa chiến dịch này không? Hành động này không thể hoàn tác.')) {
      this.storyMemory.deleteCampaign(id);
      this.refresh();
      this.statusMessage.set('Đã xóa chiến dịch thành công.');
    }
  }

  onImportSaveJson(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const content = e.target?.result as string;
        const parsed = JSON.parse(content);

        if (parsed.format !== 'infinite-terror-save') {
          this.statusMessage.set('❌ File JSON không đúng định dạng Saved Campaign.');
          return;
        }

        const campaignId = parsed.campaign?.id || `cmp-${Math.random().toString(36).slice(2, 10)}`;
        const restoredCampaign: CampaignSnapshot = {
          id: campaignId,
          name: parsed.campaign?.name || 'Chiến dịch phục hồi',
          status: parsed.campaign?.status || 'active',
          eventSeq: parsed.campaign?.eventSeq || 1,
          sidebar: parsed.sidebarSnapshot || parsed.runtimeState,
          narratives: parsed.narrativeEntries || [],
          codexEntries: parsed.codexEntries || [],
        };

        this.storyMemory.saveCampaign(restoredCampaign);
        this.refresh();
        this.statusMessage.set(`✅ Đã nhập chiến dịch "${restoredCampaign.name}" thành công.`);
        this.router.navigate(['/play', restoredCampaign.id]);
      } catch {
        this.statusMessage.set('❌ Lỗi đọc hoặc phân tích file JSON.');
      }
    };
    reader.readAsText(file);
    input.value = '';
  }
}
