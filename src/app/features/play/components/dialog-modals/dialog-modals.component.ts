import { Component, ChangeDetectionStrategy, input, output, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CharacterProfile } from '../character-profile/character-profile';
import { ItemCardComponent } from '../item-card/item-card';
import { SkillCardComponent } from '../skill-card/skill-card';
import { DetailPopupComponent } from '../detail-popup/detail-popup';
import { TooltipDirective } from '../../../../core/directives/tooltip.directive';
import { SidePlotConsolidatorUtil } from '../../../../core/utils/side-plot-consolidator.util';

@Component({
  selector: 'app-dialog-modals',
  imports: [
    CommonModule,
    FormsModule,
    CharacterProfile,
    ItemCardComponent,
    SkillCardComponent,
    DetailPopupComponent,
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
  currentTurnSeq = input<number>(1);

  // Local state for Mission action history timeline
  isMissionHistoryExpanded = signal<boolean>(true);

  toggleMissionHistory() {
    this.isMissionHistoryExpanded.update(v => !v);
  }

  getNpcOceanBadge(npc: any): { key: string; label: string; shortDesc: string; badgeClass: string } {
    if (!npc) return { key: 'C', label: 'Tận Tụy & Kỷ Luật (Conscientiousness)', shortDesc: 'Tuân thủ kế hoạch, cẩn trọng sinh tồn.', badgeClass: 'bg-emerald-950/60 text-emerald-300 border-emerald-500/30' };

    const key = npc.oceanTrait || npc.personalityProfile?.oceanTrait || 'C';
    const oceanMap: Record<string, { label: string; shortDesc: string; badgeClass: string }> = {
      O: {
        label: 'Cởi Mở & Hiếu Kỳ (Openness)',
        shortDesc: 'Thích khám phá, tò mò về bối cảnh, dễ tiếp thu tri thức siêu nhiên.',
        badgeClass: 'bg-indigo-950/60 text-indigo-300 border-indigo-500/40'
      },
      C: {
        label: 'Tận Tụy & Kỷ Luật (Conscientiousness)',
        shortDesc: 'Tuân thủ kế hoạch, nguyên tắc dã chiến, cẩn trọng trong từng bước di chuyển.',
        badgeClass: 'bg-emerald-950/60 text-emerald-300 border-emerald-500/40'
      },
      E: {
        label: 'Hướng Ngoại & Quả Cảm (Extraversion)',
        shortDesc: 'Xung phong dẫn đầu, bộc phát cảm xúc rõ nét, chủ động giao tiếp cổ vũ tinh thần.',
        badgeClass: 'bg-amber-950/60 text-amber-300 border-amber-500/40'
      },
      A: {
        label: 'Thấu Hiểu & Dễ Gần (Agreeableness)',
        shortDesc: 'Đặt tinh thần đồng đội lên trên, sẵn sàng nhường nhịn và hỗ trợ người khác.',
        badgeClass: 'bg-sky-950/60 text-sky-300 border-sky-500/40'
      },
      N: {
        label: 'Nhạy Cảm & Bất An (Neuroticism)',
        shortDesc: 'Dễ bị hoảng loạn, phản ứng dữ dội trước sát khí và hiểm họa bóng tối.',
        badgeClass: 'bg-rose-950/60 text-rose-300 border-rose-500/40'
      }
    };

    const cfg = oceanMap[key] || oceanMap['C'];
    return { key, label: cfg.label, shortDesc: cfg.shortDesc, badgeClass: cfg.badgeClass };
  }

  getMissionTimeline(mission: any): Array<{
    turnSeq?: number;
    title: string;
    impact: string;
    progressChange?: number;
    impactType?: 'positive' | 'negative' | 'neutral';
    progressPercentage?: number;
    type: 'start' | 'progress' | 'complete' | 'fail';
  }> {
    if (!mission) return [];

    const timeline: Array<{
      turnSeq?: number;
      title: string;
      impact: string;
      progressChange?: number;
      impactType?: 'positive' | 'negative' | 'neutral';
      progressPercentage?: number;
      type: 'start' | 'progress' | 'complete' | 'fail';
    }> = [];

    const activeTurn = this.currentTurnSeq() || 1;
    const rawHistory = Array.isArray(mission.history) && mission.history.length > 0
      ? mission.history
      : (Array.isArray(mission.progressHistory) && mission.progressHistory.length > 0 ? mission.progressHistory : []);

    if (rawHistory.length > 0) {
      for (const h of rawHistory) {
        const pct = typeof h.progressPercentage === 'number' ? h.progressPercentage : undefined;
        const delta = typeof h.progressChange === 'number' ? h.progressChange : undefined;
        const impactText = String(h.impactDescription || h.impact || '').trim() ||
          (delta ? `${delta > 0 ? '+' : ''}${delta}% tiến độ` : 'Ghi nhận diễn biến nhiệm vụ');
        timeline.push({
          turnSeq: h.turnSeq || h.eventSeq || h.turn || activeTurn,
          title: h.actionSummary || h.title || `Cột mốc lượt #${h.turnSeq || h.eventSeq || activeTurn}`,
          impact: impactText,
          progressChange: delta,
          impactType: h.impactType,
          progressPercentage: pct,
          type: (h.status === 'completed' || (pct ?? 0) >= 100) ? 'complete' : (h.status === 'failed' ? 'fail' : ((h.turnSeq || 1) === 1 && (pct ?? 0) === 0 ? 'start' : 'progress')),
        });
      }
    } else {
      timeline.push({
        turnSeq: 1,
        title: 'Chủ Thần kích hoạt nhiệm vụ',
        impact: `Mục tiêu sống còn: "${mission.goal || mission.description || 'Sinh tồn và vượt qua thế giới phim.'}"`,
        progressPercentage: 0,
        type: 'start',
      });

      const currentProgress = mission.progressPercentage ?? (mission.status === 'completed' ? 100 : 0);
      if (currentProgress > 0 || mission.latestProgressSummary) {
        timeline.push({
          turnSeq: activeTurn,
          title: 'Diễn biến ảnh hưởng tiến độ',
          impact: mission.latestProgressSummary || `Đạt mốc ${currentProgress}% tiến độ mục tiêu nhiệm vụ (Lượt #${activeTurn})`,
          progressPercentage: currentProgress,
          type: currentProgress >= 100 ? 'complete' : 'progress',
        });
      }

      if (mission.status === 'completed') {
        timeline.push({
          turnSeq: activeTurn,
          title: 'Hoàn thành toàn bộ mục tiêu',
          impact: `Đạt điều kiện nhận thưởng: ${mission.reward || '1.000 điểm thưởng'}`,
          progressPercentage: 100,
          type: 'complete',
        });
      } else if (mission.status === 'failed') {
        timeline.push({
          turnSeq: activeTurn,
          title: 'Nhiệm vụ thất bại',
          impact: 'Hết thời hạn đếm ngược hoặc vi phạm điều kiện sinh tồn',
          type: 'fail',
        });
      }
    }

    return timeline;
  }

  getMissionSidePlotList(mission: any): Array<{ rank: string; count: number }> {
    if (!mission) return [];
    const list: Array<{ rank: string; count: number }> = [];
    const ranks = ['SSS', 'SS', 'S', 'A', 'B', 'C', 'D', 'F'];

    // 1. Direct object
    if (mission.sidePlotDetails && typeof mission.sidePlotDetails === 'object') {
      for (const r of ranks) {
        const count = mission.sidePlotDetails[r];
        if (typeof count === 'number' && count > 0) {
          list.push({ rank: r, count });
        }
      }
    }

    // 2. Parse from reward string fallback if no structured sidePlotDetails
    if (list.length === 0 && mission.reward && typeof mission.reward === 'string') {
      const parsed = SidePlotConsolidatorUtil.parseSidePlotFromString(mission.reward);
      for (const r of ranks) {
        const count = parsed[r];
        if (typeof count === 'number' && count > 0) {
          list.push({ rank: r, count });
        }
      }
    }

    return list;
  }

  getSidePlotBadgeClass(rank: string): string {
    switch (rank) {
      case 'SSS':
        return 'bg-yellow-950/80 text-yellow-200 border-yellow-400/80 shadow-[0_0_10px_rgba(250,204,21,0.4)]';
      case 'SS':
        return 'bg-fuchsia-950/70 text-fuchsia-200 border-fuchsia-500/60 shadow-[0_0_8px_rgba(217,70,239,0.3)]';
      case 'S':
        return 'bg-rose-950/70 text-rose-300 border-rose-500/50 shadow-[0_0_8px_rgba(244,63,94,0.3)]';
      case 'A':
        return 'bg-amber-950/70 text-amber-300 border-amber-500/50 shadow-[0_0_6px_rgba(245,158,11,0.2)]';
      case 'B':
        return 'bg-purple-950/70 text-purple-300 border-purple-500/50';
      case 'C':
        return 'bg-emerald-950/70 text-emerald-300 border-emerald-500/50';
      case 'D':
        return 'bg-blue-950/70 text-blue-300 border-blue-500/50';
      case 'F':
      default:
        return 'bg-zinc-800 text-zinc-300 border-zinc-600/50';
    }
  }

  formatDurability(durability: any): string {
    if (durability === undefined || durability === null) return '';
    if (typeof durability === 'number') return `${durability}%`;
    if (typeof durability === 'object') {
      const cur = durability.current ?? 100;
      const max = durability.max ?? 100;
      return `${cur}/${max}`;
    }
    return String(durability);
  }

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

  getPlayerGeneLockData(): {
    tier: number;
    label: string;
    badgeClass: string;
    manifestation: string;
    backlash: string;
    isLocked: boolean;
  } {
    const summary = this.statusSummary() || {};
    const foundations = this.actualFoundations() || [];
    const skills = this.actualSkills() || [];
    const statuses = this.actualStatuses() || [];

    let tier = typeof summary.geneLockTier === 'number' ? summary.geneLockTier : 0;

    if (summary.geneLockTier === undefined) {
      const allTexts = [
        JSON.stringify(summary),
        ...foundations.map((f: any) => `${f.name || ''} ${f.description || ''}`),
        ...skills.map((s: any) => `${s.name || s.title || ''} ${s.description || ''}`),
        ...statuses.map((st: any) => `${st.name || ''} ${st.description || ''}`)
      ].join(' ').toLowerCase();

      if (allTexts.includes('cơ nhân tỏa 4') || allTexts.includes('gene lock tier 4') || allTexts.includes('ánh sáng tâm linh')) {
        tier = 4;
      } else if (allTexts.includes('cơ nhân tỏa 3') || allTexts.includes('gene lock tier 3') || allTexts.includes('mô phỏng tư duy')) {
        tier = 3;
      } else if (allTexts.includes('cơ nhân tỏa 2') || allTexts.includes('gene lock tier 2') || allTexts.includes('cường hóa cục bộ')) {
        tier = 2;
      } else if (allTexts.includes('cơ nhân tỏa 1') || allTexts.includes('gene lock tier 1') || allTexts.includes('cực hạn sinh tồn') || allTexts.includes('khai mở cơ nhân tỏa')) {
        tier = 1;
      }
    }

    const geneLockConfigs: Record<number, { label: string; badgeClass: string; manifestation: string; backlash: string }> = {
      0: {
        label: 'Chưa Khai Mở (Tier 0)',
        badgeClass: 'bg-zinc-800/60 text-zinc-400 border-zinc-700/50',
        manifestation: 'Cơ thể duy trì phản xạ sinh học bình thường, chưa bộc phát tiềm năng giải phóng tế bào tại Không Gian Chủ Thần.',
        backlash: 'Không có tác dụng phụ.',
      },
      1: {
        label: 'Tầng 1: Cực Hạn Sinh Tồn (Tier 1)',
        badgeClass: 'bg-emerald-950/60 text-emerald-300 border-emerald-500/50 shadow-[0_0_10px_rgba(16,185,129,0.2)]',
        manifestation: 'Giải phóng tiềm năng sinh tồn bản năng; tối ưu hóa phản xạ, sức mạnh cơ bắp và tốc độ thần kinh tức thì.',
        backlash: 'Tổn thương vi mô mô cơ, xuất huyết vi mạch nội tạng và kiệt quệ thể lực sau khi kết thúc bộc phát.',
      },
      2: {
        label: 'Tầng 2: Cường Hóa Cục Bộ (Tier 2)',
        badgeClass: 'bg-sky-950/60 text-sky-300 border-sky-500/50 shadow-[0_0_10px_rgba(14,165,233,0.2)]',
        manifestation: 'Khống chế và tăng cường sinh lực cục bộ cho tim, phổi, hệ thống tuần hoàn và thị giác tác chiến.',
        backlash: 'Gây áp lực quá tải lớn lên tim phổi, cơ quan nội tạng và nguy cơ rạn nứt xương nhẹ.',
      },
      3: {
        label: 'Tầng 3: Mô Phỏng Tư Duy (Tier 3)',
        badgeClass: 'bg-purple-950/60 text-purple-300 border-purple-500/50 shadow-[0_0_10px_rgba(168,85,247,0.2)]',
        manifestation: 'Khai mở vùng não bộ; mô phỏng tư duy, phán đoán chiến thuật và đọc vị kỹ năng đối thủ trong khoảnh khắc.',
        backlash: 'Gây nhiễu loạn giác quan, đau đầu dữ dội và nguy cơ quá tải hệ thần kinh trung ương.',
      },
      4: {
        label: 'Tầng 4: Khống Chế Vi Cấp & Ánh Sáng Tâm Linh (Tier 4)',
        badgeClass: 'bg-fuchsia-950/60 text-fuchsia-300 border-fuchsia-500/50 shadow-[0_0_12px_rgba(217,70,239,0.25)]',
        manifestation: 'Khống chế vi mô cấp độ gen/tế bào và ngưng tụ Ánh Sáng Tâm Linh (Spiritual Light) bảo hộ sinh mệnh.',
        backlash: 'Mất ổn định cấu trúc gen và năng lực sinh mệnh nếu cưỡng ép duy trì trạng thái quá ngưỡng.',
      },
      5: {
        label: 'Tầng 5: Tái Thiết Quy Luật (Tier 5)',
        badgeClass: 'bg-amber-950/60 text-amber-300 border-amber-500/50 shadow-[0_0_15px_rgba(245,158,11,0.3)]',
        manifestation: 'Thánh Vị / Thần Cấp; làm chủ quy luật linh hồn và cấu trúc sinh vật quy mô vĩ mô.',
        backlash: 'Đòi hỏi sự đồng hóa với quy luật vũ trụ.',
      }
    };

    const cfg = geneLockConfigs[tier] || geneLockConfigs[0];

    return {
      tier,
      label: cfg.label,
      badgeClass: cfg.badgeClass,
      manifestation: cfg.manifestation,
      backlash: cfg.backlash,
      isLocked: tier === 0
    };
  }

  openGeneLockDetailPopup() {
    const data = this.getPlayerGeneLockData();
    const detailObj = {
      name: `Cơ Nhân Tỏa - ${data.label}`,
      title: `Cơ Nhân Tỏa - ${data.label}`,
      description: `${data.manifestation}\n\n⚠️ Tác Dụng Phụ / Phản Phệ Dã Chiến (Backlash):\n${data.backlash}`,
      icon: '🧬',
      typeLabel: 'Tầng Tế Bào / Potentials',
      severity: data.tier > 0 ? 'foundation' : 'neutral',
      category: 'foundation',
      tags: ['Cơ Nhân Tỏa', 'Gene Lock', `Tier ${data.tier}`]
    };
    this.openDetailPopup(detailObj, 'status');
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
  filteredFoundations = computed(() => {
    const list = this.actualFoundations() || [];
    return list.filter((f: any) => {
      const text = `${f.name || ''} ${f.title || ''} ${f.description || ''}`.toLowerCase();
      const isGeneLock = text.includes('cơ nhân tỏa') || text.includes('gene lock') || text.includes('tầng tế bào');
      return !isGeneLock;
    });
  });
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

  // Adrenaline Surge & Gene Unlock Details
  adrenalineGeneState = input<any>({
    isSurgeActive: false,
    geneUnlockTier: 0,
    geneUnlockProgressPercentage: 0,
    totalIncidentsCount: 0,
    incidentHistory: []
  });
  closeSurgeDetailsModal = output<void>();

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

    // 1. Process entry.progressionHistory, updates, or NPC memories/relationshipHistory
    let history: any[] = [];
    if (Array.isArray(entry.progressionHistory) && entry.progressionHistory.length > 0) {
      history = entry.progressionHistory;
    } else if (Array.isArray(entry.updates) && entry.updates.length > 0) {
      history = entry.updates;
    } else if (Array.isArray(entry.memories) && entry.memories.length > 0) {
      history = entry.memories;
    } else if (Array.isArray(entry.relationshipHistory) && entry.relationshipHistory.length > 0) {
      history = entry.relationshipHistory;
    } else if (Array.isArray(entry.relationshipMemories) && entry.relationshipMemories.length > 0) {
      history = entry.relationshipMemories;
    }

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
          const rawNote = item.note || item.content || item.summary || item.description || item.context || '';
          const rawTime = item.timestamp || item.time || item.dateTag || item.date;
          const dateMatch = rawTime || (rawNote ? rawNote.match(/(Ngày\s+\d+(?:\s*[-:]\s*\d{1,2}:\d{2})?|\d{1,2}:\d{2}|20\d{2}[-/\.]\d{1,2}[-/\.]\d{1,2})/i)?.[1] : undefined);
          const tSeq = item.turnSeq || item.eventSeq || item.turn;
          milestones.push({
            turnSeq: tSeq,
            timestamp: item.timestamp,
            dateTag: dateMatch,
            milestoneTitle: item.milestoneTitle || item.title || item.action || (tSeq ? `Cột mốc Turn #${tSeq}` : undefined),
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

