import { Component, inject, signal, computed, OnInit, OnDestroy } from '@angular/core';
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
  readonly popupMessage = signal<string | null>(null);
  readonly isSubmitting = signal(false);
  readonly activeDialog = signal<ActiveDialog>('none');

  readonly inventoryItems = computed(() => {
    const camp = this.campaign();
    if (!camp || !camp.codexEntries) return [];
    return camp.codexEntries.filter((e: any) => e.kind === 'item');
  });

  readonly inventoryPlaceholders = computed(() => {
    const items = this.inventoryItems();
    const count = Math.max(0, 6 - items.length);
    return Array.from({ length: count }).map((_, i) => i);
  });

  readonly skillPlaceholders = computed(() => {
    // Currently no real skills are stored, just placeholders
    return Array.from({ length: 6 }).map((_, i) => i);
  });

  searchCodexText = signal('');
  selectedCodexEntry = signal<any | null>(null);

  readonly filteredCodexEntries = computed(() => {
    const camp = this.campaign();
    if (!camp || !camp.codexEntries) return [];
    const search = this.searchCodexText().toLowerCase();
    if (!search) return camp.codexEntries;
    return camp.codexEntries.filter((e: any) => 
      e.name.toLowerCase().includes(search) || 
      e.description.toLowerCase().includes(search)
    );
  });

  readonly parsedNarratives = computed(() => {
    const camp = this.campaign();
    if (!camp || !camp.narratives) return [];
    
    const entries: any[] = camp.codexEntries || [];
    let regex: RegExp | null = null;
    let sortedEntries: any[] = [];
    
    if (entries.length > 0) {
      sortedEntries = [...entries].sort((a: any, b: any) => b.name.length - a.name.length);
      const escapeRegExp = (str: string) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const namesRegex = sortedEntries.map(e => escapeRegExp(e.name)).join('|');
      regex = new RegExp(`(${namesRegex})`, 'gi');
    }

    return camp.narratives.map(item => {
      if (!regex || !item.narrative) {
        return { ...item, parsedText: [{ type: 'text', content: item.narrative || '' }] };
      }

      const parts = item.narrative.split(regex);
      const parsedText: { type: 'text' | 'codex', content: string, entry?: any }[] = [];
      parts.forEach(part => {
        if (!part) return;
        const foundEntry = sortedEntries.find(e => e.name.toLowerCase() === part.toLowerCase());
        if (foundEntry) {
          parsedText.push({ type: 'codex', content: part, entry: foundEntry });
        } else {
          parsedText.push({ type: 'text', content: part });
        }
      });

      return { ...item, parsedText };
    });
  });

  actionText = '';

  openCodexEntry(entry: any) {
    this.openDialog('codex');
    this.searchCodexText.set('');
    this.selectedCodexEntry.set(entry);
  }

  ngOnInit() {
    this.route.paramMap.subscribe((params) => {
      const id = params.get('campaignId');
      if (id) {
        const found = this.storyMemory.getCampaign(id);
        if (found) {
          this.campaign.set(found);
        } else {
          this.showPopup('❌ Không tìm thấy chiến dịch này.');
        }
      }
    });
  }

  showPopup(message: string) {
    this.popupMessage.set(message);
  }

  closePopup() {
    this.popupMessage.set(null);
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
        this.statusMessage.set(null);
        this.showPopup(`❌ [PROMPT KHÔNG HỢP LỆ]\n\nLý do: ${res.reason}\n\nCách sửa: ${res.correction}`);
        this.isSubmitting.set(false);
        return;
      }

      if (res.kind === 'success' && res.campaign) {
        this.storyMemory.saveCampaign(res.campaign);
        this.campaign.set(res.campaign);
        this.actionText = '';
        this.statusMessage.set(null);
        this.showPopup('✅ Đã ghi nhận lượt hành động.');
      }
    } catch (err: any) {
      console.error('Lỗi kỹ thuật khi thực thi lượt:', err);
      this.statusMessage.set(null);
      
      let errorMsg = 'Lỗi không xác định.';
      if (err.error) {
        if (err.error.kind === 'invalid') {
          errorMsg = `${err.error.reason || ''}\n${err.error.correction ? 'Cách sửa: ' + err.error.correction : ''}`.trim();
        } else if (err.error.publicMessage) {
          errorMsg = err.error.publicMessage;
        } else if (err.error.error) {
          errorMsg = err.error.error;
        }
      } else if (err.message) {
        errorMsg = 'Lỗi kết nối máy chủ hoặc API, vui lòng xem log trong DevTools Console.';
      }

      this.showPopup(`❌ Lỗi thực thi lượt:\n\n${errorMsg}`);
    } finally {
      this.isSubmitting.set(false);
    }
  }

  openDialog(d: ActiveDialog) {
    this.activeDialog.set(d);
    if (d === 'codex') {
      this.searchCodexText.set('');
      this.selectedCodexEntry.set(null);
    }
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
