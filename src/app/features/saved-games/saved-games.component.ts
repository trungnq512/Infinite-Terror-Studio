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
  styleUrl: './saved-games.component.scss'
})
export class SavedGamesComponent implements OnInit {
  private storyMemory = inject(StoryMemoryService);
  private router = inject(Router);

  readonly campaignList = signal<CampaignSnapshot[]>([]);
  readonly statusMessage = signal<string | null>(null);
  readonly popupMessage = signal<string | null>(null);
  readonly confirmDeleteId = signal<string | null>(null);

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
  }

  deleteSave(id: string) {
    this.confirmDeleteId.set(id);
  }

  cancelDelete() {
    this.confirmDeleteId.set(null);
  }

  executeDelete() {
    const id = this.confirmDeleteId();
    if (id) {
      this.storyMemory.deleteCampaign(id);
      this.refresh();
      this.statusMessage.set(null);
      this.confirmDeleteId.set(null);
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
        if (!content || typeof content !== 'string' || content.trim() === 'undefined' || content.trim() === 'null') {
          this.statusMessage.set(null);
          this.showPopup('❌ File JSON không có nội dung hợp lệ.');
          return;
        }
        const parsed = JSON.parse(content);

        if (!parsed || parsed.format !== 'infinite-terror-save') {
          this.statusMessage.set(null);
          this.showPopup('❌ File JSON không đúng định dạng Saved Campaign.');
          return;
        }

        const campaignId = parsed.campaign?.id || `cmp-${Math.random().toString(36).slice(2, 10)}`;
        const restoredCampaign: CampaignSnapshot = {
          id: campaignId,
          name: parsed.campaign?.name || 'Chiến dịch phục hồi',
          status: parsed.campaign?.status || 'active',
          isHellMode: parsed.campaign?.isHellMode || false,
          eventSeq: parsed.campaign?.eventSeq || 1,
          sidebar: parsed.sidebarSnapshot || parsed.runtimeState,
          narratives: parsed.narrativeEntries || [],
          missions: parsed.missions || [],
          codexEntries: parsed.codexEntries || [],
        };

        this.storyMemory.saveCampaign(restoredCampaign);
        this.refresh();
        this.statusMessage.set(null);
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
