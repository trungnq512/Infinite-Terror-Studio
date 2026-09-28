import { Component, ChangeDetectionStrategy, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TooltipDirective } from '../../../../../../core/directives/tooltip.directive';

@Component({
  selector: 'app-time-place-box',
  imports: [CommonModule, TooltipDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './time-place-box.component.html',
  styleUrl: './time-place-box.component.scss'
})
export class TimePlaceBoxComponent {
  locationLabel = input<string | undefined>('The Hive');
  timeLabel = input<string | undefined>('20:00');
  mainMissionDeadline = input<string | undefined>();
  openMap = output<void>();
}

