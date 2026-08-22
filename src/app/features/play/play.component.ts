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
  templateUrl: './play.component.html',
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
