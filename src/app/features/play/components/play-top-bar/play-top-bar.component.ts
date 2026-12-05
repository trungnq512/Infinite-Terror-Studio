import { Component, ChangeDetectionStrategy, input, output, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TooltipDirective } from '../../../../core/directives/tooltip.directive';

@Component({
  selector: 'app-play-top-bar',
  imports: [CommonModule, TooltipDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './play-top-bar.component.html',
  styleUrl: './play-top-bar.component.scss'
})
export class PlayTopBarComponent {
  campaignName = input<string>('');
  characterName = input<string>('');
  eventSeq = input<number>(1);
  isHellMode = input<boolean>(false);
  isDevMode = input<boolean>(false);
  isSubmitting = input<boolean>(false);

  triggerStateAudit = output<void>();
  openRewindModal = output<void>();

  displayTitle = computed(() => {
    // Leave the main campaign empty in the header to prevent locking to the first world
    return '';
  });
}
