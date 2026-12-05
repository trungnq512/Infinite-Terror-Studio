import { Component, ChangeDetectionStrategy, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TimePlaceBoxComponent } from './components/time-place-box/time-place-box.component';
import { StatsComponent } from './components/stats/stats.component';
import { AssetsBoxComponent } from './components/assets-box/assets-box.component';
import { QuickPanelComponent } from './components/quick-panel/quick-panel.component';
import { SaveExitButtonComponent } from './components/save-exit-button/save-exit-button.component';
import { SkeletonLoaderComponent } from '../../../../components/skeleton-loader/skeleton-loader';

@Component({
  selector: 'app-sidebar',
  imports: [
    CommonModule,
    TimePlaceBoxComponent,
    StatsComponent,
    AssetsBoxComponent,
    QuickPanelComponent,
    SaveExitButtonComponent,
    SkeletonLoaderComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.scss'
})
export class SidebarComponent {
  campaign = input<any>(null);
  mainMissionDeadline = input<string | undefined>();
  staminaState = input<any>({
    totalLoad: 0,
    currentStamina: 100,
    maxCapacity: 100,
    activity: { intensityLabel: 'Bình thường' }
  });
  activeMissionsCount = input<number>(0);
  squadNpcCount = input<number>(0);
  nativeNpcCount = input<number>(0);
  isSubmitting = input<boolean>(false);
  adrenalineGeneState = input<any>({
    isSurgeActive: false,
    geneUnlockTier: 0,
    geneUnlockProgressPercentage: 0,
    totalIncidentsCount: 0,
    incidentHistory: []
  });

  openStaminaDetailsModal = output<void>();
  openSurgeDetailsModal = output<void>();
  openDialog = output<string>();
}
