import { Component, inject, signal, computed, OnInit, OnDestroy, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { StoryMemoryService } from '../../core/services/story-memory.service';
import { HostPreferencesService } from '../../core/services/host-preferences.service';
import { HostApiService } from '../../core/services/host-api.service';
import { ContextEngineService } from '../../core/ai/context-engine.service';
import { RagRetrievalService } from '../../core/ai/rag-retrieval.service';
import { LocalVectorMemoryIndexService } from '../../core/ai/local-vector-memory-index.service';
import { EntityRecognitionLinkingService } from '../../core/services/entity-recognition-linking.service';
import { ValidationEngineService } from '../../core/ai/validation-engine.service';
import { EntityRegistryService } from '../../core/services/entity-registry.service';
import { AssembledContext } from '../../core/models/story-context.models';
import { CampaignSnapshot, NarrativeEntry } from '../../../types';
import { NPCModel, NPCUtil } from '../../core/models/NPC';
import { isAssetOrCurrencyItem } from '../../core/utils/side-plot-consolidator.util';
import { VoiceNarrationService } from '../../core/services/voice-narration.service';
import { StaminaEngineService } from '../../core/fatigue-engine/fatigue-engine.service';
import { ConditionEvaluatorStrategy } from '../../core/fatigue-engine/strategies/condition-evaluator.strategy';
import { StaminaState } from '../../core/fatigue-engine/models/fatigue-engine.models';
import { NarrativeCacheUtil } from '../../core/utils/narrative-cache.util';
import { SkillStatusHierarchyUtil } from '../../core/utils/skill-status-hierarchy.util';
import { MissionUtil } from '../../core/models/mission';

import { CodexDictionaryService } from '../../core/services/codex-dictionary.service';

import { PlayTopBarComponent } from './components/play-top-bar/play-top-bar.component';
import { NarrativeReaderComponent } from './components/narrative-reader/narrative-reader.component';
import { ActionComposerComponent } from './components/action-composer/action-composer.component';
import { SidebarComponent } from './components/sidebar/sidebar.component';
import { PopupNotificationModalComponent } from './components/popup-notification-modal/popup-notification-modal.component';
import { RewindModalComponent } from './components/rewind-modal/rewind-modal.component';
import { DialogModalsComponent } from './components/dialog-modals/dialog-modals.component';
import { SelfCreatedSkillModalComponent } from './components/self-created-skill-modal/self-created-skill-modal.component';
import { SkeletonLoaderComponent } from '../../components/skeleton-loader/skeleton-loader';

type ActiveDialog = 'none' | 'skills' | 'status' | 'inventory' | 'codex' | 'missions' | 'npcs' | 'save_exit' | 'context_inspector' | 'stamina' | 'surge_details';

@Component({
  selector: 'app-play',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    PlayTopBarComponent,
    NarrativeReaderComponent,
    ActionComposerComponent,
    SidebarComponent,
    PopupNotificationModalComponent,
    RewindModalComponent,
    DialogModalsComponent,
    SelfCreatedSkillModalComponent,
    SkeletonLoaderComponent
  ],
  templateUrl: './play.component.html',
  styleUrl: './play.component.scss'
})
export class PlayComponent implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private storyMemory = inject(StoryMemoryService);
  readonly prefs = inject(HostPreferencesService);
  private api = inject(HostApiService);
  readonly contextEngine = inject(ContextEngineService);
  private ragRetrieval = inject(RagRetrievalService);
  private vectorMemoryIndex = inject(LocalVectorMemoryIndexService);
  private entityLinking = inject(EntityRecognitionLinkingService);
  private validationEngine = inject(ValidationEngineService);
  private entityRegistry = inject(EntityRegistryService);
  private sanitizer = inject(DomSanitizer);
  readonly voiceService = inject(VoiceNarrationService);
  private codexDictionary = inject(CodexDictionaryService);

  readonly campaign = signal<CampaignSnapshot | null>(null);
  readonly campaignNotFound = signal<boolean>(false);
  readonly requestedCampaignId = signal<string>('');
  readonly availableCampaigns = computed(() => this.storyMemory.campaigns());
  readonly Math = Math;

  readonly isRestructuring = signal<boolean>(false);
  readonly isRestructuringSkills = signal<boolean>(false);
  readonly isRestructuringStatuses = signal<boolean>(false);

  onSelectActionPrompt(prompt: string) {
    if (prompt) {
      this.actionText = prompt;
    }
  }

  openStaminaDetailsModal(): void {
    this.openDialog('stamina');
  }

  closeStaminaDetailsModal(): void {
    if (this.activeDialog() === 'stamina') {
      this.closeDialog();
    }
  }

  openSurgeDetailsModal(): void {
    this.openDialog('surge_details');
  }

  closeSurgeDetailsModal(): void {
    if (this.activeDialog() === 'surge_details') {
      this.closeDialog();
    }
  }

  readonly adrenalineGeneState = computed<any>(() => {
    const camp = this.campaign();
    const state = camp?.sidebar?.character?.adrenalineGeneState;
    if (state && typeof state === 'object') {
      return state;
    }
    return {
      isSurgeActive: false,
      geneUnlockTier: camp?.sidebar?.character?.geneLockTier || 0,
      geneUnlockProgressPercentage: 0,
      totalIncidentsCount: 0,
      incidentHistory: []
    };
  });

  readonly staminaState = computed<StaminaState>(() => {
    const camp = this.campaign();
    const storedState = camp?.sidebar?.character?.staminaState;
    const currentVal = camp?.sidebar?.character?.stamina?.current ?? (camp?.sidebar?.character as any)?.fatigue?.current ?? 100;
    const maxVal = camp?.sidebar?.character?.stamina?.max ?? (camp?.sidebar?.character as any)?.fatigue?.max ?? 100;

    const activeNegativeStatuses = (camp?.codexEntries || [])
      .filter((e: any) => e.kind === 'status' && e.severity === 'negative');
    const badStatusStrings = (camp?.sidebar?.character?.badStatuses || [])
      .filter((bs: any) => ConditionEvaluatorStrategy.isHarmfulCondition(bs));

    const hasAnyBadStatus = activeNegativeStatuses.length > 0 || badStatusStrings.length > 0;

    if (currentVal >= maxVal && !hasAnyBadStatus) {
      return {
        ...(storedState || {}),
        totalLoad: 0,
        currentStamina: maxVal,
        maxCapacity: maxVal,
        components: { physical: 0, mental: 0, neuromuscular: 0, stress: 0 },
        recovery: {
          ratePer10m: 0,
          mode: storedState?.activity?.classification || 'PASSIVE',
          estimatedRecoveryTimeMinutes: 0,
        },
        activity: storedState?.activity || {
          classification: 'PASSIVE',
          intensityLabel: 'Thanh thản / Ổn định',
        },
        activeConditions: [],
        activeInfluencesSummary: [],
        physiologicalProfile: storedState?.physiologicalProfile,
        lastUpdatedTimestamp: storedState?.lastUpdatedTimestamp || new Date().toISOString(),
      } as StaminaState;
    }

    if (storedState && storedState.components) {
      const actualDeficit = Math.max(0, maxVal - currentVal);
      const weightedLoad = (storedState.components.physical || 0) * 0.35 +
                           (storedState.components.neuromuscular || 0) * 0.25 +
                           (storedState.components.mental || 0) * 0.20 +
                           (storedState.components.stress || 0) * 0.20;

      let syncedComponents = storedState.components;
      if (weightedLoad > 0 && Math.abs(weightedLoad - actualDeficit) > 2) {
        const scale = actualDeficit / weightedLoad;
        syncedComponents = {
          physical: Math.round((storedState.components.physical || 0) * scale * 10) / 10,
          neuromuscular: Math.round((storedState.components.neuromuscular || 0) * scale * 10) / 10,
          mental: Math.round((storedState.components.mental || 0) * scale * 10) / 10,
          stress: Math.round((storedState.components.stress || 0) * scale * 10) / 10,
        };
      } else if (actualDeficit === 0) {
        syncedComponents = { physical: 0, mental: 0, neuromuscular: 0, stress: 0 };
      }

      const filteredInfluences = (storedState.activeInfluencesSummary || []).filter((inf: any) => {
        return ConditionEvaluatorStrategy.isHarmfulCondition(inf);
      });

      return {
        ...storedState,
        totalLoad: Math.round(actualDeficit * 10) / 10,
        currentStamina: currentVal,
        maxCapacity: maxVal || storedState.maxCapacity || 100,
        components: syncedComponents,
        activeInfluencesSummary: hasAnyBadStatus ? filteredInfluences : [],
      } as StaminaState;
    }

    return StaminaEngineService.updateStamina({
      elapsedTimeMinutes: 0,
      activity: 'PASSIVE',
      previousStaminaValue: { current: currentVal, max: maxVal },
      character: {
        attributes: camp?.sidebar?.attributes,
        badStatuses: badStatusStrings,
      },
    });
  });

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

    // Stamina impact: higher accumulated mệt mỏi = higher fear/threat
    const staminaCurrent = camp.sidebar?.character?.stamina?.current ?? (camp.sidebar?.character as any)?.fatigue?.current ?? 100;
    const staminaMax = camp.sidebar?.character?.stamina?.max ?? (camp.sidebar?.character as any)?.fatigue?.max ?? 100;
    const staminaPercent = staminaMax > 0 ? (staminaCurrent / staminaMax) * 100 : 0;
    if (staminaPercent < 30) {
      score += 25;
    } else if (staminaPercent < 60) {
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

    // Dynamic stress load from fatigue and mental engine
    const stressVal = this.staminaState().components?.stress || 0;
    score += Math.min(30, stressVal * 0.5);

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
  formatMarkdownBound = this.formatMarkdown.bind(this);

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

    // Structured Catalog / Inquiry field formatting (Full Canon v6 Schema):
    html = html.replace(/(?:<br>|^)(?:•|\-|\*)\s*(Tên|Nguồn \/ Continuity|Nguồn|Phân loại|Rank Floor|Rank|Giá|Phụ tuyến yêu cầu|Đánh giá đa dụng|Progression \/ Tiền đề|Progression|Tố chất tác động|Chức năng công khai|Nguồn năng lượng &amp; Điều kiện vận hành|Energy Requirement|Tương tác \/ Giới hạn|Interaction|System-derived \/ Derivation Ledger|Mô tả|ID nhiệm vụ|Thế giới phim|Thân phận gán ghép|Số lượng thành viên tiểu đội|Mục tiêu|Thời hạn|Phần thưởng|Phạt thất bại|ID|Thưởng|Phạt):\s*(.*?)(?=(?:<br>|$))/gi,
      '<div class="catalog-inquiry-row text-left pl-2 py-0.5 my-0.5 flex items-start gap-1.5 font-mono text-xs"><span class="text-emerald-400 font-bold select-none">▪</span><span class="text-emerald-300 font-semibold min-w-[120px]">$1:</span><span class="text-zinc-200 flex-1">$2</span></div>'
    );

    return this.sanitizer.bypassSecurityTrustHtml(html);
  }

  constructor() {
    // Index discovered entities into CodexDictionaryService lazily
    effect(() => {
      const entities = this.allDiscoveredEntities();
      this.codexDictionary.loadAndIndexEntries(entities);
    });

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

        // Retrieve computed signals to activate reactive dependency and trigger dynamic re-parsing
        void this.inventoryItems().length;
        void this.actualSkills().length;
      }
    });
  }
  readonly entityGraph = computed(() => {
    const dialog = this.activeDialog();
    const viewMode = this.codexViewMode();
    const camp = this.campaign();
    if (!camp || dialog !== 'codex' || viewMode !== 'graph') return null;
    return this.entityLinking.processCampaignGraph(camp);
  });
  readonly statusMessage = signal<string | null>(null);
  readonly popupMessage = signal<string | null>(null);
  readonly rewindModalOpen = signal(false);
  readonly isDevMode = signal(false);
  readonly isSubmitting = signal(false);
  readonly activeDialog = signal<ActiveDialog>('none');
  readonly inspectedContext = signal<AssembledContext | null>(null);
  readonly copyStatus = signal<string | null>(null);

  readonly confirmedSelfCreatedSkillKeys = signal<Set<string>>(new Set());
  readonly pendingSelfCreatedSkills = signal<any[]>([]);
  readonly skillDiscoveryCountdown = signal<number>(5);
  readonly skillDiscoveryModalOpen = computed(() => this.pendingSelfCreatedSkills().length > 0);
  private skillDiscoveryTimer: ReturnType<typeof setInterval> | null = null;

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
  readonly editingNarrativeEventSeq = signal<number | null>(null);
  readonly editingNarrativeMode = signal<'json' | 'form'>('json');
  readonly editingJsonError = signal<string | null>(null);
  editingNarrativeText = '';
  editingPlayerAction = '';
  editingNarrativeJson = '';
  readonly narrativeJsonPlaceholder = '{ "eventSeq": 1, "playerAction": "...", "narrative": "..." }';

  startEditNarrative(eventSeqOrIndex: number) {
    const camp = this.campaign();
    if (!camp || !camp.narratives || camp.narratives.length === 0) return;

    // Find the narrative by eventSeq first, fallback to index
    let globalIndex = camp.narratives.findIndex(n => n.eventSeq === eventSeqOrIndex);
    if (globalIndex === -1 && eventSeqOrIndex >= 0 && eventSeqOrIndex < camp.narratives.length) {
      globalIndex = eventSeqOrIndex;
    }
    if (globalIndex === -1) return;

    const item = camp.narratives[globalIndex];
    if (!item) return;

    this.editingNarrativeIndex.set(globalIndex);
    this.editingNarrativeEventSeq.set(item.eventSeq);
    this.editingNarrativeMode.set('json');
    this.editingNarrativeText = item.narrative || '';
    this.editingPlayerAction = item.playerAction || '';
    const jsonStr = JSON.stringify(item, null, 2);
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
      const camp = this.campaign();
      const eventSeq = this.editingNarrativeEventSeq();
      let index = camp?.narratives?.findIndex(n => n.eventSeq === eventSeq) ?? -1;
      if (index === -1) {
        index = this.editingNarrativeIndex() ?? -1;
      }
      if (index !== -1 && camp?.narratives?.[index]) {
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
    this.editingNarrativeEventSeq.set(null);
    this.editingNarrativeText = '';
    this.editingPlayerAction = '';
    this.editingNarrativeJson = '';
    this.editingJsonError.set(null);
  }

  saveEditNarrative() {
    const camp = this.campaign();
    if (!camp || !camp.narratives || camp.narratives.length === 0) return;

    const eventSeq = this.editingNarrativeEventSeq();
    let index = camp.narratives.findIndex(n => n.eventSeq === eventSeq);
    if (index === -1) {
      index = this.editingNarrativeIndex() ?? -1;
    }
    if (index === -1 || !camp.narratives[index]) return;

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
    NarrativeCacheUtil.invalidateTurn(updatedItem.eventSeq);
    this.editingNarrativeIndex.set(null);
    this.editingNarrativeEventSeq.set(null);
    this.editingNarrativeText = '';
    this.editingPlayerAction = '';
    this.editingNarrativeJson = '';
    this.editingJsonError.set(null);
    this.statusMessage.set(`Đã lưu thay đổi cho đoạn tự sự lượt #${updatedItem.eventSeq}!`);
    setTimeout(() => this.statusMessage.set(null), 3000);
  }

  // Codex & Entity Graph State
  readonly codexViewMode = signal<'list' | 'graph'>('list');
  readonly codexCategoryFilter = signal<'all' | 'lore' | 'npc' | 'item' | 'quest' | 'skill' | 'status' | 'foundation' | 'upgrade' | string>('all');
  readonly sidebarCodexViewMode = signal<'list' | 'graph'>('list');
  readonly sidebarCodexCollapsed = signal<boolean>(false);
  readonly sidebarCategoryFilter = signal<'all' | 'lore' | 'npc' | 'item' | 'quest'>('all');
  readonly sidebarSearchText = signal<string>('');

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

    return explicitItems
      .filter(item => !isAssetOrCurrencyItem(item.name))
      .map(item => {
        const itemAny = item as any;
        return {
          ...item,
          name: item.name,
          description: item.description || `Vật phẩm sinh tồn: ${item.name}`,
          source: itemAny.source || 'Trang bị mang theo hoặc thu thập trong thế giới',
          usageInstructions: itemAny.usageInstructions || 'Trang bị trực tiếp hoặc sử dụng khi tương tác tình huống',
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
  
  private getSkillIdentityKeys(skill: any): string[] {
    if (!skill) return [];
    const keys: string[] = [];
    const idKey = String(skill.id || '').toLowerCase().trim();
    const nameKey = String(skill.name || '').toLowerCase().trim();
    const titleKey = String(skill.title || '').toLowerCase().trim();
    if (idKey) keys.push(idKey);
    if (nameKey && !keys.includes(nameKey)) keys.push(nameKey);
    if (titleKey && !keys.includes(titleKey)) keys.push(titleKey);
    return keys;
  }

  private isSelfCreatedSkillEntry(skill: any): boolean {
    if (!skill || skill.kind !== 'skill' || this.isNpcOwned(skill)) return false;
    const tags = Array.isArray(skill.tags) ? skill.tags.map((t: any) => String(t || '').toLowerCase()) : [];
    return Boolean(
      skill.originType === 'self_created' ||
      skill.isSelfCreated === true ||
      tags.some((t: string) => ['self_created', 'self-created', 'tự-sáng-tạo', 'tự sáng tạo'].includes(t))
    );
  }

  readonly actualSkills = computed(() => {
    const camp = this.campaign();
    if (!camp) return [];
    const pendingKeys = new Set<string>();
    for (const ps of this.pendingSelfCreatedSkills()) {
      for (const k of this.getSkillIdentityKeys(ps)) {
        pendingKeys.add(k);
      }
    }

    const explicitSkills = camp.codexEntries
      ? camp.codexEntries.filter((e: any) => {
          if (e.kind !== 'skill' || this.isNpcOwned(e)) return false;
          if (pendingKeys.size > 0 && this.getSkillIdentityKeys(e).some(k => pendingKeys.has(k))) {
            return false;
          }
          return true;
        })
      : [];

    return SkillStatusHierarchyUtil.processSkills(explicitSkills);
  });

  readonly actualFoundations = computed(() => {
    const camp = this.campaign();
    if (!camp) return [];
    const entries = camp.codexEntries ? camp.codexEntries.filter((e: any) => e.kind === 'foundation' && !this.isNpcOwned(e)) : [];
    return entries.filter((e: any) => {
      const text = `${e.name || ''} ${e.title || ''} ${e.description || ''}`.toLowerCase();
      const isGeneLock = text.includes('cơ nhân tỏa') || text.includes('gene lock') || text.includes('tầng tế bào');
      return !isGeneLock;
    });
  });

  readonly skillPlaceholders = computed(() => {
    const skills = this.actualSkills();
    const count = Math.max(0, 6 - skills.length);
    return Array.from({ length: count }).map((_, i) => i);
  });

  readonly actualStatuses = computed(() => {
    const camp = this.campaign();
    if (!camp || !camp.codexEntries) return [];
    const rawStatuses = camp.codexEntries.filter((e: any) => {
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

    return SkillStatusHierarchyUtil.processStatuses(rawStatuses);
  });

  readonly statusPlaceholders = computed(() => {
    const statuses = this.actualStatuses();
    const count = Math.max(0, 6 - statuses.length);
    return Array.from({ length: count }).map((_, i) => i);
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
   * Category stats breakdown for quick overview from CodexDictionaryService
   */
  readonly discoveredStats = computed(() => {
    this.allDiscoveredEntities(); // reactive trigger
    return this.codexDictionary.getDiscoveredStats();
  });

  /**
   * Filtered entities for the main Codex modal dialog using inverted search index
   */
  readonly filteredDiscoveredEntities = computed(() => {
    this.allDiscoveredEntities(); // reactive trigger
    const category = this.codexCategoryFilter();
    const search = this.searchCodexText();
    return this.codexDictionary.searchEntries(search, category);
  });

  /**
   * Filtered entities specifically for the sidebar quick codex view
   */
  readonly sidebarFilteredEntities = computed(() => {
    this.allDiscoveredEntities(); // reactive trigger
    const category = this.sidebarCategoryFilter();
    const search = this.sidebarSearchText();
    return this.codexDictionary.searchEntries(search, category);
  });

  /**
   * Connected relationship links for currently selected entity in graph
   */
  readonly selectedEntityRelations = computed(() => {
    const selected = this.selectedCodexEntry();
    const graph = this.entityGraph();
    if (!selected || !graph || !graph.edges) return [];

    const selectedId = selected.id || selected.name;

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

    const charName = camp.sidebar?.character?.name;
    const npcs = camp.npcs;

    return NarrativeCacheUtil.parseNarrativesList(
      camp.narratives,
      sortedAliases,
      regex,
      charName,
      npcs
    );
  });

  // Narrative Paging & Performance Optimization Signals
  readonly currentPage = signal<number>(1);
  readonly pageSize = computed(() => this.prefs.narrativePageSize());
  readonly totalTurns = computed(() => this.parsedNarratives().length);
  readonly totalPages = computed(() => {
    const total = this.totalTurns();
    return Math.max(1, Math.ceil(total / this.pageSize()));
  });

  readonly pagedNarratives = computed(() => {
    const all = this.parsedNarratives();
    const size = this.pageSize();
    const page = Math.min(this.currentPage(), this.totalPages());
    const start = (page - 1) * size;
    return all.slice(start, start + size);
  });

  readonly pageStartTurn = computed(() => {
    const total = this.totalTurns();
    if (total === 0) return 0;
    const size = this.pageSize();
    const page = Math.min(this.currentPage(), this.totalPages());
    return (page - 1) * size + 1;
  });

  readonly pageEndTurn = computed(() => {
    const total = this.totalTurns();
    if (total === 0) return 0;
    const size = this.pageSize();
    const page = Math.min(this.currentPage(), this.totalPages());
    return Math.min(total, page * size);
  });

  onNarrativePageChange(page: number) {
    this.currentPage.set(Math.max(1, Math.min(this.totalPages(), page)));
  }

  readonly activeMissions = computed(() => {
    const camp = this.campaign();
    const missions = camp?.missions || [];
    const worldName = camp?.movieWorldBudget?.worldName || camp?.selectedMovieWorld?.title;
    return MissionUtil.reconcileMissions(
      missions.filter(m => m.status !== 'hidden'),
      worldName
    );
  });

  // NPC Signals & Computed State
  activeNpcTab = signal<'squad_teammate' | 'native_npc'>('squad_teammate');
  selectedNpcId = signal<string | null>(null);

  readonly npcs = computed<NPCModel[]>(() => {
    const camp = this.campaign();
    if (!camp) return [];
    const rawNpcs = Array.isArray(camp.npcs) ? camp.npcs : [];
    const newbies = Array.isArray((camp as any).newbies) ? (camp as any).newbies : [];
    const playerName = String(camp.sidebar?.character?.name || '').trim();
    const playerNameLower = playerName.toLowerCase();
    const codexNpcs = Array.isArray(camp.codexEntries)
      ? camp.codexEntries.filter((e: any) => e && e.kind === 'npc')
      : [];
    const narrativesList = Array.isArray(camp.narratives) ? camp.narratives : [];
    const lastNarrativeText = narrativesList.length > 0
      ? String(narrativesList[narrativesList.length - 1]?.narrative || '')
      : '';

    const squadKeywordRegex = /(tân binh|cựu binh|đồng đội luân hồi|người dẫn đường|người dẫn nhập|thành viên tiểu đội|luân hồi giả)/i;
    const squadTagSet = new Set(['squad', 'đồng-đội', 'tân-binh', 'cựu-binh', 'guide', 'veteran', 'rookie', 'teammate', 'reincarnator', 'samsara']);

    const isSquadEntity = (id?: string, type?: string, category?: string, contextText?: string, tags?: any[]): boolean => {
      if (type === 'squad_teammate' || category === 'SamsaraTeamNPC') return true;
      if (id && /^squad_/i.test(String(id).trim())) return true;
      if (Array.isArray(tags) && tags.some(t => squadTagSet.has(String(t || '').toLowerCase()))) return true;
      if (contextText && squadKeywordRegex.test(contextText)) return true;
      return false;
    };

    const byId = new Map<string, NPCModel>();
    const nameToId = new Map<string, string>();

    for (const n of rawNpcs) {
      if (!n) continue;
      const matchedNb = newbies.find((nb: any) =>
        nb && (nb.entityId === n.npcId || nb.npcId === n.npcId || nb.id === n.npcId)
      );
      const realNbName = matchedNb?.privateProfile?.name || matchedNb?.name;
      const resolvedName = String(
        n.npcName ||
        realNbName ||
        n.privateProfile?.name ||
        n.publicProfile?.appearance ||
        matchedNb?.publicProfile?.appearance ||
        n.description ||
        ''
      ).trim();
      if (!resolvedName || resolvedName.toLowerCase() === playerNameLower) continue;

      const resolvedType = isSquadEntity(
        n.npcId,
        n.npcType,
        n.category,
        `${n.archetype || ''} ${n.role || ''} ${n.description || ''}`
      ) ? 'squad_teammate' : n.npcType;

      const normalized = NPCUtil.normalizeNPC(
        {
          ...n,
          npcName: resolvedName,
          npcType: resolvedType,
          privateProfile: n.privateProfile || matchedNb?.privateProfile,
          publicProfile: n.publicProfile || matchedNb?.publicProfile,
        },
        resolvedType
      );
      if (!NPCUtil.isGenericCrowd(normalized.npcName)) {
        byId.set(normalized.npcId, normalized);
        nameToId.set(normalized.npcName.toLowerCase(), normalized.npcId);
      }
    }

    newbies.forEach((nb: any, idx: number) => {
      if (!nb) return;
      const nbName = String(
        nb.privateProfile?.name ||
        nb.name ||
        nb.npcName ||
        nb.publicProfile?.appearance ||
        nb.appearance ||
        nb.description ||
        ''
      ).trim();
      if (!nbName || NPCUtil.isGenericCrowd(nbName) || nbName.toLowerCase() === playerNameLower) return;
      const nbId = nb.entityId || nb.npcId || `squad_${idx + 2}`;
      const existingId = nameToId.get(nbName.toLowerCase());
      if (existingId && byId.has(existingId)) {
        const existingNpc = byId.get(existingId)!;
        if (existingNpc.npcType !== 'squad_teammate') {
          byId.set(existingId, { ...existingNpc, npcType: 'squad_teammate', category: 'SamsaraTeamNPC' });
        }
        return;
      }
      if (!byId.has(nbId)) {
        const normalized = NPCUtil.normalizeNPC(
          {
            npcId: nbId,
            npcName: nbName,
            npcType: 'squad_teammate',
            archetype: nb.privateProfile?.occupation || nb.occupation || nb.archetype || '',
            description: nb.description || nb.publicProfile?.appearance || nb.appearance || '',
            skills: nb.privateProfile?.talent ? [nb.privateProfile.talent] : (nb.skills || []),
            equipment: Array.isArray(nb.equipment) ? nb.equipment : [],
            status: nb.status || '',
            privateProfile: nb.privateProfile,
            publicProfile: nb.publicProfile,
            shopSentimentAnalysis: nb.shopSentimentAnalysis,
          },
          'squad_teammate'
        );
        byId.set(normalized.npcId, normalized);
        nameToId.set(normalized.npcName.toLowerCase(), normalized.npcId);
      }
    });

    for (const entry of codexNpcs) {
      const entryAny = entry as any;
      const entryName = String(entry.name || entry.title || '').trim();
      if (!entryName || entryName.length < 2 || NPCUtil.isGenericCrowd(entryName)) continue;
      if (entryName.toLowerCase() === playerNameLower) continue;
      const tagsLower = Array.isArray(entry.tags) ? entry.tags.map((t: any) => String(t).toLowerCase()) : [];
      if (tagsLower.includes('protagonist') || tagsLower.includes('nhân-vật-chính') || tagsLower.includes('monster') || tagsLower.includes('quái-vật')) continue;

      const isSquad = isSquadEntity(
        entry.id,
        undefined,
        entryAny.category,
        `${entryAny.category || ''} ${entry.significance || ''} ${entry.description || ''}`,
        tagsLower
      );

      const existingId = nameToId.get(entryName.toLowerCase());
      if (existingId && byId.has(existingId)) {
        const existingNpc = byId.get(existingId)!;
        if (isSquad && existingNpc.npcType !== 'squad_teammate') {
          byId.set(existingId, {
            ...existingNpc,
            npcType: 'squad_teammate',
            category: 'SamsaraTeamNPC',
            description: existingNpc.description || entry.description || '',
            archetype: existingNpc.archetype || entry.significance || entryAny.category || '',
          });
        }
        continue;
      }

      const normalized = NPCUtil.normalizeNPC(
        {
          npcId: entry.id && !String(entry.id).startsWith('codex-') ? entry.id : undefined,
          npcName: entryName,
          npcType: isSquad ? 'squad_teammate' : 'native_npc',
          description: entry.description || '',
          archetype: entry.significance || entryAny.category || '',
          status: entry.status === 'dead' || entry.status === 'deceased' ? 'deceased' : (entry.status || ''),
          lastActionSummary: lastNarrativeText && lastNarrativeText.toLowerCase().includes(entryName.toLowerCase())
            ? entry.description
            : undefined,
        },
        isSquad ? 'squad_teammate' : 'native_npc'
      );
      byId.set(normalized.npcId, normalized);
      nameToId.set(normalized.npcName.toLowerCase(), normalized.npcId);
    }

    for (const nav of narrativesList) {
      const text = String(nav?.narrative || '');
      if (!text) continue;
      const entityTagRegex = /\[([^\]]+)\]\(((?:squad|scenario|world|npc|char)_[a-zA-Z0-9_-]+)\)/gi;
      let match: RegExpExecArray | null;
      while ((match = entityTagRegex.exec(text)) !== null) {
        const label = String(match[1] || '').trim();
        const taggedId = String(match[2] || '').trim();
        if (!label || label.length < 2 || NPCUtil.isGenericCrowd(label) || label.toLowerCase() === playerNameLower) continue;
        if (byId.has(taggedId) || nameToId.has(label.toLowerCase())) continue;

        const isSquadTag = isSquadEntity(taggedId, undefined, undefined, label);
        const normalized = NPCUtil.normalizeNPC(
          {
            npcId: taggedId,
            npcName: label,
            npcType: isSquadTag ? 'squad_teammate' : 'native_npc',
            description: label,
          },
          isSquadTag ? 'squad_teammate' : 'native_npc'
        );
        byId.set(normalized.npcId, normalized);
        nameToId.set(normalized.npcName.toLowerCase(), normalized.npcId);
      }
    }

    return Array.from(byId.values());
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
    if (mission.status === 'completed') return 100;
    if (mission.status === 'failed') return 0;
    if (typeof mission.progressPercentage === 'number' && !isNaN(mission.progressPercentage)) {
      return Math.max(0, Math.min(100, Math.round(mission.progressPercentage)));
    }
    return 0;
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

  setCodexCategory(category: 'all' | 'lore' | 'npc' | 'item' | 'quest' | 'skill' | 'status' | 'foundation' | 'upgrade' | string) {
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
      if (typeof keys.devMode === 'boolean') {
        this.prefs.syncServerDevMode(keys.devMode);
      }
      this.isDevMode.set(this.prefs.devModeEnabled());
    });
    this.route.paramMap.subscribe(async (params) => {
      const id = params.get('campaignId');
      if (id && id !== 'undefined' && id !== 'null') {
        this.requestedCampaignId.set(id);
        let found = this.storyMemory.getCampaign(id);
        if (!found) {
          try {
            found = await this.api.fetchCampaignById(id);
            if (found) {
              this.storyMemory.saveCampaign(found);
            }
          } catch {
            // ignore
          }
        }
        if (found) {
          if (Array.isArray(found.worldRagChunks) && found.worldRagChunks.length > 0) {
            this.ragRetrieval.registerCampaignChunks(found.worldRagChunks);
          }
          void this.vectorMemoryIndex.preloadCampaignVectors(found.id).then((cachedVectors) => {
            if (!cachedVectors || cachedVectors.length === 0) {
              return this.vectorMemoryIndex.indexCampaignNarrative(found!);
            }
            return 0;
          });
          this.campaignNotFound.set(false);
          this.campaign.set(found);
          this.seedConfirmedSelfCreatedSkills(found);
          setTimeout(() => this.currentPage.set(this.totalPages()), 10);
          void this.reconcileSceneNpcsFromNarrative(found);
        } else {
          this.seedConfirmedSelfCreatedSkills(null);
          this.campaignNotFound.set(true);
        }
      } else {
        this.seedConfirmedSelfCreatedSkills(null);
        this.campaignNotFound.set(true);
      }
    });
  }

  ngOnDestroy() {
    this.clearSkillDiscoveryTimer();
  }

  private clearSkillDiscoveryTimer() {
    if (this.skillDiscoveryTimer !== null) {
      clearInterval(this.skillDiscoveryTimer);
      this.skillDiscoveryTimer = null;
    }
  }

  private seedConfirmedSelfCreatedSkills(camp: CampaignSnapshot | null) {
    this.clearSkillDiscoveryTimer();
    this.pendingSelfCreatedSkills.set([]);
    this.skillDiscoveryCountdown.set(5);
    const seeded = new Set<string>();
    for (const entry of camp?.codexEntries || []) {
      if (this.isSelfCreatedSkillEntry(entry)) {
        for (const k of this.getSkillIdentityKeys(entry)) {
          seeded.add(k);
        }
      }
    }
    this.confirmedSelfCreatedSkillKeys.set(seeded);
  }

  private openSelfCreatedSkillDiscovery(newSkills: any[]) {
    if (!newSkills || newSkills.length === 0) return;
    this.clearSkillDiscoveryTimer();
    this.pendingSelfCreatedSkills.set(newSkills);
    this.skillDiscoveryCountdown.set(5);
    this.skillDiscoveryTimer = setInterval(() => {
      const next = this.skillDiscoveryCountdown() - 1;
      if (next <= 0) {
        this.confirmSelfCreatedSkills();
      } else {
        this.skillDiscoveryCountdown.set(next);
      }
    }, 1000);
  }

  confirmSelfCreatedSkills() {
    this.clearSkillDiscoveryTimer();
    const pending = this.pendingSelfCreatedSkills();
    if (pending.length > 0) {
      const nextConfirmed = new Set(this.confirmedSelfCreatedSkillKeys());
      for (const s of pending) {
        for (const k of this.getSkillIdentityKeys(s)) {
          nextConfirmed.add(k);
        }
      }
      this.confirmedSelfCreatedSkillKeys.set(nextConfirmed);
      this.pendingSelfCreatedSkills.set([]);
    }
    this.skillDiscoveryCountdown.set(5);
  }

  private async reconcileSceneNpcsFromNarrative(camp: CampaignSnapshot) {
    if (!camp || !Array.isArray(camp.narratives) || camp.narratives.length === 0) return;
    const currentSeq = camp.eventSeq || 1;
    if ((camp as any)._sceneNpcsReconciledSeq === currentSeq) return;

    // Zero-quota heuristic reconciliation: Mark sequence as reconciled locally.
    // Deep AI extraction is available on demand via the "AI State Audit" action.
    const updatedCamp: CampaignSnapshot = {
      ...camp,
      _sceneNpcsReconciledSeq: currentSeq,
    } as CampaignSnapshot;
    this.campaign.set(updatedCamp);
  }

  loadCampaignById(id: string) {
    if (!id) return;
    this.router.navigate(['/play', id]);
  }

  createNewCampaign() {
    this.router.navigate(['/new-campaign']);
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
    if (!act || !camp || this.isSubmitting() || this.skillDiscoveryModalOpen()) return;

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

    const preTurnSelfCreatedKeys = new Set<string>(this.confirmedSelfCreatedSkillKeys());
    for (const e of camp.codexEntries || []) {
      if (this.isSelfCreatedSkillEntry(e)) {
        for (const k of this.getSkillIdentityKeys(e)) {
          preTurnSelfCreatedKeys.add(k);
        }
      }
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
        setTimeout(() => this.currentPage.set(this.totalPages()), 10);

        const newlyDiscoveredRaw = (res.campaign.codexEntries || []).filter((e: any) => {
          if (!this.isSelfCreatedSkillEntry(e)) return false;
          const keys = this.getSkillIdentityKeys(e);
          return keys.length > 0 && !keys.some(k => preTurnSelfCreatedKeys.has(k));
        });
        if (newlyDiscoveredRaw.length > 0) {
          const formattedNewSkills = SkillStatusHierarchyUtil.processSkills(newlyDiscoveredRaw);
          this.openSelfCreatedSkillDiscovery(formattedNewSkills);
        }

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
        if (typeof err.error === 'string') {
          try {
            const parsed = JSON.parse(err.error);
            errorMsg = parsed.publicMessage || parsed.error || err.error;
          } catch {
            errorMsg = err.error;
          }
        } else if (err.error.kind === 'invalid') {
          errorMsg = `${err.error.reason || ''}\n${err.error.correction ? 'Cách sửa: ' + err.error.correction : ''}`.trim();
        } else if (err.error.publicMessage) {
          errorMsg = err.error.publicMessage;
        } else if (err.error.error) {
          errorMsg = err.error.error;
        }
      } else if (err.message) {
        errorMsg = err.message;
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
      this.seedConfirmedSelfCreatedSkills(prevSnapshot);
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
      this.seedConfirmedSelfCreatedSkills(snapshot1);
      this.statusMessage.set(null);
      this.showPopup(`🔄 [RESET STATE THÀNH CÔNG]\n\nĐã reset toàn bộ trạng thái chiến dịch về Lượt 1 (Trạng thái khởi tạo ban đầu).`);
    } else {
      this.showPopup('⚠️ Không thể reset state về Lượt 1.');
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
      this.selectedMissionId.set(missions.length > 0 ? missions[0].id : null);
    } else if (d === 'npcs') {
      const squad = this.squadTeammates();
      this.selectedNpcId.set(squad.length > 0 ? squad[0].npcId : null);
    }
  }

  closeDialog() {
    if (this.isRestructuring()) return;
    this.activeDialog.set('none');
  }

  async restructureSkillsWithAI() {
    const skills = this.actualSkills();
    const camp = this.campaign();
    if (!camp || this.isSubmitting() || this.isRestructuring() || skills.length === 0) return;

    this.isRestructuring.set(true);
    this.isRestructuringSkills.set(true);
    this.statusMessage.set('✨ Chủ Thần đang tái cấu trúc và tối ưu hóa hệ thống kỹ năng...');

    const profile = this.prefs.getActiveProfile();

    try {
      const res = await this.api.refineSkills(camp, skills, profile);

      if (res.kind === 'success' && res.campaign) {
        this.storyMemory.saveCampaign(res.campaign);
        this.campaign.set(res.campaign);
        this.showPopup('✨ [THÔNG BÁO CHỦ THẦN: TÁI CẤU TRÚC KỸ NĂNG HOÀN TẤT]\n\nHệ thống đã rà soát, gom nhóm phân cấp và đồng bộ cây Kỹ năng mới mà không làm ảnh hưởng diễn biến cốt truyện!');
      } else {
        throw new Error(res.publicMessage || 'Không thể tái cấu trúc kỹ năng.');
      }
    } catch (err: any) {
      console.error('Lỗi kỹ thuật khi tái cấu trúc kỹ năng:', err);
      let errorMsg = 'Lỗi kết nối máy chủ hoặc AI provider khi tái cấu trúc kỹ năng.';
      if (err?.message) {
        errorMsg = err.message;
      }
      this.showPopup(`❌ Lỗi tái cấu trúc kỹ năng:\n\n${errorMsg}`);
    } finally {
      this.isRestructuring.set(false);
      this.isRestructuringSkills.set(false);
      this.statusMessage.set(null);
    }
  }

  async restructureStatusesWithAI() {
    const statuses = this.actualStatuses();
    const camp = this.campaign();
    if (!camp || this.isSubmitting() || this.isRestructuring()) return;

    this.isRestructuring.set(true);
    this.isRestructuringStatuses.set(true);
    this.statusMessage.set('✨ Chủ Thần đang rà soát thời lượng và chuẩn hóa các trạng thái...');

    const profile = this.prefs.getActiveProfile();

    try {
      const res = await this.api.refineStatuses(camp, statuses, profile);

      if (res.kind === 'success' && res.campaign) {
        this.storyMemory.saveCampaign(res.campaign);
        this.campaign.set(res.campaign);
        this.showPopup('✨ [THÔNG BÁO CHỦ THẦN: CHUẨN HÓA TRẠNG THÁI HOÀN TẤT]\n\nHệ thống đã rà soát, loại bỏ hiệu ứng hết hạn và đồng bộ cây Trạng thái mới mà không làm ảnh hưởng diễn biến cốt truyện!');
      } else {
        throw new Error(res.publicMessage || 'Không thể chuẩn hóa trạng thái.');
      }
    } catch (err: any) {
      console.error('Lỗi kỹ thuật khi chuẩn hóa trạng thái:', err);
      let errorMsg = 'Lỗi kết nối máy chủ hoặc AI provider khi chuẩn hóa trạng thái.';
      if (err?.message) {
        errorMsg = err.message;
      }
      this.showPopup(`❌ Lỗi chuẩn hóa trạng thái:\n\n${errorMsg}`);
    } finally {
      this.isRestructuring.set(false);
      this.isRestructuringStatuses.set(false);
      this.statusMessage.set(null);
    }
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
