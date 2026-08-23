import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { StoryMemoryService } from '../../core/services/story-memory.service';
import { HostPreferencesService } from '../../core/services/host-preferences.service';
import { HostApiService } from '../../core/services/host-api.service';
import { ContextEngineService } from '../../core/ai/context-engine.service';
import { AssembledContext } from '../../core/models/story-context.models';
import { CampaignSnapshot } from '../../../types';

type ActiveDialog = 'none' | 'skills' | 'status' | 'inventory' | 'codex' | 'missions' | 'save_exit' | 'context_inspector';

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
  readonly prefs = inject(HostPreferencesService);
  private api = inject(HostApiService);
  readonly contextEngine = inject(ContextEngineService);

  readonly campaign = signal<CampaignSnapshot | null>(null);
  readonly statusMessage = signal<string | null>(null);
  readonly popupMessage = signal<string | null>(null);
  readonly isSubmitting = signal(false);
  readonly activeDialog = signal<ActiveDialog>('none');
  readonly inspectedContext = signal<AssembledContext | null>(null);
  readonly copyStatus = signal<string | null>(null);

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
  
  readonly actualSkills = computed(() => {
    const camp = this.campaign();
    if (!camp || !camp.codexEntries) return [];
    return camp.codexEntries.filter((e: any) => e.kind === 'skill');
  });

  readonly skillPlaceholders = computed(() => {
    const skills = this.actualSkills();
    const count = Math.max(0, 6 - skills.length);
    return Array.from({ length: count }).map((_, i) => i);
  });

  readonly actualStatuses = computed(() => {
    const camp = this.campaign();
    if (!camp || !camp.codexEntries) return [];
    return camp.codexEntries.filter((e: any) => e.kind === 'status');
  });

  searchCodexText = signal('');
  selectedCodexEntry = signal<any | null>(null);
  selectedMission = signal<any | null>(null);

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
    let sortedAliases: { name: string, entry: any }[] = [];
    
    if (entries.length > 0) {
      // Create a flat list of all names, shortNames, and titles linked to their entries
      entries.forEach(e => {
        if (e.name) sortedAliases.push({ name: e.name.trim(), entry: e });
        if (e.shortName) sortedAliases.push({ name: e.shortName.trim(), entry: e });
        if (e.title) sortedAliases.push({ name: e.title.trim(), entry: e });
      });

      // Deduplicate by name (case-insensitive)
      const seen = new Set<string>();
      sortedAliases = sortedAliases.filter(a => {
        const lower = a.name.toLowerCase();
        if (seen.has(lower)) return false;
        seen.add(lower);
        return true;
      });

      // Filter out empty or extremely short names that might cause issues
      sortedAliases = sortedAliases.filter(a => a.name.length >= 2);

      // Sort by length descending to match longest possible string first
      sortedAliases.sort((a, b) => b.name.length - a.name.length);
      
      if (sortedAliases.length > 0) {
        const escapeRegExp = (str: string) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const namesRegex = sortedAliases.map(a => escapeRegExp(a.name)).join('|');
        regex = new RegExp(`(${namesRegex})`, 'gi');
      }
    }

    return camp.narratives.map(item => {
      if (!item.narrative) {
        return { ...item, parsedText: [{ type: 'text', content: '' }] };
      }

      // Step 1: Detect [...] and separate into parts
      const bracketRegex = /(\[[^\]]+\])/g;
      const narrativeParts = item.narrative.split(bracketRegex);

      const finalParsedParts: { type: 'text' | 'codex' | 'notification', content: string, entry?: any }[] = [];

      narrativeParts.forEach(narrativePart => {
        if (!narrativePart) return;

        if (narrativePart.startsWith('[') && narrativePart.endsWith(']')) {
          finalParsedParts.push({ type: 'notification', content: narrativePart });
        } else {
          // Step 2: In non-notification text, parse codex highlights
          if (!regex) {
            finalParsedParts.push({ type: 'text', content: narrativePart });
          } else {
            const codexParts = narrativePart.split(regex);
            codexParts.forEach(codexPart => {
              if (!codexPart) return;
              const partLower = codexPart.toLowerCase();
              const found = sortedAliases.find(a => a.name.toLowerCase() === partLower);
              if (found) {
                finalParsedParts.push({ type: 'codex', content: codexPart, entry: found.entry });
              } else {
                finalParsedParts.push({ type: 'text', content: codexPart });
              }
            });
          }
        }
      });

      return { ...item, parsedText: finalParsedParts };
    });
  });

  readonly activeMissions = computed(() => {
    return this.campaign()?.missions || [];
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

    if (camp.status === 'dead') {
      this.showPopup('💀 Nhân vật đã kiệt sức hoặc tử vong. Bạn không thể thực hiện thêm hành động trong chiến dịch này.');
      return;
    }

    this.isSubmitting.set(true);
    this.statusMessage.set(null);

    const profile = this.prefs.getActiveProfile();

    try {
      // Assemble compact 5-layer context
      const assembledContext = this.contextEngine.assembleContext(camp, act, profile?.modelId);
      this.inspectedContext.set(assembledContext);

      const res = await this.api.submitTurn(camp, act, profile, assembledContext);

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

        // Background memory summarization if threshold met
        if (this.storyMemory.shouldSummarize(res.campaign)) {
          this.storyMemory.summarizeTurnsLocally(res.campaign);
        }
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

  openContextInspector() {
    const camp = this.campaign();
    if (!camp) return;
    const act = this.actionText.trim() || 'Tôi quan sát xung quanh và kiểm tra tình hình hiện tại.';
    const profile = this.prefs.getActiveProfile();
    const assembled = this.contextEngine.assembleContext(camp, act, profile?.modelId);
    this.inspectedContext.set(assembled);
    this.openDialog('context_inspector');
  }

  async copyAssembledContext() {
    const inspected = this.inspectedContext();
    if (!inspected) return;

    try {
      await navigator.clipboard.writeText(inspected.fullAssembledText);
      this.copyStatus.set('✅ Đã sao chép prompt!');
      setTimeout(() => this.copyStatus.set(null), 3000);
    } catch {
      this.copyStatus.set('❌ Không thể sao chép');
      setTimeout(() => this.copyStatus.set(null), 3000);
    }
  }

  openDialog(d: ActiveDialog) {
    this.activeDialog.set(d);
    if (d === 'codex') {
      this.searchCodexText.set('');
      this.selectedCodexEntry.set(null);
    } else if (d === 'missions') {
      const missions = this.activeMissions();
      this.selectedMission.set(missions.length > 0 ? missions[0] : null);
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
