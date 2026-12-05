import { Component, ChangeDetectionStrategy, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TooltipDirective } from '../../../../../../core/directives/tooltip.directive';

@Component({
  selector: 'app-stats',
  imports: [CommonModule, TooltipDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './stats.component.html',
  styleUrl: './stats.component.scss'
})
export class StatsComponent {
  Math = Math;

  characterName = input<string | undefined>('Người chơi');
  publicIdentity = input<string | undefined>('Người mới');
  staminaState = input<any>({
    totalLoad: 0,
    currentStamina: 100,
    maxCapacity: 100,
    activity: { intensityLabel: 'Bình thường' }
  });
  attributes = input<any>({});
  adrenalineGeneState = input<any>({
    isSurgeActive: false,
    geneUnlockTier: 0,
    geneUnlockProgressPercentage: 0,
    totalIncidentsCount: 0,
    incidentHistory: []
  });

  openStaminaDetailsModal = output<void>();
  openSurgeDetailsModal = output<void>();
}
