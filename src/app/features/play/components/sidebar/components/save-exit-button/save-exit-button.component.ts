import { Component, ChangeDetectionStrategy, output } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-save-exit-button',
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './save-exit-button.component.html',
  styleUrl: './save-exit-button.component.scss'
})
export class SaveExitButtonComponent {
  openDialog = output<string>();
}
