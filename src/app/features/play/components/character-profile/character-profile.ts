import { Component, ChangeDetectionStrategy, input, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NPCModel, NPCUtil } from '../../../../core/models/NPC';

@Component({
  selector: 'app-character-profile',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './character-profile.component.html',
  styleUrl: './character-profile.component.scss'
})
export class CharacterProfile {
  npc = input<NPCModel | null>(null);

  trustInfo = computed(() => {
    const character = this.npc();
    if (!character) return { label: 'Không xác định', barClass: 'bg-slate-500', colorClass: 'text-slate-400' };
    return NPCUtil.getTrustStatus(character.trust);
  });

  affectionInfo = computed(() => {
    const character = this.npc();
    if (!character) return { label: 'Không xác định', barClass: 'bg-slate-500', colorClass: 'text-slate-400' };
    return NPCUtil.getAffectionStatus(character.affection);
  });

  relationshipDimensions = computed(() => {
    const character = this.npc();
    if (!character) return [];
    // Fallback to standard 50s if relationship object doesn't exist
    const r = character.relationship || {
      affection: character.affection ?? 50,
      trust: character.trust ?? 50,
      respect: 50,
      attraction: 20,
      familiarity: 20,
      resentment: 0
    };
    return [
      { name: 'Kính Trọng (Respect)', val: r.respect ?? 50, icon: '🎖️', color: 'text-amber-400', barColor: 'bg-amber-500' },
      { name: 'Thu Hút (Attraction)', val: r.attraction ?? 20, icon: '💖', color: 'text-pink-400', barColor: 'bg-pink-500' },
      { name: 'Thân Thuộc (Familiarity)', val: r.familiarity ?? 20, icon: '☕', color: 'text-blue-400', barColor: 'bg-blue-500' },
      { name: 'Oán Hận (Resentment)', val: r.resentment ?? 0, icon: '🔥', color: 'text-rose-400', barColor: 'bg-rose-500' },
    ];
  });

  personalityTraits = computed(() => {
    const character = this.npc();
    if (!character) return [];
    const p = character.personality || {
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
    ];
  });
}
