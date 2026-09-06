import { Component, ChangeDetectionStrategy, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-play-top-bar',
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './play-top-bar.component.html',
  styleUrl: './play-top-bar.component.scss'
})
export class PlayTopBarComponent {
  campaignName = input<string>('');
  eventSeq = input<number>(1);
  isHellMode = input<boolean>(false);
  isDevMode = input<boolean>(false);
  isSubmitting = input<boolean>(false);

  triggerStateAudit = output<void>();
  openRewindModal = output<void>();
}
