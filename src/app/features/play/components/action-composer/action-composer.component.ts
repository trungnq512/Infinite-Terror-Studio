import { Component, ChangeDetectionStrategy, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-action-composer',
  imports: [CommonModule, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './action-composer.component.html',
  styleUrl: './action-composer.component.scss'
})
export class ActionComposerComponent {
  actionText = input<string>('');
  isSubmitting = input<boolean>(false);
  campaignStatus = input<string | undefined>('active');

  actionTextChange = output<string>();
  sendAction = output<void>();
  onKeyDown = output<KeyboardEvent>();
}
