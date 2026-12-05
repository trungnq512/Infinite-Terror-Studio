import { Component, ChangeDetectionStrategy, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-item-card',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './item-card.html'
})
export class ItemCardComponent {
  item = input<any>(null);
  icon = input<string>('📦');
  categoryLabel = input<string>('Khác');

  cardClick = output<any>();

  formatDurability(durability: any): string {
    if (durability === undefined || durability === null) return '';
    if (typeof durability === 'number') return `${durability}%`;
    if (typeof durability === 'object') {
      const cur = durability.current ?? 100;
      const max = durability.max ?? 100;
      return `${cur}/${max}`;
    }
    return String(durability);
  }
}
