import { Component, ChangeDetectionStrategy, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TooltipDirective } from '../../../../core/directives/tooltip.directive';

@Component({
  selector: 'app-action-composer',
  imports: [CommonModule, FormsModule, TooltipDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './action-composer.component.html',
  styleUrl: './action-composer.component.scss'
})
export class ActionComposerComponent {
  actionText = input<string>('');
  isSubmitting = input<boolean>(false);
  isLocked = input<boolean>(false);
  campaignStatus = input<string | undefined>('active');

  actionTextChange = output<string>();
  sendAction = output<void>();
  onKeyDown = output<KeyboardEvent>();
}
