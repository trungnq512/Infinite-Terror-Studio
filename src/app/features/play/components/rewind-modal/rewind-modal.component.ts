import { Component, ChangeDetectionStrategy, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-rewind-modal',
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './rewind-modal.component.html',
  styleUrl: './rewind-modal.component.scss'
})
export class RewindModalComponent {
  rewindModalOpen = input<boolean>(false);
  eventSeq = input<number>(1);

  closeRewindModal = output<void>();
  rewindOneTurn = output<void>();
  resetStateToGenesis = output<void>();
}
