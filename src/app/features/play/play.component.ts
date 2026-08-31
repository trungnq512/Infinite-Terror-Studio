import { Component, inject, signal, computed, OnInit, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { StoryMemoryService } from '../../core/services/story-memory.service';
import { HostPreferencesService } from '../../core/services/host-preferences.service';
import { HostApiService } from '../../core/services/host-api.service';
import { ContextEngineService } from '../../core/ai/context-engine.service';
import { EntityRecognitionLinkingService } from '../../core/services/entity-recognition-linking.service';
import { ValidationEngineService } from '../../core/ai/validation-engine.service';
import { WorldEventBusService } from '../../core/services/world-event-bus.service';
import { EntityRegistryService } from '../../core/services/entity-registry.service';
import { AssembledContext } from '../../core/models/story-context.models';
import { CampaignSnapshot, NarrativeEntry } from '../../../types';
import { NPCModel, NPCUtil } from '../../core/models/NPC';
import { CodexGraphComponent } from './components/codex-graph/codex-graph.component';
import { EntityDebuggerComponent } from './components/entity-debugger/entity-debugger.component';
import { CharacterProfile } from './components/character-profile/character-profile';
import { StoryParserUtil } from '../../core/utils/story-parser.util';
import { isAssetOrCurrencyItem } from '../../core/utils/side-plot-consolidator.util';
import { MissionUtil } from '../../core/models/mission';
import { VoiceNarrationService } from '../../core/services/voice-narration.service';

type ActiveDialog = 'none' | 'skills' | 'status' | 'inventory' | 'codex' | 'missions' | 'npcs' | 'save_exit' | 'context_inspector' | 'dice_roller' | 'entity_debugger';

@Component({
  selector: 'app-play',
  standalone: true,
  imports: [CommonModule, FormsModule, CodexGraphComponent, EntityDebuggerComponent, CharacterProfile],
  templateUrl: './play.component.html',
  host: {
    '(window:keydown)': 'onGlobalKeyDown($event)',
  },
})
export class PlayComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private storyMemory = inject(StoryMemoryService);
  readonly prefs = inject(HostPreferencesService);
  private api = inject(HostApiService);
  readonly contextEngine = inject(ContextEngineService);
  private entityLinking = inject(EntityRecognitionLinkingService);
  private validationEngine = inject(ValidationEngineService);
  private worldEventBus = inject(WorldEventBusService);
  private entityRegistry = inject(EntityRegistryService);
  private sanitizer = inject(DomSanitizer);
  readonly voiceService = inject(VoiceNarrationService);

  readonly campaign = signal<CampaignSnapshot | null>(null);

  toggleVoiceNarration(text: string, id: string): void {
    this.voiceService.speak(text, id);
  }

  /**
   * Visual 'Fear Meter' computed signal that fluctuates based on narrative intensity,
   * fatigue, health/statuses, Hell mode, and threat keywords.
   */
  readonly fearMeter = computed(() => {
    const camp = this.campaign();
    if (!camp) {
      return {
        value: 15,
        label: 'Bình Yên',
        icon: '🟢',
        desc: 'Môi trường ổn định',
        colorClass: 'text-emerald-400 font-medium',
        barClass: 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.3)]'
      };
    }

    let score = 20;

    // Hell Mode boost
    if (camp.isHellMode) {
      score += 15;
    }

    // Fatigue impact: lower fatigue = higher fear/threat
    const fatigueCurrent = camp.sidebar?.character?.fatigue?.current ?? 100;
    const fatigueMax = camp.sidebar?.character?.fatigue?.max ?? 100;
    const fatiguePercent = fatigueMax > 0 ? (fatigueCurrent / fatigueMax) * 100 : 100;
    if (fatiguePercent < 30) {
      score += 25;
    } else if (fatiguePercent < 60) {
      score += 15;
    }

    // Highest severity status impact
    const highestSev = camp.sidebar?.statusSummary?.highestSeverity;
    if (highestSev === 'critical') score += 35;
    else if (highestSev === 'severe') score += 25;
    else if (highestSev === 'moderate') score += 15;
    else if (highestSev === 'minor') score += 5;

    // Active issues count impact
    const issues = camp.sidebar?.statusSummary?.activeIssueCount || 0;
    score += Math.min(15, issues * 5);

    // Latest narrative sentiment & keyword analysis
    const latestNarrative = camp.narratives && camp.narratives.length > 0 
      ? camp.narratives[camp.narratives.length - 1].narrative 
      : '';

    if (latestNarrative) {
      const textLower = latestNarrative.toLowerCase();
      const horrorKeywords = [
        'quái vật', 'zombie', 'biến dị', 'thảm họa', 'chết', 'máu', 'sợ hãi', 
        'đuổi theo', 'tấn công', 'vũ khí', 'bị thương', 'cảnh báo', 'gầm', 
        'bóng tối', 'nguy hiểm', 'sát khí', 'thất bại', 'chết chóc', 'trùm', 
        'tử thần', 'tiêu diệt', 'khủng bố', 'vụ nổ', 'ác mộng', 'nhập cảnh', 'rên rỉ'
      ];
      let matchCount = 0;
      horrorKeywords.forEach(kw => {
        if (textLower.includes(kw)) matchCount++;
      });
      score += Math.min(30, matchCount * 5);
    }

    // Dead status override
    if (camp.status === 'dead') {
      score = 100;
    }

    // Clamp score between 5 and 100
    const finalValue = Math.min(100, Math.max(5, Math.round(score)));

    if (finalValue >= 85) {
      return {
        value: finalValue,
        label: 'Tuyệt Vọng / Sinh Tử',
        icon: '💀',
        desc: 'Mức độ đe dọa tối cao, ranh giới sinh tử',
        colorClass: 'text-purple-400 font-bold',
        barClass: 'bg-gradient-to-r from-red-600 via-purple-600 to-pink-600 animate-pulse shadow-[0_0_12px_rgba(168,85,247,0.6)]'
      };
    } else if (finalValue >= 65) {
      return {
        value: finalValue,
        label: 'Báo Động / Khủng Bố',
        icon: '🔴',
        desc: 'Môi trường cực kỳ nguy hiểm & đe dọa',
        colorClass: 'text-red-400 font-bold',
        barClass: 'bg-red-600 animate-pulse shadow-[0_0_10px_rgba(239,68,68,0.5)]'
      };
    } else if (finalValue >= 45) {
      return {
        value: finalValue,
        label: 'Căng Thẳng / Nguy Hiểm',
        icon: '🟠',
        desc: 'Áp lực tăng cao, nguy cơ phát sinh sự cố',
        colorClass: 'text-orange-400 font-semibold',
        barClass: 'bg-orange-500 shadow-[0_0_8px_rgba(249,115,22,0.4)]'
      };
    } else if (finalValue >= 25) {
      return {
        value: finalValue,
        label: 'Cảnh Giác / Nghi Ngờ',
        icon: '🟡',
        desc: 'Tâm trí đề phòng, không khí âm u',
        colorClass: 'text-amber-300 font-medium',
        barClass: 'bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.3)]'
      };
    } else {
      return {
        value: finalValue,
        label: 'An Toàn / Bình Yên',
        icon: '🟢',
        desc: 'Chưa phát hiện mối đe dọa trực tiếp',
        colorClass: 'text-emerald-400 font-medium',
        barClass: 'bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.3)]'
      };
    }
  });

  /**
   * Markdown parser method supporting bold emphasis, italicized inner thoughts,
   * inline code badges, strikethrough, and headers.
   */
  formatMarkdown(text: string): SafeHtml {
    if (!text) return '';

    const normalizedText = typeof text === 'string' ? text.normalize('NFC') : text;

    let html = normalizedText
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    // Bold & Italic combined: ***text*** or ___text___
    html = html.replace(/(\*\*\*|___)(.*?)\1/g, '<strong class="font-bold italic text-amber-300">$2</strong>');

    // Bold: **text** or __text__
    html = html.replace(/(\*\*|__)(.*?)\1/g, '<strong class="font-bold text-[var(--foreground)]">$2</strong>');

    // Italic (inner thoughts / subtle emphasis): *text* or _text_
    html = html.replace(/(\*|_)(.*?)\1/g, '<em class="italic text-amber-200/90 font-serif">$2</em>');

    // Code: `text`
    html = html.replace(/`(.*?)`/g, '<code class="font-mono text-xs px-1.5 py-0.5 bg-black/40 border border-emerald-500/30 text-emerald-300 rounded font-normal">$1</code>');

    // Strikethrough: ~~text~~
    html = html.replace(/~~(.*?)~~/g, '<del class="line-through opacity-60">$1</del>');

    // Convert newlines to breaks for safe html string rendering
    html = html.replace(/\n/g, '<br>');

    return this.sanitizer.bypassSecurityTrustHtml(html);
  }

  constructor() {
    // Narrative Hook: Triggers a re-parsing of active items and skills whenever the story phase or narratives change
    effect(() => {
      const camp = this.campaign();
      if (camp) {
        // Sync codex with registry
        if (camp.codexEntries) {
          for (const entry of camp.codexEntries) {
            this.entityRegistry.registerDiscoveredEntity(entry);
          }
        }

        const narrativesCount = camp.narratives?.length || 0;
        const currentSeq = camp.eventSeq || 0;
        
        // Retrieve computed signals to activate reactive dependency and trigger dynamic re-parsing
        const parsedItemsCount = this.inventoryItems().length;
        const parsedSkillsCount = this.actualSkills().length;
        
        console.log(`[Narrative Hook] Phase/Event Seq: ${currentSeq}, Narrative length: ${narrativesCount}. Re-parsed and synced ${parsedItemsCount} items and ${parsedSkillsCount} skills.`);
      }
    });
  }
  readonly entityGraph = computed(() => {
    const camp = this.campaign();
    return camp ? this.entityLinking.processCampaignGraph(camp) : null;
  });
  readonly statusMessage = signal<string | null>(null);
  readonly popupMessage = signal<string | null>(null);
  readonly rewindModalOpen = signal(false);
  readonly isDevMode = signal(false);
  readonly isSubmitting = signal(false);
  readonly activeDialog = signal<ActiveDialog>('none');
  readonly inspectedContext = signal<AssembledContext | null>(null);
  readonly copyStatus = signal<string | null>(null);

  readonly mainMissionDeadline = computed<string | null>(() => {
    const missions = this.activeMissions();
    const main = missions.find(m => m.isMainMission && m.status !== 'completed' && m.status !== 'failed');
    if (main && main.deadline) return main.deadline;
    const ctx = this.campaign()?.sidebar?.sceneContext as any;
    if (ctx && ctx.deadline) return ctx.deadline;
    return null;
  });

  // Story Narrative Editing State
  readonly editingNarrativeIndex = signal<number | null>(null);
  readonly editingNarrativeMode = signal<'json' | 'form'>('json');
  readonly editingJsonError = signal<string | null>(null);
  editingNarrativeText = '';
  editingPlayerAction = '';
  editingNarrativeJson = '';
  readonly narrativeJsonPlaceholder = '{ "eventSeq": 1, "playerAction": "...", "narrative": "..." }';

  startEditNarrative(index: number) {
    const camp = this.campaign();
    if (!camp || !camp.narratives || !camp.narratives[index]) return;
    const item = camp.narratives[index];
    this.editingNarrativeIndex.set(index);
    this.editingNarrativeMode.set('json');
    this.editingNarrativeText = item.narrative || '';
    this.editingPlayerAction = item.playerAction || '';
    const jsonStr = item ? JSON.stringify(item, null, 2) : '{}';
    this.editingNarrativeJson = jsonStr && jsonStr !== 'undefined' ? jsonStr : '{}';
    this.editingJsonError.set(null);
  }

  setEditingMode(mode: 'json' | 'form') {
    if (mode === 'form' && this.editingNarrativeMode() === 'json') {
      const rawStr = (this.editingNarrativeJson || '').trim();
      if (!rawStr || rawStr === 'undefined' || rawStr === 'null') {
        this.editingJsonError.set('JSON không được để trống.');
        return;
      }
      try {
        const parsed = JSON.parse(rawStr);
        if (parsed && typeof parsed === 'object') {
          if (typeof parsed.narrative === 'string') {
            this.editingNarrativeText = parsed.narrative;
          }
          if (typeof parsed.playerAction === 'string') {
            this.editingPlayerAction = parsed.playerAction;
          }
        }
        this.editingJsonError.set(null);
      } catch (e: any) {
        this.editingJsonError.set('JSON không hợp lệ: ' + (e?.message || 'Lỗi cú pháp'));
        return;
      }
    } else if (mode === 'json' && this.editingNarrativeMode() === 'form') {
      const index = this.editingNarrativeIndex();
      const camp = this.campaign();
      if (index !== null && camp?.narratives?.[index]) {
        const item = { ...camp.narratives[index] };
        item.narrative = this.editingNarrativeText;
        item.playerAction = this.editingPlayerAction;
        this.editingNarrativeJson = JSON.stringify(item, null, 2);
      }
      this.editingJsonError.set(null);
    }
    this.editingNarrativeMode.set(mode);
  }

  formatNarrativeJson() {
    const rawStr = (this.editingNarrativeJson || '').trim();
    if (!rawStr || rawStr === 'undefined' || rawStr === 'null') {
      this.editingJsonError.set('Lỗi định dạng: JSON rỗng.');
      return;
    }
    try {
      const parsed = JSON.parse(rawStr);
      this.editingNarrativeJson = JSON.stringify(parsed, null, 2);
      this.editingJsonError.set(null);
    } catch (e: any) {
      this.editingJsonError.set('Lỗi định dạng JSON: ' + (e?.message || 'Lỗi cú pháp'));
    }
  }

  onNarrativeJsonChange() {
    const rawStr = (this.editingNarrativeJson || '').trim();
    if (!rawStr || rawStr === 'undefined' || rawStr === 'null') {
      this.editingJsonError.set('JSON không được để trống.');
      return;
    }
    try {
      JSON.parse(rawStr);
      this.editingJsonError.set(null);
    } catch (e: any) {
      this.editingJsonError.set(e?.message || 'JSON không hợp lệ');
    }
  }

  cancelEditNarrative() {
    this.editingNarrativeIndex.set(null);
    this.editingNarrativeText = '';
    this.editingPlayerAction = '';
    this.editingNarrativeJson = '';
    this.editingJsonError.set(null);
  }

  saveEditNarrative() {
    const index = this.editingNarrativeIndex();
    const camp = this.campaign();
    if (index === null || !camp || !camp.narratives || !camp.narratives[index]) return;

    let updatedItem: NarrativeEntry;

    if (this.editingNarrativeMode() === 'json') {
      const rawStr = (this.editingNarrativeJson || '').trim();
      if (!rawStr || rawStr === 'undefined' || rawStr === 'null') {
        this.editingJsonError.set('Không thể lưu! JSON không được để trống.');
        return;
      }
      try {
        const parsed = JSON.parse(rawStr);
        if (!parsed || typeof parsed !== 'object') {
          throw new Error('JSON phải là một đối tượng (Object).');
        }
        if (typeof parsed.narrative !== 'string') {
          throw new Error('Trường "narrative" bắt buộc phải là chuỗi văn bản.');
        }
        updatedItem = parsed as NarrativeEntry;
        this.editingJsonError.set(null);
      } catch (e: any) {
        this.editingJsonError.set('Không thể lưu! ' + (e?.message || 'Lỗi JSON'));
        return;
      }
    } else {
      const newText = this.editingNarrativeText.trim();
      const newAction = this.editingPlayerAction.trim();

      if (!newText) {
        this.statusMessage.set('Nội dung tự sự không được để trống.');
        setTimeout(() => this.statusMessage.set(null), 3000);
        return;
      }

      updatedItem = {
        ...camp.narratives[index],
        narrative: newText,
        playerAction: newAction || camp.narratives[index].playerAction
      };
    }

    const updatedNarratives = [...camp.narratives];
    updatedNarratives[index] = updatedItem;

    const updatedCamp: CampaignSnapshot = {
      ...camp,
      narratives: updatedNarratives
    };

    this.campaign.set(updatedCamp);
    this.storyMemory.saveCampaign(updatedCamp);
    this.editingNarrativeIndex.set(null);
    this.editingNarrativeText = '';
    this.editingPlayerAction = '';
    this.editingNarrativeJson = '';
    this.editingJsonError.set(null);
    this.statusMessage.set(`Đã lưu thay đổi cho đoạn tự sự lượt #${updatedItem.eventSeq}!`);
    setTimeout(() => this.statusMessage.set(null), 3000);
  }

  // Codex & Entity Graph State
  readonly codexViewMode = signal<'list' | 'graph'>('list');
  readonly codexCategoryFilter = signal<'all' | 'lore' | 'npc' | 'item' | 'quest' | 'skill' | 'status'>('all');
  readonly sidebarCodexViewMode = signal<'list' | 'graph'>('list');
  readonly sidebarCodexCollapsed = signal<boolean>(false);
  readonly sidebarCategoryFilter = signal<'all' | 'lore' | 'npc' | 'item' | 'quest'>('all');
  readonly sidebarSearchText = signal<string>('');

  // Dice Roller State
  readonly selectedDie = signal<'d4' | 'd6' | 'd8' | 'd10' | 'd12' | 'd20'>('d20');
  readonly diceCount = signal<number>(1);
  readonly diceModifier = signal<number>(0);
  readonly lastRollResult = signal<{ notation: string; rolls: number[]; modifier: number; total: number } | null>(null);

  incrementDiceCount() {
    this.diceCount.update(c => Math.min(10, c + 1));
  }
  decrementDiceCount() {
    this.diceCount.update(c => Math.max(1, c - 1));
  }
  incrementModifier() {
    this.diceModifier.update(m => m + 1);
  }
  decrementModifier() {
    this.diceModifier.update(m => m - 1);
  }

  performDiceRoll() {
    const die = this.selectedDie();
    const count = this.diceCount();
    const mod = this.diceModifier();
    const sides = parseInt(die.substring(1), 10);
    const rolls: number[] = [];
    for (let i = 0; i < count; i++) {
      rolls.push(Math.floor(Math.random() * sides) + 1);
    }
    const sum = rolls.reduce((a, b) => a + b, 0);
    const total = sum + mod;
    const notation = `${count}${die}${mod >= 0 ? '+' + mod : mod}`;
    const result = { notation, rolls, modifier: mod, total };

    this.lastRollResult.set(result);
    this.logRollToNarrative(result);
  }

  private logRollToNarrative(result: { notation: string; rolls: number[]; modifier: number; total: number }) {
    const camp = this.campaign();
    if (!camp) return;
    const nextEventSeq = (camp.eventSeq || 0) + 1;
    const newNarrative = {
      eventSeq: nextEventSeq,
      playerAction: `🎲 Tung xúc xắc: ${result.notation}`,
      narrative: `[HỆ THỐNG KIỂM TRA KỸ NĂNG - DICE ROLL]\nNgười chơi tiến hành tung xúc xắc **${result.notation}**.\n- Các mặt xúc xắc ra: [${result.rolls.join(', ')}]\n- Điểm cộng/trừ: ${result.modifier >= 0 ? '+' + result.modifier : result.modifier}\n- **Tổng điểm kết quả: ${result.total}**\n*(Sử dụng kết quả này để định đoạt mức độ thành công của hành động).*`,
      createdAt: new Date().toISOString(),
      openSceneRef: `scene-${nextEventSeq}`
    };
    const updatedCamp = {
      ...camp,
      eventSeq: nextEventSeq,
      narratives: [...(camp.narratives || []), newNarrative]
    };
    this.campaign.set(updatedCamp);
    this.storyMemory.saveCampaign(updatedCamp);
  }

  selectedSidebarItem = signal<any | null>(null);
  selectedModalItem = signal<any | null>(null);
  sidebarInventoryCategoryFilter = signal<'all' | 'quest' | 'survival' | 'weapon' | 'medical'>('all');
  modalInventoryCategoryFilter = signal<'all' | 'quest' | 'survival' | 'weapon' | 'medical'>('all');

  getItemCategory(item: any): 'quest' | 'weapon' | 'survival' | 'medical' | 'clue' | 'gear' {
    if (!item) return 'gear';
    const name = (item.name || '').toLowerCase();
    const tags = (item.tags || []).map((t: string) => (t || '').toLowerCase());
    
    if (item.isQuestItem || tags.includes('quest') || name.includes('chìa khóa') || name.includes('thẻ từ') || name.includes('mật mã') || name.includes('nhật ký')) {
      return 'quest';
    }
    if (name.includes('súng') || name.includes('đạn') || name.includes('dao') || name.includes('rìu') || name.includes('kiếm') || name.includes('búa') || name.includes('lựu đạn')) {
      return 'weapon';
    }
    if (name.includes('băng gạc') || name.includes('thuốc') || name.includes('spray') || name.includes('y tế') || name.includes('huyết thanh') || name.includes('nước sát trùng')) {
      return 'medical';
    }
    if (name.includes('đèn pin') || name.includes('bật lửa') || name.includes('dây thừng') || name.includes('la bàn') || name.includes('mặt nạ') || name.includes('bình khí')) {
      return 'survival';
    }
    if (name.includes('bản đồ') || name.includes('tài liệu') || name.includes('hồ sơ') || name.includes('ảnh') || name.includes('băng đĩa')) {
      return 'clue';
    }
    return 'gear';
  }

  getItemIcon(item: any): string {
    const cat = this.getItemCategory(item);
    switch (cat) {
      case 'quest': return '⭐';
      case 'weapon': return '⚔️';
      case 'medical': return '💊';
      case 'survival': return '🛠️';
      case 'clue': return '📜';
      default: return '📦';
    }
  }

  getItemCategoryLabel(item: any): string {
    const cat = this.getItemCategory(item);
    switch (cat) {
      case 'quest': return 'Vật phẩm nhiệm vụ';
      case 'weapon': return 'Vũ khí & Cận chiến';
      case 'medical': return 'Y tế & Tiêu hao';
      case 'survival': return 'Công cụ sinh tồn';
      case 'clue': return 'Manh mối & Hồ sơ';
      default: return 'Trang bị sinh tồn';
    }
  }

  private isNpcOwned(entry: any): boolean {
    if (!entry) return false;
    if (entry.isNpcOwned !== undefined) return !!entry.isNpcOwned;
    if (entry.npcOwned !== undefined) return !!entry.npcOwned;
    if (entry.isNpc !== undefined) return !!entry.isNpc;
    if (entry.belongsToNpc !== undefined) return !!entry.belongsToNpc;
    if (entry.owner && entry.owner.toLowerCase() !== 'player') return true;
    if (entry.tags && (entry.tags.includes('npc_owned') || entry.tags.includes('npc'))) return true;
    return false;
  }

  readonly inventoryItems = computed(() => {
    const camp = this.campaign();
    if (!camp) return [];
    const explicitItems = camp.codexEntries ? camp.codexEntries.filter((e: any) => e.kind === 'item' && !this.isNpcOwned(e) && !isAssetOrCurrencyItem(e.name)) : [];
    
    // Automatically extract items from the story feed
    const narratives = camp.narratives || [];
    const extracted = StoryParserUtil.monitorAndExtractFromNarratives(narratives, explicitItems);
    
    const filteredExtracted = extracted.filter(item => 
      item.kind === 'item' &&
      !isAssetOrCurrencyItem(item.name) &&
      !explicitItems.some(exp => exp.name.toLowerCase() === item.name.toLowerCase())
    );
    
    const allRaw = [...explicitItems, ...filteredExtracted];

    return allRaw
      .filter(item => !isAssetOrCurrencyItem(item.name))
      .map(item => {
      const itemAny = item as any;
      const formatted = StoryParserUtil.formatItem(item.name, item.description || '');
      return {
        ...item,
        name: formatted.name || item.name,
        description: (item.description && item.description.length > 10) ? item.description : formatted.description,
        source: itemAny.source || formatted.source,
        usageInstructions: itemAny.usageInstructions || formatted.usageInstructions,
        isQuestItem: itemAny.isQuestItem ?? (itemAny.tags?.includes('quest') || item.name?.toLowerCase().includes('chìa khóa') || item.name?.toLowerCase().includes('thẻ từ')),
        condition: itemAny.condition || 'Hoàn hảo (100%)'
      };
    });
  });

  readonly sidebarInventoryList = computed(() => {
    const items = this.inventoryItems();
    const filter = this.sidebarInventoryCategoryFilter();
    if (filter === 'all') return items;
    return items.filter(item => {
      const cat = this.getItemCategory(item);
      if (filter === 'quest') return cat === 'quest' || item.isQuestItem;
      if (filter === 'survival') return cat === 'survival' || cat === 'gear';
      if (filter === 'weapon') return cat === 'weapon';
      if (filter === 'medical') return cat === 'medical';
      return true;
    });
  });

  readonly modalInventoryList = computed(() => {
    const items = this.inventoryItems();
    const filter = this.modalInventoryCategoryFilter();
    if (filter === 'all') return items;
    return items.filter(item => {
      const cat = this.getItemCategory(item);
      if (filter === 'quest') return cat === 'quest' || item.isQuestItem;
      if (filter === 'survival') return cat === 'survival' || cat === 'gear';
      if (filter === 'weapon') return cat === 'weapon';
      if (filter === 'medical') return cat === 'medical';
      return true;
    });
  });

  selectSidebarItem(item: any) {
    if (this.selectedSidebarItem()?.name === item?.name) {
      this.selectedSidebarItem.set(null);
    } else {
      this.selectedSidebarItem.set(item);
    }
  }

  selectModalItem(item: any) {
    this.selectedModalItem.set(item);
  }

  readonly inventoryPlaceholders = computed(() => {
    const items = this.inventoryItems();
    const count = Math.max(0, 6 - items.length);
    return Array.from({ length: count }).map((_, i) => i);
  });
  
  readonly actualSkills = computed(() => {
    const camp = this.campaign();
    if (!camp) return [];
    const explicitSkills = camp.codexEntries ? camp.codexEntries.filter((e: any) => e.kind === 'skill' && !this.isNpcOwned(e)) : [];
    
    // Automatically extract skills from the story feed
    const narratives = camp.narratives || [];
    const extracted = StoryParserUtil.monitorAndExtractFromNarratives(narratives, explicitSkills);
    
    const filteredExtracted = extracted.filter(skill => 
      skill.kind === 'skill' &&
      !this.isNpcOwned(skill) &&
      !explicitSkills.some(exp => exp.name.toLowerCase() === skill.name.toLowerCase())
    );
    
    return [...explicitSkills, ...filteredExtracted];
  });

  readonly skillPlaceholders = computed(() => {
    const skills = this.actualSkills();
    const count = Math.max(0, 6 - skills.length);
    return Array.from({ length: count }).map((_, i) => i);
  });

  readonly actualStatuses = computed(() => {
    const camp = this.campaign();
    if (!camp || !camp.codexEntries) return [];
    return camp.codexEntries.filter((e: any) => {
      // Only include active status effects (buffs/debuffs) affecting the player directly
      if (e.kind !== 'status' && e.kind !== 'buff_temporary' && !e.tags?.includes('active-status')) {
        return false;
      }
      if (this.isNpcOwned(e)) {
        return false;
      }
      // Exclude environmental lore or scene markers if misclassified
      const nameLower = (e.name || '').toLowerCase();
      const descLower = (e.description || '').toLowerCase();
      const isEnvironmental = 
        nameLower.includes('màn sáng') || 
        nameLower.includes('bảo hộ chủ thần') || 
        nameLower.includes('thời tiết') || 
        descLower.includes('khu vực xung quanh') ||
        descLower.includes('môi trường xung quanh');
      return !isEnvironmental;
    });
  });

  searchCodexText = signal('');
  selectedCodexEntry = signal<any | null>(null);
  selectedMissionId = signal<string | null>(null);
  readonly selectedMission = computed(() => {
    const id = this.selectedMissionId();
    const missions = this.campaign()?.missions || [];
    const active = missions.filter(m => m.status !== 'hidden');
    if (!id) {
      return active.length > 0 ? active[0] : null;
    }
    return missions.find(m => m.id === id);
  });

  /**
   * Unified list of all discovered entities across codex, missions, and story state
   */
  readonly allDiscoveredEntities = computed(() => {
    const camp = this.campaign();
    if (!camp) return [];
    
    const results: any[] = [];
    const seenIds = new Set<string>();

    // 1. Add Codex entries
    if (camp.codexEntries && Array.isArray(camp.codexEntries)) {
      for (const entry of camp.codexEntries) {
        const isQuestItem = Boolean(
          (entry as any).isQuestItem ||
          (entry.kind === 'item' && (
            (entry.tags && (entry.tags.includes('quest_item') || entry.tags.includes('quest-item') || entry.tags.includes('nhiệm vụ') || entry.tags.includes('quest'))) ||
            (entry.description && (entry.description.toLowerCase().includes('nhiệm vụ') || entry.description.toLowerCase().includes('quest') || entry.description.toLowerCase().includes('đạo cụ')))
          ))
        );

        const entity = {
          ...entry,
          id: entry.id || `codex-${entry.name.toLowerCase().replace(/\s+/g, '-')}`,
          aliases: (entry as any).aliases || [],
          significance: (entry as any).significance || '',
          confidence: (entry as any).confidence ?? 0.95,
          isQuestItem,
          sourceType: 'codex'
        };
        seenIds.add(entity.id);
        results.push(entity);
      }
    }

    // 2. Add Quests from Missions
    if (camp.missions && Array.isArray(camp.missions)) {
      for (const m of camp.missions) {
        const qId = `quest-${m.id}`;
        if (!seenIds.has(qId)) {
          seenIds.add(qId);
          results.push({
            id: qId,
            name: m.title,
            aliases: [],
            kind: 'quest',
            category: 'Nhiệm vụ',
            description: `${m.goal} (Trạng thái: ${m.status}, Độ khó: ${m.difficulty || 'Bình thường'})`,
            tags: [m.difficulty || 'normal', m.status, 'nhiệm-vụ'],
            isQuestItem: false,
            significance: `Mục tiêu sinh tồn: Thưởng ${m.reward || 'Điểm thưởng'}`,
            confidence: 1.0,
            sourceType: 'mission',
            metadata: { mission: m }
          });
        }
      }
    }

    return results;
  });

  /**
   * Category stats breakdown for quick overview
   */
  readonly discoveredStats = computed(() => {
    const all = this.allDiscoveredEntities();
    const lore = all.filter(e => e.kind === 'lore' || e.kind === 'location' || e.kind === 'god_system').length;
    const npc = all.filter(e => e.kind === 'npc').length;
    const items = all.filter(e => e.kind === 'item').length;
    const quests = all.filter(e => e.kind === 'quest').length;
    const questItems = all.filter(e => e.isQuestItem).length;
    return {
      total: all.length,
      lore,
      npc,
      items,
      quests,
      questItems
    };
  });

  /**
   * Filtered entities for the main Codex modal dialog
   */
  readonly filteredDiscoveredEntities = computed(() => {
    const all = this.allDiscoveredEntities();
    const category = this.codexCategoryFilter();
    const search = this.searchCodexText().toLowerCase().trim();

    return all.filter(e => {
      // Category match
      let matchCat = true;
      if (category === 'lore') {
        matchCat = (e.kind === 'lore' || e.kind === 'location' || e.kind === 'god_system');
      } else if (category === 'npc') {
        matchCat = (e.kind === 'npc');
      } else if (category === 'item') {
        matchCat = (e.kind === 'item');
      } else if (category === 'quest') {
        matchCat = (e.kind === 'quest' || e.isQuestItem);
      } else if (category === 'skill') {
        matchCat = (e.kind === 'skill');
      } else if (category === 'status') {
        matchCat = (e.kind === 'status' || e.kind === 'buff_temporary');
      }

      if (!matchCat) return false;

      // Text search match
      if (!search) return true;
      const nameMatch = (e.name || '').toLowerCase().includes(search);
      const descMatch = (e.description || '').toLowerCase().includes(search);
      const tagMatch = (e.tags || []).some((t: string) => t.toLowerCase().includes(search));
      const kindMatch = (e.kind || '').toLowerCase().includes(search);
      return nameMatch || descMatch || tagMatch || kindMatch;
    });
  });

  /**
   * Filtered entities specifically for the sidebar quick codex view
   */
  readonly sidebarFilteredEntities = computed(() => {
    const all = this.allDiscoveredEntities();
    const category = this.sidebarCategoryFilter();
    const search = this.sidebarSearchText().toLowerCase().trim();

    return all.filter(e => {
      // Category match
      let matchCat = true;
      if (category === 'lore') {
        matchCat = (e.kind === 'lore' || e.kind === 'location' || e.kind === 'god_system');
      } else if (category === 'npc') {
        matchCat = (e.kind === 'npc');
      } else if (category === 'item') {
        matchCat = (e.kind === 'item');
      } else if (category === 'quest') {
        matchCat = (e.kind === 'quest' || e.isQuestItem);
      }

      if (!matchCat) return false;

      // Text search match
      if (!search) return true;
      const nameMatch = (e.name || '').toLowerCase().includes(search);
      const descMatch = (e.description || '').toLowerCase().includes(search);
      const tagMatch = (e.tags || []).some((t: string) => t.toLowerCase().includes(search));
      return nameMatch || descMatch || tagMatch;
    });
  });

  /**
   * Connected relationship links for currently selected entity in graph
   */
  readonly selectedEntityRelations = computed(() => {
    const selected = this.selectedCodexEntry();
    const graph = this.entityGraph();
    if (!selected || !graph || !graph.edges) return [];

    const selectedId = selected.id || selected.name;
    const selectedName = (selected.name || '').toLowerCase();

    return graph.edges
      .filter(edge => edge.source === selectedId || edge.target === selectedId)
      .map(edge => {
        const otherId = edge.source === selectedId ? edge.target : edge.source;
        const otherNode = graph.nodes.find(n => n.id === otherId);
        return {
          otherId,
          otherName: otherNode ? otherNode.name : otherId,
          otherKind: otherNode ? otherNode.kind : 'lore',
          relationship: edge.relationship,
          strength: edge.strength,
          type: edge.type
        };
      });
  });

  readonly filteredCodexEntries = computed(() => {
    return this.filteredDiscoveredEntities();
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

      let rawText = item.narrative;
      // Cleanup AI injected markdown links or internal IDs (e.g. [Alice](squad_1) -> Alice)
      rawText = rawText.replace(/\[([^\]]+)\]\((?:squad|world|npc|native)[_a-zA-Z0-9-]+\)/gi, '$1');
      // Cleanup stray [squad_1] or (squad_1)
      rawText = rawText.replace(/\s*[\[\(](?:squad|world|npc|native)[_a-zA-Z0-9-]+[\]\)]/gi, '');

      // Step 1: Detect [...] and separate into parts
      const bracketRegex = /(\[[^\]]+\])/g;
      const narrativeParts = rawText.split(bracketRegex);

      const finalParsedParts: { type: 'text' | 'codex' | 'notification' | 'dialog' | 'lord-god-announcement', content: string, entry?: any }[] = [];

      const processCodexInner = (text: string, type: 'text' | 'dialog') => {
        if (!regex) {
          finalParsedParts.push({ type, content: text });
        } else {
          const codexParts = text.split(regex);
          codexParts.forEach(codexPart => {
            if (!codexPart) return;
            const partLower = codexPart.toLowerCase();
            const found = sortedAliases.find(a => a.name.toLowerCase() === partLower);
            if (found) {
              finalParsedParts.push({ type: 'codex', content: codexPart, entry: found.entry });
            } else {
              finalParsedParts.push({ type, content: codexPart });
            }
          });
        }
      };

      const parseCodexInText = (text: string) => {
        if (!text) return;

        // Step 1: Detect brackets inside this text (though usually notifications are handled line-by-line, small ones might be here)
        const bracketParts = text.split(/(\[[^\]]+\])/g);
        
        bracketParts.forEach(bracketPart => {
          if (!bracketPart) return;
          
          if (bracketPart.startsWith('[') && bracketPart.endsWith(']')) {
            const cleanContent = bracketPart.slice(1, -1).trim();
            finalParsedParts.push({ type: 'notification', content: cleanContent });
          } else {
            // Step 2: Detect Dialog inside non-bracketed text
            // Detect quotes and lines starting with long dashes or hyphens
            const dialogRegex = /("[^"]*"|“[^”]*”|«[^»]*»)/g;
            const dialogParts = bracketPart.split(dialogRegex);
            
            dialogParts.forEach(dialogPart => {
              if (!dialogPart) return;
              
              const isQuoted = dialogPart.match(/^("[^"]*"|“[^”]*”|«[^»]*»)$/);
              const isDashDialog = dialogPart.trim().startsWith('- ') || dialogPart.trim().startsWith('— ');
              
              if (isQuoted || isDashDialog) {
                processCodexInner(dialogPart, 'dialog');
              } else {
                processCodexInner(dialogPart, 'text');
              }
            });
          }
        });
      };

      parseCodexInText(item.narrative);

      if (item.lordGodAnnouncement) {
        let cleanAnnouncement = '';
        const campaignMissions = this.campaign()?.missions || [];
        const activeAnnData = MissionUtil.filterActiveAnnouncements(item.lordGodAnnouncement, campaignMissions);

        if (activeAnnData) {
          if (typeof activeAnnData === 'string') {
            cleanAnnouncement = activeAnnData.trim();
          } else if (Array.isArray(activeAnnData)) {
            cleanAnnouncement = activeAnnData.map((m: any) => {
              const missionType = m.isMainMission !== false && m.isMain !== false ? 'Nhiệm vụ chính' : 'Nhiệm vụ phụ';
              let msg = `**[${missionType}: ${m.title || 'Không tên'}]**\n`;
              if (m.description) {
                msg += `* **Mô tả**: ${m.description}\n`;
              }
              msg += `* **Mục tiêu**: ${m.goal || 'Sinh tồn'}\n`;
              if (m.deadline) {
                msg += `* **Thời hạn**: ${m.deadline}\n`;
              }
              if (m.reward) {
                msg += `* **Thưởng**: ${m.reward}\n`;
              }
              if (m.failurePenalty || m.penalty) {
                msg += `* **Phạt thất bại**: ${m.failurePenalty || m.penalty}`;
              }
              return msg;
            }).join('\n\n');
          } else if (typeof activeAnnData === 'object' && activeAnnData !== null) {
            const m = activeAnnData as any;
            const missionType = m.isMainMission !== false && m.isMain !== false ? 'Nhiệm vụ chính' : 'Nhiệm vụ phụ';
            let msg = `**[${missionType}: ${m.title || 'Không tên'}]**\n`;
            if (m.description) {
              msg += `* **Mô tả**: ${m.description}\n`;
            }
            msg += `* **Mục tiêu**: ${m.goal || 'Sinh tồn'}\n`;
            if (m.deadline) {
              msg += `* **Thời hạn**: ${m.deadline}\n`;
            }
            if (m.reward) {
              msg += `* **Thưởng**: ${m.reward}\n`;
            }
            if (m.failurePenalty || m.penalty) {
              msg += `* **Phạt thất bại**: ${m.failurePenalty || m.penalty}`;
            }
            cleanAnnouncement = msg;
          }
        }
        if (cleanAnnouncement && cleanAnnouncement.startsWith('[CHỦ THẦN:') && cleanAnnouncement.endsWith(']')) {
          cleanAnnouncement = cleanAnnouncement.substring(10, cleanAnnouncement.length - 1).trim();
        }
        if (cleanAnnouncement && !finalParsedParts.some(p => p.type === 'lord-god-announcement' && p.content === cleanAnnouncement)) {
          finalParsedParts.push({ type: 'lord-god-announcement', content: cleanAnnouncement });
        }
      }

      return { 
        ...item, 
        parsedText: finalParsedParts,
        conciseSummary: null
      };
    });
  });

  readonly activeMissions = computed(() => {
    const missions = this.campaign()?.missions || [];
    return missions.filter(m => m.status !== 'hidden');
  });

  // NPC Signals & Computed State
  activeNpcTab = signal<'squad_teammate' | 'native_npc'>('squad_teammate');
  selectedNpcId = signal<string | null>(null);

  readonly npcs = computed<NPCModel[]>(() => {
    const camp = this.campaign();
    if (!camp || !Array.isArray(camp.npcs)) return [];
    return camp.npcs.map(n => NPCUtil.normalizeNPC(n, n.npcType));
  });

  readonly squadTeammates = computed<NPCModel[]>(() => {
    return this.npcs().filter(n => n.npcType === 'squad_teammate');
  });

  readonly nativeNpcs = computed<NPCModel[]>(() => {
    return this.npcs().filter(n => n.npcType === 'native_npc' && !NPCUtil.isGenericCrowd(n.npcName));
  });

  readonly activeNpcList = computed<NPCModel[]>(() => {
    return this.activeNpcTab() === 'squad_teammate' ? this.squadTeammates() : this.nativeNpcs();
  });

  readonly selectedNpc = computed<NPCModel | null>(() => {
    const id = this.selectedNpcId();
    const list = this.activeNpcTab() === 'squad_teammate' ? this.squadTeammates() : this.nativeNpcs();
    if (!id) return list.length > 0 ? list[0] : null;
    return list.find(n => n.npcId === id) || (list.length > 0 ? list[0] : null);
  });

  getTrustInfo(trust: number) {
    return NPCUtil.getTrustStatus(trust);
  }

  getAffectionInfo(affection: number) {
    return NPCUtil.getAffectionStatus(affection);
  }

  getMissionProgress(mission: any): number {
    if (!mission) return 0;
    if (mission.progressPercentage !== undefined && mission.progressPercentage !== null) {
      return mission.progressPercentage;
    }
    if (mission.status === 'completed') return 100;
    if (mission.status === 'failed') return 0;
    
    // Deterministic progress based on character stats and event sequence
    const seq = this.campaign()?.eventSeq || 1;
    const titleSum = (mission.title || '').split('').reduce((acc: number, c: string) => acc + c.charCodeAt(0), 0);
    const progress = Math.min(95, Math.max(10, ((titleSum + seq * 17) % 8) * 11 + 12));
    return progress;
  }

  actionText = '';

  openCodexEntry(entry: any) {
    this.openDialog('codex');
    this.searchCodexText.set('');
    this.selectedCodexEntry.set(entry);
  }

  selectSidebarEntity(entry: any) {
    this.selectedCodexEntry.set(entry);
  }

  setSidebarCategory(category: 'all' | 'lore' | 'npc' | 'item' | 'quest') {
    this.sidebarCategoryFilter.set(category);
  }

  setCodexCategory(category: 'all' | 'lore' | 'npc' | 'item' | 'quest' | 'skill' | 'status') {
    this.codexCategoryFilter.set(category);
  }

  clearSidebarSearch() {
    this.sidebarSearchText.set('');
  }

  clearCodexSearch() {
    this.searchCodexText.set('');
  }

  toggleSidebarCodexCollapse() {
    this.sidebarCodexCollapsed.update(v => !v);
  }

  ngOnInit() {
    this.api.fetchEnvKeys().then((keys) => {
      this.isDevMode.set(!!keys.devMode || this.prefs.devModeEnabled());
    });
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

    // Standardized Validation Engine check before sending turn
    const validation = this.validationEngine.validateUserAction(act, camp);
    if (validation.severity === 'REJECTED' || validation.severity === 'FATAL') {
      this.showPopup(`🚫 [XÁC NHẬN HÀNH ĐỘNG THẤT BẠI - Severity: ${validation.severity}]\n\n${validation.userFacingMessage || 'Hành động không hợp lệ hoặc bị hệ thống từ chối.'}`);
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
        if (res.entityExtractionReport && res.campaign.id) {
          this.entityLinking.saveExtractionReport(res.campaign.id, res.entityExtractionReport);
        }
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

  async triggerStateAudit() {
    const camp = this.campaign();
    if (!camp || this.isSubmitting()) return;

    this.isSubmitting.set(true);
    this.statusMessage.set('🔄 AI đang kiểm toán và đồng bộ lại trạng thái...');
    const profile = this.prefs.getActiveProfile();

    try {
      const res = await this.api.auditState(camp, profile);
      if (res && (res.codexEntries || res.missions || res.npcs)) {
        const updatedCamp: CampaignSnapshot = {
          ...camp,
          codexEntries: res.codexEntries || camp.codexEntries,
          missions: res.missions || camp.missions,
          npcs: res.npcs || camp.npcs,
        };
        this.storyMemory.saveCampaign(updatedCamp);
        this.campaign.set(updatedCamp);

        const addedItemsCount = (res.rawAuditResponse?.codexDelta?.add || []).length;
        const removedItemsCount = (res.rawAuditResponse?.sidebarDelta?.removedItems || []).length;
        const updatedMissionsCount = (res.rawAuditResponse?.missionDelta?.update || []).length;

        this.showPopup(
          `🔄 [AI STATE AUDIT HOÀN TẤT]\n\nHệ thống đã rà soát lại dữ liệu dựa trên diễn biến cốt truyện gần đây:\n` +
          `- Đồ đạc/Trạng thái thêm mới: ${addedItemsCount}\n` +
          `- Đồ đạc/Trạng thái đã loại bỏ: ${removedItemsCount}\n` +
          `- Nhiệm vụ đã đồng bộ: ${updatedMissionsCount}\n\n` +
          `Dữ liệu Túi đồ, Nhiệm vụ và NPC đã được cập nhật chuẩn hóa.`
        );
      } else {
        this.showPopup('🔄 [AI STATE AUDIT]\n\nHệ thống đã rà soát: Dữ liệu hiện tại hoàn toàn đồng bộ với cốt truyện, không cần điều chỉnh.');
      }
    } catch (err: any) {
      console.error('Lỗi khi kiểm toán trạng thái bằng AI:', err);
      let errorMsg = 'Lỗi không xác định.';
      if (err.error?.error) {
        errorMsg = err.error.error;
      } else if (err.message) {
        errorMsg = err.message;
      }
      this.showPopup(`❌ Lỗi AI Audit State:\n\n${errorMsg}`);
    } finally {
      this.statusMessage.set(null);
      this.isSubmitting.set(false);
    }
  }

  openRewindModal() {
    if (!this.isDevMode() || this.isSubmitting()) return;
    const camp = this.campaign();
    if (!camp) return;
    this.rewindModalOpen.set(true);
  }

  closeRewindModal() {
    this.rewindModalOpen.set(false);
  }

  rewindOneTurn() {
    const camp = this.campaign();
    if (!camp) return;
    if (camp.eventSeq <= 1) {
      this.showPopup('⚠️ Chiến dịch đang ở Lượt 1, không thể thu hồi lượt chơi hơn nữa.');
      this.closeRewindModal();
      return;
    }

    this.closeRewindModal();
    const prevSnapshot = this.storyMemory.rewindCampaignTurn(camp.id);
    if (prevSnapshot) {
      this.entityLinking.clearExtractionHistory(camp.id);
      this.campaign.set(prevSnapshot);
      this.statusMessage.set(null);
      this.showPopup(`⏪ [THU HỒI LƯỢT CHƠI THÀNH CÔNG]\n\nĐã thu hồi lượt chơi vừa rồi. Trạng thái chiến dịch đã được quay về Lượt #${prevSnapshot.eventSeq}.`);
    } else {
      this.showPopup('⚠️ Không tìm thấy bản lưu lượt chơi trước đó.');
    }
  }

  resetStateToGenesis() {
    const camp = this.campaign();
    if (!camp) return;

    this.closeRewindModal();
    const snapshot1 = this.storyMemory.resetCampaignToFirstTurn(camp.id);
    if (snapshot1) {
      this.entityLinking.clearExtractionHistory(camp.id);
      this.campaign.set(snapshot1);
      this.statusMessage.set(null);
      this.showPopup(`🔄 [RESET STATE THÀNH CÔNG]\n\nĐã reset toàn bộ trạng thái chiến dịch về Lượt 1 (Trạng thái khởi tạo ban đầu).`);
    } else {
      this.showPopup('⚠️ Không thể reset state về Lượt 1.');
    }
  }

  onGlobalKeyDown(event: KeyboardEvent) {
    // Hidden shortcut: Ctrl+Shift+E or Alt+E to toggle Entity Extraction Debugger
    if (((event.ctrlKey || event.metaKey) && event.shiftKey && (event.key === 'E' || event.key === 'e')) ||
        (event.altKey && (event.key === 'E' || event.key === 'e'))) {
      event.preventDefault();
      this.openDialog(this.activeDialog() === 'entity_debugger' ? 'none' : 'entity_debugger');
    }
  }

  openEntityDebugger() {
    this.openDialog('entity_debugger');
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
      this.selectedMissionId.set(missions.length > 0 ? missions[0].id : null);
    } else if (d === 'npcs') {
      const squad = this.squadTeammates();
      this.selectedNpcId.set(squad.length > 0 ? squad[0].npcId : null);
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
