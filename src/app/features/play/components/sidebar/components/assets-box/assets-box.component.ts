import { Component, ChangeDetectionStrategy, input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-assets-box',
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './assets-box.component.html',
  styleUrl: './assets-box.component.scss'
})
export class AssetsBoxComponent {
  rewardPoints = input<number>(0);
  sidePlotDetails = input<any>({});
}
