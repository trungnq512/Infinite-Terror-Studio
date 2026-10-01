import { Component, ChangeDetectionStrategy, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CodexGraphComponent } from '../codex-graph/codex-graph.component';
import { CharacterProfile } from '../character-profile/character-profile';
import { ItemCardComponent } from '../item-card/item-card';
import { SkillCardComponent } from '../skill-card/skill-card';
import { DetailPopupComponent } from '../detail-popup/detail-popup';
import { TacticalMapComponent } from '../tactical-map/tactical-map.component';
import { TacticalMapData } from '../../../../core/models/tactical-map';
import { TooltipDirective } from '../../../../core/directives/tooltip.directive';

@Component({
  selector: 'app-dialog-modals',
  imports: [
    CommonModule,
    FormsModule,
    CodexGraphComponent,
    CharacterProfile,
    ItemCardComponent,
    SkillCardComponent,
    DetailPopupComponent,
    TacticalMapComponent,
    TooltipDirective
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dialog-modals.component.html',
  styleUrl: './dialog-modals.component.scss'
})
export class DialogModalsComponent {
  Math = Math;

  activeDialog = input<string>('none');
  campaignName = input<string>('');

  // Local state for NPC view mode (list vs map)
  npcViewMode = signal<'list' | 'map'>('list');

  getSocialStatus(npc: any): { label: string; colorClass: string } {
    if (!npc) return { label: 'Chưa rõ', colorClass: 'text-zinc-400' };
    const isSquad = npc.npcType === 'squad_teammate';
    const score = isSquad ? (npc.trust ?? 50) : (npc.affection ?? 50);

    if (isSquad) {
      if (score >= 80) return { label: 'Sinh Tử Đồng Minh', colorClass: 'text-emerald-400 font-bold' };
      if (score >= 60) return { label: 'Đồng Đội Tin Cậy', colorClass: 'text-teal-300 font-medium' };
      if (score >= 40) return { label: 'Cộng Sự Trung Lập', colorClass: 'text-zinc-300' };
      return { label: 'Cảnh Giác / Độc Lập', colorClass: 'text-amber-400' };
    } else {
      if (score >= 80) return { label: 'Đặc Biệt Thân Thiết', colorClass: 'text-rose-400 font-bold' };
      if (score >= 60) return { label: 'Hữu Nghị / Đồng Minh', colorClass: 'text-sky-300 font-medium' };
      if (score >= 40) return { label: 'Kính Trọng / Khách Sáo', colorClass: 'text-zinc-300' };
      return { label: 'Nghi Ngờ / Tránh Né', colorClass: 'text-orange-400' };
    }
  }

  getInfluenceLevel(npc: any): { label: string; colorClass: string; barWidth: number } {
    if (!npc) return { label: 'Bình thường', colorClass: 'bg-zinc-500/20 text-zinc-300 border-zinc-700/50', barWidth: 50 };
    const isSquad = npc.npcType === 'squad_teammate';
    const score = isSquad ? (npc.trust ?? 50) : (npc.affection ?? 50);

    if (score >= 75) {
      return { label: 'Mật thiết / Core', colorClass: 'bg-emerald-950/40 text-emerald-300 border-emerald-500/30', barWidth: 90 };
    }
    if (score >= 50) {
      return { label: 'Đáng kể / Significant', colorClass: 'bg-teal-950/40 text-teal-300 border-teal-500/30', barWidth: 70 };
    }
    if (score >= 35) {
      return { label: 'Hạn chế / Minimal', colorClass: 'bg-zinc-900 text-zinc-400 border-zinc-800', barWidth: 40 };
    }
    return { label: 'Cảnh báo / Backlash', colorClass: 'bg-red-950/40 text-red-400 border-red-500/30', barWidth: 20 };
  }

  // Local state for detail popup
  selectedDetailEntry = signal<any>(null);
  selectedDetailType = signal<'item' | 'skill' | 'status' | 'specialty'>('item');

  // Local state for nested expandable status cards
  expandedStatusIds = signal<Set<string>>(new Set<string>());

  toggleStatusExpanded(statusId: string, event?: Event) {
    if (event) {
      event.stopPropagation();
    }
    this.expandedStatusIds.update(set => {
      const next = new Set(set);
      if (next.has(statusId)) {
        next.delete(statusId);
      } else {
        next.add(statusId);
      }
      return next;
    });
  }

  isStatusExpanded(statusId: string): boolean {
    return this.expandedStatusIds().has(statusId);
  }

  openDetailPopup(entry: any, type: 'item' | 'skill' | 'status' | 'specialty') {
    this.selectedDetailEntry.set(entry);
    this.selectedDetailType.set(type);
  }

  closeDetailPopup() {
    this.selectedDetailEntry.set(null);
  }

  getMentalStateDetail() {
    const ms = this.statusSummary()?.mentalState || this.statusSummary()?.consciousness || {};
    return {
      name: ms.label || 'Tỉnh táo',
      title: ms.label || 'Tỉnh táo',
      icon: '🧠',
      category: 'mental',
      typeLabel: 'Ý thức & Tinh thần',
      severity: ms.severity || 'positive',
      description: ms.description || 'Đầu óc thanh tỉnh, nhận thức bối cảnh và phản xạ thần kinh hoạt động bình thường.',
      tags: ['Tâm lý', 'Tinh thần', 'Ý thức']
    };
  }

  getBodyStateDetail() {
    const bs = this.statusSummary()?.bodyState || {};
    return {
      name: bs.label || 'Khỏe mạnh',
      title: bs.label || 'Khỏe mạnh',
      icon: '🩺',
      category: 'physical',
      typeLabel: 'Thể trạng & Cơ thể',
      severity: bs.severity || 'positive',
      description: bs.description || 'Cơ thể dẻo dai, các cơ quan và khớp xương bình thường, chưa có tổn thương.',
      tags: ['Thể trạng', 'Cơ thể', 'Sinh mệnh']
    };
  }

  statusToDetail(status: any) {
    return {
      ...status,
      name: status.name || 'Hiệu ứng',
      title: status.title || status.name || 'Hiệu ứng',
      icon: status.icon || (status.severity === 'negative' ? '⚠️' : (status.severity === 'positive' ? '✨' : (status.severity === 'foundation' ? '🧬' : '🌀'))),
      category: status.category || 'buff_debuff',
      typeLabel: status.severity === 'foundation' ? 'Cường hóa & Nền tảng' : 'Hiệu ứng đang tác động',
      severity: status.severity || 'neutral',
      duration: status.duration || 'Đang diễn ra',
      level: status.level,
      stage: status.stage,
      stackCount: status.stackCount || 1,
      subStatuses: status.subStatuses || [],
      progressionHistory: status.progressionHistory || [],
      description: status.description || 'Hiệu ứng tác động lên nhân vật trong quá trình sinh tồn.',
      tags: status.tags && status.tags.length > 0 ? status.tags : ['Hiệu ứng', status.severity === 'positive' ? 'Buff' : (status.severity === 'negative' ? 'Debuff' : 'Trạng thái')]
    };
  }

  foundationToDetail(foundation: any) {
    return {
      name: foundation.name || 'Nền tảng Huyết thống',
      title: foundation.name || 'Nền tảng Huyết thống',
      icon: '🧬',
      category: 'foundation',
      typeLabel: 'Cường hóa & Nền tảng',
      severity: 'foundation',
      description: foundation.description || 'Cường hóa cấu trúc gen hoặc huyết thống đặc thù trao tặng từ Chủ Thần.',
      tags: ['Huyết thống', 'Cải tạo Gen', 'Chủ Thần']
    };
  }

  onNpcSkillClick(skillRaw: any) {
    const skillObj = typeof skillRaw === 'string'
      ? {
          name: skillRaw,
          title: skillRaw,
          description: `Kỹ năng chuyên môn của NPC. Đây là năng lực nền tảng được định hình từ xuất thân, nghề nghiệp và quá trình sinh tồn.`,
          category: 'passive',
          rarity: 'D',
          tags: ['NPC', 'Chuyên môn']
        }
      : skillRaw;
    this.openDetailPopup(skillObj, 'skill');
  }

  onNpcEquipmentClick(equipRaw: any) {
    const itemObj = typeof equipRaw === 'string'
      ? {
          name: equipRaw,
          description: `Trang bị và vật phẩm mang theo của NPC này.`,
          source: 'Trang bị cá nhân',
          usageInstructions: 'Sử dụng theo bối cảnh',
          condition: 'Tốt (100%)',
          tags: ['Trang bị NPC', 'Vật dụng']
        }
      : equipRaw;
    this.openDetailPopup(itemObj, 'item');
  }

  // Missions
  activeMissions = input<any[]>([]);
  selectedMission = input<any>(null);
  getMissionProgress = input<(mission: any) => number>((m) => 0);
  selectedMissionIdChange = output<string>();

  // NPCs
  activeNpcTab = input<'squad_teammate' | 'native_npc'>('squad_teammate');
  squadTeammates = input<any[]>([]);
  nativeNpcs = input<any[]>([]);
  activeNpcList = input<any[]>([]);
  selectedNpc = input<any>(null);
  getTrustInfo = input<(trust: number) => any>((t) => ({ colorClass: '', barClass: '' }));
  getAffectionInfo = input<(affection: number) => any>((a) => ({ colorClass: '', barClass: '' }));
  activeNpcTabChange = output<'squad_teammate' | 'native_npc'>();
  selectedNpcIdChange = output<string>();

  // Restructuring status
  isRestructuring = input<boolean>(false);
  isRestructuringSkills = input<boolean>(false);
  isRestructuringStatuses = input<boolean>(false);

  // Skills
  actualSkills = input<any[]>([]);
  skillPlaceholders = input<any[]>([]);
  requestRestructureSkills = output<void>();

  // Status
  statusSummary = input<any>({});
  actualStatuses = input<any[]>([]);
  actualFoundations = input<any[]>([]);
  statusPlaceholders = input<any[]>([]);
  requestRestructureStatuses = output<void>();

  // Inventory
  inventoryItems = input<any[]>([]);
  modalInventoryList = input<any[]>([]);
  inventoryPlaceholders = input<any[]>([]);
  modalInventoryCategoryFilter = input<string>('all');
  getItemIcon = input<(item: any) => string>((i) => '📦');
  getItemCategoryLabel = input<(item: any) => string>((i) => 'Khác');
  modalInventoryCategoryFilterChange = output<string>();

  // Codex
  codexViewMode = input<'list' | 'graph'>('list');
  codexCategoryFilter = input<string>('all');
  searchCodexText = input<string>('');
  codexEntries = input<any[]>([]);
  selectedCodexEntry = input<any>(null);
  filteredCodexEntries = input<any[]>([]);
  discoveredStats = input<any>({ total: 0, lore: 0, npc: 0, items: 0, quests: 0 });
  entityGraph = input<any>({ nodes: [], links: [] });
  selectedEntityRelations = input<any[]>([]);
  codexViewModeChange = output<'list' | 'graph'>();
  setCodexCategory = output<string>();
  searchCodexTextChange = output<string>();
  clearCodexSearch = output<void>();
  selectedCodexEntryChange = output<any>();

  // Context Inspector
  inspectedContext = input<any>(null);
  copyStatus = input<string>('');
  copyAssembledContext = output<void>();

  // Save & Exit
  exportAndExit = output<void>();
  justExit = output<void>();

  // Stamina Details
  staminaState = input<any>({
    totalLoad: 0,
    currentStamina: 100,
    maxCapacity: 100,
    components: { physical: 0, mental: 0, neuromuscular: 0, stress: 0 },
    recovery: { ratePer10m: 0 },
    activity: { intensityLabel: 'Bình thường' }
  });
  closeStaminaDetailsModal = output<void>();

  // Tactical Map
  tacticalMapData = input<TacticalMapData | null>(null);
  isMapGenerating = input<boolean>(false);
  mapGenerationError = input<string | null>(null);
  selectActionPrompt = output<string>();
  rescanMap = output<string | undefined>();

  closeDialog = output<void>();

  onCloseModal() {
    if (this.isRestructuring()) {
      return;
    }
    this.closeDialog.emit();
  }

  getProgressionTimeline(entry: any): Array<{
    turnSeq?: number;
    timestamp?: string;
    dateTag?: string;
    milestoneTitle?: string;
    note: string;
  }> {
    if (!entry) return [];

    const milestones: Array<{
      turnSeq?: number;
      timestamp?: string;
      dateTag?: string;
      milestoneTitle?: string;
      note: string;
    }> = [];

    // 1. Process entry.progressionHistory or entry.updates if available
    const history = Array.isArray(entry.progressionHistory) ? entry.progressionHistory : (Array.isArray(entry.updates) ? entry.updates : []);
    if (history.length > 0) {
      for (const item of history) {
        if (!item) continue;
        if (typeof item === 'string') {
          const dateMatch = item.match(/(Ngày\s+\d+(?:\s*[-:]\s*\d{1,2}:\d{2})?|\d{1,2}:\d{2}|20\d{2}[-/\.]\d{1,2}[-/\.]\d{1,2})/i);
          milestones.push({
            dateTag: dateMatch ? dateMatch[1] : undefined,
            note: item
          });
        } else {
          const rawNote = item.note || item.content || item.description || '';
          const rawTime = item.timestamp || item.time || item.dateTag || item.date;
          const dateMatch = rawTime || (rawNote ? rawNote.match(/(Ngày\s+\d+(?:\s*[-:]\s*\d{1,2}:\d{2})?|\d{1,2}:\d{2}|20\d{2}[-/\.]\d{1,2}[-/\.]\d{1,2})/i)?.[1] : undefined);
          milestones.push({
            turnSeq: item.turnSeq || item.turn,
            timestamp: item.timestamp,
            dateTag: dateMatch,
            milestoneTitle: item.milestoneTitle || item.title || (item.turnSeq ? `Cột mốc Turn #${item.turnSeq}` : undefined),
            note: rawNote
          });
        }
      }
    }

    // 2. Extract date tags from entry.dateTags or entry.tags
    const dateTags = Array.isArray(entry.dateTags) ? entry.dateTags : [];
    const tags = Array.isArray(entry.tags) ? entry.tags : [];
    const extractedDateTags = tags.filter(t => typeof t === 'string' && /(ngày|ngay|turn|\d{1,2}:\d{2}|20\d{2})/i.test(t));
    const allDateTags = [...new Set([...dateTags, ...extractedDateTags])];

    // 3. If no progression history items exist, construct timeline milestones from entry description & date tags
    if (milestones.length === 0) {
      milestones.push({
        dateTag: allDateTags[0] || 'Khởi đầu',
        milestoneTitle: 'Ghi nhận thông tin ban đầu',
        note: entry.description || 'Thông tin thực thể được khám phá.'
      });

      if (entry.updatedDescription) {
        milestones.push({
          dateTag: allDateTags[1] || allDateTags[0] || 'Cập nhật',
          milestoneTitle: 'Diễn tiến cập nhật mới nhất',
          note: entry.updatedDescription
        });
      }
    } else {
      // Attach derived date tags to milestones if missing
      milestones.forEach((m, idx) => {
        if (!m.dateTag && allDateTags[idx]) {
          m.dateTag = allDateTags[idx];
        }
      });
    }

    return milestones;
  }
}

