import { Component, ChangeDetectionStrategy, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TooltipDirective } from '../../../../../../core/directives/tooltip.directive';

@Component({
  selector: 'app-save-exit-button',
  imports: [CommonModule, TooltipDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './save-exit-button.component.html',
  styleUrl: './save-exit-button.component.scss'
})
export class SaveExitButtonComponent {
  openDialog = output<string>();
}
