import { Component, ChangeDetectionStrategy, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TooltipDirective } from '../../../../../../core/directives/tooltip.directive';

@Component({
  selector: 'app-quick-panel',
  imports: [CommonModule, TooltipDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './quick-panel.component.html',
  styleUrl: './quick-panel.component.scss'
})
export class QuickPanelComponent {
  activeMissionsCount = input<number>(0);
  squadNpcCount = input<number>(0);
  nativeNpcCount = input<number>(0);

  openDialog = output<string>();
}
