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
}
