import { Component, ChangeDetectionStrategy, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CodexGraphComponent } from '../codex-graph/codex-graph.component';
import { CharacterProfile } from '../character-profile/character-profile';

@Component({
  selector: 'app-dialog-modals',
  imports: [CommonModule, FormsModule, CodexGraphComponent, CharacterProfile],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dialog-modals.component.html',
  styleUrl: './dialog-modals.component.scss'
})
export class DialogModalsComponent {
  Math = Math;

  activeDialog = input<string>('none');
  campaignName = input<string>('');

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

  // Fatigue Details
  fatigueDetailsModalOpen = input<boolean>(false);
  fatigueState = input<any>({
    total: 0,
    maxCapacity: 100,
    components: { physical: 0, mental: 0, neuromuscular: 0, stress: 0 },
    recovery: { ratePer10m: 0 },
    activity: { intensityLabel: 'Bình thường' }
  });
  closeFatigueDetailsModal = output<void>();

  closeDialog = output<void>();
}
