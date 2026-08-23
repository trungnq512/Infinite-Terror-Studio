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
  templateUrl: './saved-games.component.html',
})
export class SavedGamesComponent implements OnInit {
  private storyMemory = inject(StoryMemoryService);
  private router = inject(Router);

  readonly campaignList = signal<CampaignSnapshot[]>([]);
  readonly statusMessage = signal<string | null>(null);
  readonly popupMessage = signal<string | null>(null);

  ngOnInit() {
    this.refresh();
  }

  showPopup(message: string) {
    this.popupMessage.set(message);
  }

  closePopup() {
    this.popupMessage.set(null);
  }

  refresh() {
    this.campaignList.set(this.storyMemory.refreshList());
  }

  openCampaign(id: string) {
    this.router.navigate(['/play', id]);
  }

  exportSave(campaign: CampaignSnapshot) {
    this.storyMemory.exportCampaignJson(campaign);
    this.statusMessage.set(null);
    this.showPopup('Đã xuất file Saved Campaign JSON thành công.');
  }

  deleteSave(id: string) {
    if (confirm('Bạn có chắc chắn muốn xóa chiến dịch này không? Hành động này không thể hoàn tác.')) {
      this.storyMemory.deleteCampaign(id);
      this.refresh();
      this.statusMessage.set(null);
      this.showPopup('Đã xóa chiến dịch thành công.');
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
          this.statusMessage.set(null);
          this.showPopup('❌ File JSON không đúng định dạng Saved Campaign.');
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
        this.statusMessage.set(null);
        this.showPopup(`✅ Đã nhập chiến dịch "${restoredCampaign.name}" thành công.`);
        this.router.navigate(['/play', restoredCampaign.id]);
      } catch (err: any) {
        console.error('Lỗi đọc hoặc phân tích file JSON lưu game:', err);
        this.statusMessage.set(null);
        this.showPopup('❌ Lỗi đọc hoặc phân tích file JSON.');
      }
    };
    reader.readAsText(file);
    input.value = '';
  }
}
