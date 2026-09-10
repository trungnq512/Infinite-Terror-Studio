import { inject } from '@angular/core';
import { Routes, Router, CanActivateFn } from '@angular/router';
import { HomeComponent } from './features/home/home.component';
import { GeneralInfoComponent } from './features/general-info/general-info.component';
import { UserGuideComponent } from './features/user-guide/user-guide.component';
import { NewCampaignComponent } from './features/new-campaign/new-campaign.component';
import { GodSpaceComponent } from './features/god-space/god-space.component';
import { SavedGamesComponent } from './features/saved-games/saved-games.component';
import { SettingsComponent } from './features/settings/settings.component';
import { PlayComponent } from './features/play/play.component';
import { HostPreferencesService } from './core/services/host-preferences.service';

export const devModeGuard: CanActivateFn = () => {
  const prefs = inject(HostPreferencesService);
  const router = inject(Router);
  if (prefs.devModeEnabled()) {
    return true;
  }
  return router.createUrlTree(['/']);
};

export const routes: Routes = [
  { path: '', component: HomeComponent, pathMatch: 'full' },
  { path: 'general-info', component: GeneralInfoComponent },
  { path: 'user-guide', component: UserGuideComponent },
  { path: 'guide', redirectTo: 'user-guide', pathMatch: 'full' },
  { path: 'new-campaign', component: NewCampaignComponent },
  { path: 'god-space', component: GodSpaceComponent, canActivate: [devModeGuard] },
  { path: 'saved-games', component: SavedGamesComponent },
  { path: 'settings', component: SettingsComponent },
  { path: 'play/:campaignId', component: PlayComponent },
  { path: '**', redirectTo: '' },
];
