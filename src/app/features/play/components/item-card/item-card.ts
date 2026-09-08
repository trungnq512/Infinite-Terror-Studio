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
}
