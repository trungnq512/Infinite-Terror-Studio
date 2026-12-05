import { Component, ChangeDetectionStrategy, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { LucideAngularModule, Zap, Sparkles, Check, Clock } from 'lucide-angular';

@Component({
  selector: 'app-self-created-skill-modal',
  standalone: true,
  imports: [CommonModule, LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './self-created-skill-modal.component.html',
})
export class SelfCreatedSkillModalComponent {
  skills = input<any[]>([]);
  countdown = input<number>(5);
  confirmSkills = output<void>();

  readonly Zap = Zap;
  readonly Sparkles = Sparkles;
  readonly Check = Check;
  readonly Clock = Clock;

  getActivationLabel(skill: any): string {
    if (skill?.activationType === 'active' || skill?.category === 'active') return 'Chủ động';
    if (skill?.activationType === 'passive' || skill?.category === 'passive') return 'Bị động';
    return skill?.category || 'Kỹ năng';
  }

  getSourceAbilityName(skill: any): string {
    return String(skill?.derivedFromAbility?.name || skill?.derivedFromAbilityName || '').trim();
  }
}
