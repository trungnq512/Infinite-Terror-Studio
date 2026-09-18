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
    TacticalMapComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dialog-modals.component.html',
  styleUrl: './dialog-modals.component.scss'
})
export class DialogModalsComponent {
  Math = Math;

  activeDialog = input<string>('none');
  campaignName = input<string>('');

  // Local state for detail popup
  selectedDetailEntry = signal<any>(null);
  selectedDetailType = signal<'item' | 'skill' | 'status' | 'specialty'>('item');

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
      name: status.name || 'Hiệu ứng',
      title: status.name || 'Hiệu ứng',
      icon: status.severity === 'negative' ? '⚠️' : (status.severity === 'positive' ? '✨' : '🌀'),
      category: 'buff_debuff',
      typeLabel: 'Hiệu ứng đang tác động',
      severity: status.severity || 'neutral',
      duration: status.duration || 'Đang diễn ra',
      description: status.description || 'Hiệu ứng tác động lên nhân vật trong quá trình sinh tồn.',
      tags: ['Hiệu ứng', status.severity === 'positive' ? 'Buff' : (status.severity === 'negative' ? 'Debuff' : 'Trạng thái')]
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

  // Skills
  actualSkills = input<any[]>([]);
  skillPlaceholders = input<any[]>([]);

  // Status
  statusSummary = input<any>({});
  actualStatuses = input<any[]>([]);
  actualFoundations = input<any[]>([]);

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
}

