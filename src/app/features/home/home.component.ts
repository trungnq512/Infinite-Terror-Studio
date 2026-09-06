import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { HostPreferencesService } from '../../core/services/host-preferences.service';
import { ProviderProfile } from '../../../types';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss'
})
export class HomeComponent implements OnInit {
  private readonly prefs = inject(HostPreferencesService);

  readonly activeProfile = signal<ProviderProfile | null>(null);
  readonly canUseProviderActions = signal(false);
  readonly devModeEnabled = this.prefs.devModeEnabled;

  ngOnInit() {
    this.refreshProviderState();
  }

  handleActionClick(event: MouseEvent) {
    if (!this.canUseProviderActions()) {
      event.preventDefault();
      event.stopPropagation();
    }
  }

  private refreshProviderState() {
    const profile = this.prefs.getActiveProfile();
    this.activeProfile.set(profile);
    this.canUseProviderActions.set(this.prefs.isProviderProfileValid(profile));
  }
}
