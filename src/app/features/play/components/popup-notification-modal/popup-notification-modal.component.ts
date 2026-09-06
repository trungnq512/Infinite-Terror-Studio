import { Component, ChangeDetectionStrategy, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-popup-notification-modal',
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './popup-notification-modal.component.html',
  styleUrl: './popup-notification-modal.component.scss'
})
export class PopupNotificationModalComponent {
  popupMessage = input<string | null>(null);
  closePopup = output<void>();
}
