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
    let name = this.campaignName() || '';
    const charName = this.characterName()?.trim();
    
    // Strip character name from the beginning if present: "Trần Mạnh Hùng - Resident Evil" -> "Resident Evil"
    if (charName && name.toLowerCase().startsWith(charName.toLowerCase())) {
      name = name.slice(charName.length).replace(/^[\s\-–—:]+/, '').trim();
    }
    
    // If it still matches standard "Character - Scenario", extract scenario part
    if (name.includes(' - ')) {
      const parts = name.split(' - ');
      if (parts.length > 1 && parts[1].trim()) {
        name = parts.slice(1).join(' - ').trim();
      }
    }
    
    // Clean any leading/trailing dashes or colons
    name = name.replace(/^[\s\-–—:]+|[\s\-–—:]+$/g, '').trim();

    return name || this.campaignName() || 'Chiến dịch vô hạn';
  });
}
