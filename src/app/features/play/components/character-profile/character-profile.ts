import { Component, ChangeDetectionStrategy, input, output, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NPCModel, NPCUtil } from '../../../../core/models/NPC';
import { SkillCardComponent } from '../skill-card/skill-card';
import { ItemCardComponent } from '../item-card/item-card';
import { TooltipDirective } from '../../../../core/directives/tooltip.directive';

@Component({
  selector: 'app-character-profile',
  imports: [CommonModule, SkillCardComponent, ItemCardComponent, TooltipDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './character-profile.component.html',
  styleUrl: './character-profile.component.scss'
})
export class CharacterProfile {
  readonly Math = Math;

  npc = input<NPCModel | null>(null);

  skillClick = output<any>();
  equipmentClick = output<any>();

  showSkillsModal = signal<boolean>(false);
  showEquipmentModal = signal<boolean>(false);

  openSkillsModal() {
    this.showSkillsModal.set(true);
  }

  closeSkillsModal() {
    this.showSkillsModal.set(false);
  }

  openEquipmentModal() {
    this.showEquipmentModal.set(true);
  }

  closeEquipmentModal() {
    this.showEquipmentModal.set(false);
  }

  skillsList = computed(() => {
    const character = this.npc();
    if (!character || !Array.isArray(character.skills) || character.skills.length === 0) return [];
    return character.skills.map((sk: any, idx: number) => {
      const name = typeof sk === 'string' ? sk : (sk.name || 'Kỹ năng');
      const desc = typeof sk === 'string'
        ? `Kỹ năng tinh thông của ${character.npcName}: ${sk}`
        : (sk.description || `Kỹ năng đặc trưng của ${character.npcName}`);
      return {
        id: `npc-sk-${character.npcId}-${idx}`,
        name,
        description: desc,
        level: typeof sk === 'object' && sk.level ? sk.level : 1,
        category: 'active',
        icon: '⚡',
        type: 'Kỹ năng NPC'
      };
    });
  });

  inventoryList = computed(() => {
    const character = this.npc();
    if (!character || !Array.isArray(character.equipment) || character.equipment.length === 0) return [];

    const seen = new Map<string, any>();
    for (let idx = 0; idx < character.equipment.length; idx++) {
      const eq: any = character.equipment[idx];
      if (!eq) continue;
      const name: string = typeof eq === 'string' ? eq.trim() : (eq.name || 'Trang bị').trim();
      const normKey = name.toLowerCase();

      if (seen.has(normKey)) {
        const existing = seen.get(normKey);
        const addQty = typeof eq === 'object' && eq && typeof eq.quantity === 'number' ? eq.quantity : 1;
        existing.quantity += addQty;
      } else {
        const itemObj = typeof eq === 'string'
          ? {
              id: `npc-eq-${character.npcId}-${idx}`,
              name,
              description: `Vật phẩm / trang bị thuộc sở hữu của ${character.npcName}`,
              quantity: 1,
              category: 'weapon',
              rarity: 'D',
              icon: '🎒',
              currentCapacity: 0,
              maxCapacity: 0,
              capacityUnit: 'cái'
            }
          : {
              id: eq.id || `npc-eq-${character.npcId}-${idx}`,
              name,
              description: eq.description || `Vật phẩm thuộc sở hữu của ${character.npcName}`,
              quantity: typeof eq.quantity === 'number' ? eq.quantity : 1,
              category: eq.category || 'weapon',
              rarity: eq.rarity || 'D',
              icon: eq.icon || '🎒',
              currentCapacity: eq.currentCapacity ?? 0,
              maxCapacity: eq.maxCapacity ?? 0,
              capacityUnit: eq.capacityUnit || 'cái',
              durability: eq.durability ?? 100
            };
        seen.set(normKey, itemObj);
      }
    }

    return Array.from(seen.values());
  });

  npcAttributes = computed(() => {
    const character = this.npc();
    if (!character) {
      return {
        intelligence: 20,
        mentalForce: 20,
        neuralReflex: 20,
        muscleStrength: 20,
        cellVitality: 20,
        immunity: 20,
      };
    }

    const attrs = (character as any)?.powerSystem?.attributes || (character as any)?.attributes || {};

    const extractNum = (val: any): number | null => {
      if (typeof val === 'number' && !isNaN(val) && val > 0) return val;
      if (typeof val === 'object' && val !== null) {
        if (typeof val.current === 'number' && !isNaN(val.current) && val.current > 0) return val.current;
        if (typeof val.base === 'number' && !isNaN(val.base) && val.base > 0) return val.base;
      }
      return null;
    };

    const rawIntel = extractNum(attrs.intelligence);
    const rawMental = extractNum(attrs.mentalForce);
    const rawReflex = extractNum(attrs.neuralReflex);
    const rawStrength = extractNum(attrs.muscleStrength);
    const rawVitality = extractNum(attrs.cellVitality);
    const rawImmunity = extractNum(attrs.immunity);

    // If all stats are 100 (which was the old hardcoded default bug), recalculate dynamically
    const isAllPlaceholder100 =
      rawIntel === 100 &&
      rawMental === 100 &&
      rawReflex === 100 &&
      rawStrength === 100 &&
      rawVitality === 100 &&
      rawImmunity === 100;

    // Gene Lock / Power Tier (0 = Rookie/Civilian = ~20)
    const tier = (character as any)?.geneLockTier ?? (character as any)?.powerSystem?.geneLockEquivalentTier ?? 0;

    // Baseline scaling following player measurement (Tier 0 = ~20-25)
    let baseVal = 20;
    if (tier === 1) baseVal = 42;
    else if (tier === 2) baseVal = 75;
    else if (tier === 3) baseVal = 140;
    else if (tier === 4) baseVal = 280;
    else if (tier >= 5) baseVal = 500;

    const text = `${character.archetype || ''} ${character.role || ''} ${character.description || ''} ${character.npcName || ''}`.toLowerCase();
    const isCombat = /lính|đặc nhiệm|bảo an|võ sĩ|thể thao|cảnh sát|sát thủ|mercenary|soldier|zombie|licker|quái vật|chiến sĩ/i.test(text);
    const isIntellect = /bác sĩ|kỹ sư|nhà khoa học|trí thức|hacker|chuyên gia|doctor|scientist/i.test(text);
    const isLeader = /dẫn nhập|chỉ huy|thủ lĩnh|lãnh đạo|commander|guide/i.test(text);
    const isResilient = /cựu binh|trâu bò|phế tích|mutant|biến dị|tăng cường/i.test(text);

    const calculated = {
      intelligence: baseVal + (isIntellect ? 8 : (isLeader ? 4 : 0)),
      mentalForce: baseVal + (isLeader ? 8 : (isIntellect ? 5 : 0)),
      neuralReflex: baseVal + (isCombat ? 8 : 0),
      muscleStrength: baseVal + (isCombat ? 8 : (isResilient ? 5 : 0)),
      cellVitality: baseVal + (isResilient ? 8 : (isCombat ? 4 : 0)),
      immunity: baseVal + (isResilient ? 6 : 0),
    };

    if (rawIntel !== null && !isAllPlaceholder100) {
      return {
        intelligence: rawIntel,
        mentalForce: rawMental ?? calculated.mentalForce,
        neuralReflex: rawReflex ?? calculated.neuralReflex,
        muscleStrength: rawStrength ?? calculated.muscleStrength,
        cellVitality: rawVitality ?? calculated.cellVitality,
        immunity: rawImmunity ?? calculated.immunity,
      };
    }

    return calculated;
  });

  npcPowerSystem = computed(() => {
    const character = this.npc();
    if (!character) return null;
    const ps = (character as any)?.powerSystem;
    if (ps) {
      return {
        nativeSystemName: ps.nativeSystemName || (character.npcType === 'squad_teammate' ? 'Tiểu Đội Luân Hồi' : 'Hệ Thống Bản Địa'),
        nativeRealmOrTier: ps.nativeRealmOrTier || 'Phàm nhân',
        geneLockEquivalentTier: ps.geneLockEquivalentTier ?? 0,
        geneLockEquivalentLabel: ps.geneLockEquivalentLabel || `Cơ Nhân Tỏa Tương Đương Tầng ${ps.geneLockEquivalentTier ?? 0}`,
        powerScaleSummary: ps.powerScaleSummary || '',
      };
    }
    const isSquad = character.npcType === 'squad_teammate';
    const tier = (character as any)?.geneLockTier ?? 0;
    return {
      nativeSystemName: isSquad ? 'Hệ Thống Luân Hồi' : 'Bản Địa Phim',
      nativeRealmOrTier: (character as any)?.archetype || 'Tiêu chuẩn',
      geneLockEquivalentTier: tier,
      geneLockEquivalentLabel: tier > 0 ? `Cơ Nhân Tỏa Tầng ${tier}` : 'Chưa Khai Mở (Tier 0)',
      powerScaleSummary: isSquad ? 'Chiến sĩ Luân Hồi' : 'Cư dân thế giới phim',
    };
  });

  // Memory Pagination (5 per page)
  memoryCurrentPage = signal<number>(1);
  readonly memoryPageSize = 5;

  allMemories = computed(() => {
    const character = this.npc();
    if (!character) return [];
    const list: Array<{ type: 'core' | 'history'; title: string; content: string; deltaInfo?: string }> = [];

    if (Array.isArray(character.relationshipMemories)) {
      for (const m of character.relationshipMemories) {
        if (!m) continue;
        list.push({
          type: 'core',
          title: 'Ký ức đồng hành',
          content: typeof m === 'string' ? m : ((m as any).content || (m as any).summary || JSON.stringify(m))
        });
      }
    }

    if (Array.isArray(character.relationshipHistory)) {
      for (const h of character.relationshipHistory) {
        if (!h) continue;
        let delta = '';
        if (h.trustDelta) delta += `${h.trustDelta > 0 ? '+' : ''}${h.trustDelta} Trust `;
        if (h.affectionDelta) delta += `${h.affectionDelta > 0 ? '+' : ''}${h.affectionDelta} Affection`;
        list.push({
          type: 'history',
          title: h.action || 'Tương tác',
          content: h.context || h.reasoningSummary || 'Sự kiện biến động quan hệ.',
          deltaInfo: delta.trim() || undefined
        });
      }
    }

    return list;
  });

  memoryTotalPages = computed(() => Math.max(1, Math.ceil(this.allMemories().length / this.memoryPageSize)));

  paginatedMemories = computed(() => {
    const page = this.memoryCurrentPage();
    const start = (page - 1) * this.memoryPageSize;
    return this.allMemories().slice(start, start + this.memoryPageSize);
  });

  prevMemoryPage() {
    this.memoryCurrentPage.update(p => Math.max(1, p - 1));
  }

  nextMemoryPage() {
    this.memoryCurrentPage.update(p => Math.min(this.memoryTotalPages(), p + 1));
  }

  trustInfo = computed(() => {
    const character = this.npc();
    if (!character) return { label: 'Không xác định', barClass: 'bg-slate-500', colorClass: 'text-slate-400' };
    return NPCUtil.getTrustStatus(character.trust);
  });

  talentBadge = computed(() => {
    return NPCUtil.getTalentArchetypeBadge(this.npc());
  });

  desperationBadge = computed(() => {
    return NPCUtil.getDesperationBadge(this.npc());
  });

  progressionAlignment = computed(() => {
    return NPCUtil.calculateProgressionAlignment(this.npc());
  });

  progressionTrackerData = computed(() => {
    return NPCUtil.getProgressionTrackerData(this.npc());
  });

  mentalStabilityInfo = computed(() => {
    return NPCUtil.getMentalStabilityStatus(this.npc());
  });

  affectionInfo = computed(() => {
    const character = this.npc();
    if (!character) return { label: 'Không xác định', barClass: 'bg-slate-500', colorClass: 'text-slate-400' };
    return NPCUtil.getAffectionStatus(character.affection);
  });

  relationshipDimensions = computed(() => {
    const character = this.npc();
    if (!character) return [];
    const r = character.relationship || {
      affection: character.affection ?? 50,
      trust: character.trust ?? 50,
      respect: 50,
      attraction: 20,
      familiarity: 20,
      resentment: 0
    };

    const respectStage = NPCUtil.getRespectStage(r.respect ?? 50);
    const attractionStage = NPCUtil.getAttractionStage(r.attraction ?? 20);
    const familiarityStage = NPCUtil.getFamiliarityStage(r.familiarity ?? 20);
    const resentmentStage = NPCUtil.getResentmentStage(r.resentment ?? 0);

    return [
      {
        name: 'Kính Trọng (Respect)',
        val: r.respect ?? 50,
        icon: '🎖️',
        color: respectStage.colorClass,
        barColor: respectStage.barClass,
        stageLabel: respectStage.label,
        stageDesc: respectStage.description
      },
      {
        name: 'Thu Hút (Attraction)',
        val: r.attraction ?? 20,
        icon: '💖',
        color: attractionStage.colorClass,
        barColor: attractionStage.barClass,
        stageLabel: attractionStage.label,
        stageDesc: attractionStage.description
      },
      {
        name: 'Thân Thuộc (Familiarity)',
        val: r.familiarity ?? 20,
        icon: '☕',
        color: familiarityStage.colorClass,
        barColor: familiarityStage.barClass,
        stageLabel: familiarityStage.label,
        stageDesc: familiarityStage.description
      },
      {
        name: 'Oán Hận (Resentment)',
        val: r.resentment ?? 0,
        icon: '🔥',
        color: resentmentStage.colorClass,
        barColor: resentmentStage.barClass,
        stageLabel: resentmentStage.label,
        stageDesc: resentmentStage.description
      },
    ];
  });

  personalityTraits = computed(() => {
    const character = this.npc();
    if (!character) return [];
    const p = character.personalityProfile?.traits || character.personality || {
      kindness: 50,
      patience: 50,
      pride: 50,
      trustfulness: 50,
      suspicion: 50,
      empathy: 50,
      sociability: 50,
      romanticism: 40,
      jealousy: 30,
      independence: 50,
      generosity: 50,
      honesty: 60,
      forgiveness: 50
    };
    return [
      { name: 'Lòng tốt (Kindness)', val: p.kindness ?? 50, icon: '🌸' },
      { name: 'Kiên nhẫn (Patience)', val: p.patience ?? 50, icon: '⏳' },
      { name: 'Kiêu hãnh (Pride)', val: p.pride ?? 50, icon: '👑' },
      { name: 'Đồng cảm (Empathy)', val: p.empathy ?? 50, icon: '💭' },
      { name: 'Hoài nghi (Suspicion)', val: p.suspicion ?? 50, icon: '🧐' },
      { name: 'Chân thành (Honesty)', val: p.honesty ?? 50, icon: '🤝' },
      { name: 'Bao dung (Forgiveness)', val: p.forgiveness ?? 50, icon: '🕊️' },
      { name: 'Độc lập (Independence)', val: p.independence ?? 50, icon: '🛡️' },
    ];
  });

  traumaMarks = computed(() => {
    const character = this.npc();
    const rawMarks = character?.personalityProfile?.traumaMarks || [];
    return rawMarks.filter((mark: any) => {
      const text = (typeof mark === 'string' ? mark : (mark?.description || mark?.name || '')).toLowerCase();
      return (
        text.includes('chí mạng') ||
        text.includes('critical') ||
        text.includes('nghiêm trọng') ||
        text.includes('sốc') ||
        text.includes('vỡ vụn') ||
        text.includes('hoảng loạn cực độ') ||
        text.includes('mất trí') ||
        text.includes('major') ||
        text.includes('tử kiếp') ||
        text.includes('chấn thương não') ||
        text.includes('phản phệ')
      );
    });
  });
}
