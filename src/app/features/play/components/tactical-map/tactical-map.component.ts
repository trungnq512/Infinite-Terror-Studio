import { Component, ChangeDetectionStrategy, input, output, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  TacticalMapData,
  TacticalMapSector,
  TacticalMapHazard,
  TacticalMapObject,
  TacticalMapExit,
  TacticalMapPerspective
} from '../../../../core/models/tactical-map';

@Component({
  selector: 'app-tactical-map',
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tactical-map.component.html',
  styleUrl: './tactical-map.component.scss'
})
export class TacticalMapComponent {
  mapData = input<TacticalMapData | null>(null);
  isGenerating = input<boolean>(false);
  generationError = input<string | null>(null);

  // Event output when user selects an action prompt to paste into action composer
  selectActionPrompt = output<string>();
  rescanWithAI = output<string | undefined>();
  close = output<void>();

  // Optional reconnaissance prompt input
  reconPrompt = signal<string>('');
  showReconPromptInput = signal<boolean>(false);

  toggleReconPromptInput() {
    this.showReconPromptInput.update(v => !v);
  }

  triggerRescan(prompt?: string) {
    const text = prompt !== undefined ? prompt : this.reconPrompt().trim();
    this.rescanWithAI.emit(text || undefined);
    this.showReconPromptInput.set(false);
  }

  // Filter state
  activeFilter = signal<'all' | 'player' | 'hazards' | 'objects' | 'exits'>('all');

  // Currently selected sector
  selectedSectorId = signal<string | null>(null);

  // Selected item/hazard for popup inspection
  selectedHazard = signal<TacticalMapHazard | null>(null);
  selectedObject = signal<TacticalMapObject | null>(null);

  // Active detail tab
  activeTab = signal<'overview' | 'hazards' | 'objects' | 'exits' | 'perspective'>('overview');

  // --- ZOOM & PANNING STATE ---
  zoomLevel = signal<number>(1.0);
  panX = signal<number>(0);
  panY = signal<number>(0);
  isDragging = signal<boolean>(false);

  // Internal drag tracking
  private dragStartX = 0;
  private dragStartY = 0;
  private initialPanX = 0;
  private initialPanY = 0;

  // --- PERSPECTIVE ORIENTATION STATE ---
  customHeadingDeg = signal<number | null>(null);
  showPerspectiveControls = signal<boolean>(true);

  readonly hasMapData = computed<boolean>(() => {
    const data = this.mapData();
    return !!(data && Array.isArray(data.sectors) && data.sectors.length > 0);
  });

  readonly currentSector = computed<TacticalMapSector | null>(() => {
    const data = this.mapData();
    if (!data || !Array.isArray(data.sectors) || data.sectors.length === 0) return null;
    const selId = this.selectedSectorId();
    if (selId) {
      const found = data.sectors.find(s => s.id === selId);
      if (found) return found;
    }
    return data.sectors.find(s => s.isCurrentLocation) || data.sectors[0] || null;
  });

  readonly playerSector = computed<TacticalMapSector | null>(() => {
    const data = this.mapData();
    if (!data || !Array.isArray(data.sectors) || data.sectors.length === 0) return null;
    return data.sectors.find(s => s.isCurrentLocation) || data.sectors[0] || null;
  });

  readonly allHazardsCount = computed(() => {
    const data = this.mapData();
    if (!data || !Array.isArray(data.sectors)) return 0;
    return data.sectors.reduce((acc, s) => acc + (s.hazards?.length || 0), 0);
  });

  readonly allObjectsCount = computed(() => {
    const data = this.mapData();
    if (!data || !Array.isArray(data.sectors)) return 0;
    return data.sectors.reduce((acc, s) => acc + (s.objects?.length || 0), 0);
  });

  readonly allExitsCount = computed(() => {
    const data = this.mapData();
    if (!data || !Array.isArray(data.sectors)) return 0;
    return data.sectors.reduce((acc, s) => acc + (s.exits?.length || 0), 0);
  });

  readonly effectivePerspective = computed<TacticalMapPerspective | null>(() => {
    const data = this.mapData();
    if (!data?.perspective) return null;
    const base: TacticalMapPerspective = data.perspective;

    const custom = this.customHeadingDeg();
    if (custom === null) return base;

    // Derive cardinal name
    const normalized = (custom % 360 + 360) % 360;
    const direction = this.getCardinalFromAngle(normalized);

    return {
      ...base,
      facingDirection: direction,
      facingAngleDeg: normalized,
      compassHeading: `${normalized.toString().padStart(3, '0')}° ${direction}`,
      bearingDescription: `${normalized.toString().padStart(3, '0')}° ${this.getDirectionVietnamese(direction)} · Góc nhìn tự do`
    };
  });

  // Calculate object position in sector SVG
  getObjectX(sec: TacticalMapSector, obj: TacticalMapObject): number {
    const margin = 20;
    const raw = (obj.coords.x / 100) * sec.rect.width;
    return Math.max(margin, Math.min(sec.rect.width - margin, raw));
  }

  getObjectY(sec: TacticalMapSector, obj: TacticalMapObject): number {
    const raw = (obj.coords.y / 100) * sec.rect.height;
    return Math.max(34, Math.min(sec.rect.height - 20, raw));
  }

  // Calculate hazard position in sector SVG
  getHazardX(sec: TacticalMapSector, h: TacticalMapHazard): number {
    const margin = 24;
    const raw = (h.coords.x / 100) * sec.rect.width;
    return Math.max(margin, Math.min(sec.rect.width - margin, raw));
  }

  getHazardY(sec: TacticalMapSector, h: TacticalMapHazard): number {
    const raw = (h.coords.y / 100) * sec.rect.height;
    return Math.max(36, Math.min(sec.rect.height - 22, raw));
  }

  // Generate SVG vision cone path for player line-of-sight
  getVisionConePath(cx: number, cy: number, headingDeg: number, fovDeg: number, radius: number): string {
    const halfFov = fovDeg / 2;
    // 0 deg is North (-Y), 90 is East (+X)
    const startAngleRad = ((headingDeg - 90 - halfFov) * Math.PI) / 180;
    const endAngleRad = ((headingDeg - 90 + halfFov) * Math.PI) / 180;

    const x1 = cx + radius * Math.cos(startAngleRad);
    const y1 = cy + radius * Math.sin(startAngleRad);
    const x2 = cx + radius * Math.cos(endAngleRad);
    const y2 = cy + radius * Math.sin(endAngleRad);

    const largeArcFlag = fovDeg > 180 ? 1 : 0;
    return `M ${cx} ${cy} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${x2} ${y2} Z`;
  }

  // Get Exit wall coordinates
  getExitWallCoords(sec: TacticalMapSector, direction: TacticalMapExit['direction']): { x: number; y: number; label: string; rotation: number } {
    switch (direction) {
      case 'north':
        return { x: sec.rect.width / 2, y: 0, label: '▲ BẮC', rotation: 0 };
      case 'south':
        return { x: sec.rect.width / 2, y: sec.rect.height, label: '▼ NAM', rotation: 180 };
      case 'east':
        return { x: sec.rect.width, y: sec.rect.height / 2, label: '► ĐÔNG', rotation: 90 };
      case 'west':
        return { x: 0, y: sec.rect.height / 2, label: '◄ TÂY', rotation: 270 };
      case 'vent':
      case 'tunnel':
      default:
        return { x: sec.rect.width - 24, y: 26, label: '🪜 SẬP', rotation: 0 };
    }
  }

  // --- ZOOM & PANNING ACTIONS ---

  zoomIn() {
    this.zoomLevel.update(z => Math.min(3.0, +(z + 0.25).toFixed(2)));
  }

  zoomOut() {
    this.zoomLevel.update(z => Math.max(0.5, +(z - 0.25).toFixed(2)));
  }

  resetZoom() {
    this.zoomLevel.set(1.0);
    this.panX.set(0);
    this.panY.set(0);
  }

  focusPlayer() {
    const playerSec = this.playerSector();
    // Center of player room in SVG coordinates (viewBox 880x540)
    const targetX = playerSec.rect.x + playerSec.rect.width / 2;
    const targetY = playerSec.rect.y + playerSec.rect.height / 2;

    const zoom = 1.6;
    this.zoomLevel.set(zoom);

    // Center player coords to canvas center (440, 270)
    const newPanX = (440 - targetX) * zoom;
    const newPanY = (270 - targetY) * zoom;
    this.panX.set(Math.round(newPanX));
    this.panY.set(Math.round(newPanY));

    this.selectedSectorId.set(playerSec.id);
  }

  onWheel(event: WheelEvent) {
    event.preventDefault();
    event.stopPropagation();

    const delta = event.deltaY < 0 ? 0.15 : -0.15;
    this.zoomLevel.update(z => Math.min(3.0, Math.max(0.5, +(z + delta).toFixed(2))));
  }

  onMouseDown(event: MouseEvent) {
    // Only start pan drag on left click
    if (event.button !== 0) return;
    this.isDragging.set(true);
    this.dragStartX = event.clientX;
    this.dragStartY = event.clientY;
    this.initialPanX = this.panX();
    this.initialPanY = this.panY();
  }

  onMouseMove(event: MouseEvent) {
    if (!this.isDragging()) return;
    const dx = event.clientX - this.dragStartX;
    const dy = event.clientY - this.dragStartY;
    this.panX.set(this.initialPanX + dx);
    this.panY.set(this.initialPanY + dy);
  }

  onMouseUp() {
    this.isDragging.set(false);
  }

  // Touch support for mobile
  onTouchStart(event: TouchEvent) {
    if (event.touches.length === 1) {
      this.isDragging.set(true);
      this.dragStartX = event.touches[0].clientX;
      this.dragStartY = event.touches[0].clientY;
      this.initialPanX = this.panX();
      this.initialPanY = this.panY();
    }
  }

  onTouchMove(event: TouchEvent) {
    if (!this.isDragging() || event.touches.length !== 1) return;
    const dx = event.touches[0].clientX - this.dragStartX;
    const dy = event.touches[0].clientY - this.dragStartY;
    this.panX.set(this.initialPanX + dx);
    this.panY.set(this.initialPanY + dy);
  }

  onTouchEnd() {
    this.isDragging.set(false);
  }

  // --- PERSPECTIVE CONTROLS ---

  rotatePerspective(deltaDeg: number) {
    const p = this.effectivePerspective();
    const current = p ? p.facingAngleDeg : 0;
    const next = (current + deltaDeg + 360) % 360;
    this.customHeadingDeg.set(next);
  }

  setPerspectiveHeading(direction: 'N' | 'E' | 'S' | 'W' | 'NE' | 'SE' | 'SW' | 'NW') {
    const angleMap: Record<string, number> = {
      N: 0,
      NE: 45,
      E: 90,
      SE: 135,
      S: 180,
      SW: 225,
      W: 270,
      NW: 315
    };
    this.customHeadingDeg.set(angleMap[direction] ?? 0);
  }

  resetPerspective() {
    this.customHeadingDeg.set(null);
  }

  // --- SELECTION & INSPECTION ---

  selectSector(sector: TacticalMapSector) {
    this.selectedSectorId.set(sector.id);
    this.selectedHazard.set(null);
    this.selectedObject.set(null);
  }

  selectHazard(h: TacticalMapHazard, event?: MouseEvent) {
    if (event) event.stopPropagation();
    this.selectedHazard.set(h);
    this.selectedObject.set(null);
    this.activeTab.set('hazards');
  }

  selectObject(obj: TacticalMapObject, event?: MouseEvent) {
    if (event) event.stopPropagation();
    this.selectedObject.set(obj);
    this.selectedHazard.set(null);
    this.activeTab.set('objects');
  }

  useActionPrompt(promptText: string) {
    if (promptText) {
      this.selectActionPrompt.emit(promptText);
    }
  }

  // --- BADGES & LABELS ---

  getThreatBadgeClass(level: string): string {
    switch (level) {
      case 'critical':
        return 'bg-rose-950/80 text-rose-300 border-rose-500/60 animate-pulse';
      case 'high':
        return 'bg-amber-950/80 text-amber-300 border-amber-500/60';
      case 'moderate':
        return 'bg-yellow-950/80 text-yellow-300 border-yellow-500/40';
      default:
        return 'bg-emerald-950/80 text-emerald-300 border-emerald-500/40';
    }
  }

  getThreatLabel(level: string): string {
    switch (level) {
      case 'critical':
        return '☠️ Nguy Hiểm Chí Mạng';
      case 'high':
        return '⚠️ Nguy Hiểm Cao';
      case 'moderate':
        return '⚡ Rủi Ro Trung Bình';
      default:
        return '🛡️ An Toàn Tương Đối';
    }
  }

  getObjectCategoryColor(cat: TacticalMapObject['category']): { bg: string; border: string; text: string } {
    switch (cat) {
      case 'terminal':
        return { bg: 'rgba(6, 78, 59, 0.85)', border: '#06b6d4', text: '#67e8f9' };
      case 'key_item':
        return { bg: 'rgba(120, 53, 15, 0.85)', border: '#f59e0b', text: '#fde68a' };
      case 'loot':
        return { bg: 'rgba(30, 58, 138, 0.85)', border: '#3b82f6', text: '#93c5fd' };
      case 'medical':
        return { bg: 'rgba(6, 78, 59, 0.85)', border: 'var(--accent)', text: '#6ee7b7' };
      case 'hazard_device':
        return { bg: 'rgba(136, 19, 55, 0.85)', border: '#ef4444', text: '#fca5a5' };
      case 'mechanism':
        return { bg: 'rgba(124, 45, 18, 0.85)', border: '#ea580c', text: '#fdba74' };
      case 'specimen':
        return { bg: 'rgba(88, 28, 135, 0.85)', border: '#a855f7', text: '#d8b4fe' };
      default:
        return { bg: 'rgba(30, 41, 59, 0.85)', border: '#94a3b8', text: '#cbd5e1' };
    }
  }

  private getCardinalFromAngle(angle: number): 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW' {
    if (angle >= 337.5 || angle < 22.5) return 'N';
    if (angle >= 22.5 && angle < 67.5) return 'NE';
    if (angle >= 67.5 && angle < 112.5) return 'E';
    if (angle >= 112.5 && angle < 157.5) return 'SE';
    if (angle >= 157.5 && angle < 202.5) return 'S';
    if (angle >= 202.5 && angle < 247.5) return 'SW';
    if (angle >= 247.5 && angle < 292.5) return 'W';
    return 'NW';
  }

  private getDirectionVietnamese(dir: string): string {
    switch (dir) {
      case 'N': return 'BẮC';
      case 'NE': return 'ĐÔNG BẮC';
      case 'E': return 'ĐÔNG';
      case 'SE': return 'ĐÔNG NAM';
      case 'S': return 'NAM';
      case 'SW': return 'TÂY NAM';
      case 'W': return 'TÂY';
      case 'NW': return 'TÂY BẮC';
      default: return dir;
    }
  }
}
