import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-back-button',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './back-button.component.html',
  styleUrl: './back-button.component.scss'
})
export class BackButtonComponent {
  @Input() to = '/';
  @Input() defaultRoute?: string;
  @Input() label = 'Quay lại';
  @Input() text?: string;

  get resolvedTo(): string {
    return this.defaultRoute || this.to || '/';
  }

  get resolvedLabel(): string {
    return this.text || this.label || 'Quay lại';
  }
}
