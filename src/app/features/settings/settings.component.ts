import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { BackButtonComponent } from '../../components/back-button/back-button.component';
import { HostPreferencesService } from '../../core/services/host-preferences.service';
import { HostApiService } from '../../core/services/host-api.service';
import { ProviderProfile } from '../../../types';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [CommonModule, FormsModule, BackButtonComponent],
  templateUrl: './settings.component.html',
})
export class SettingsComponent implements OnInit {
  private prefs = inject(HostPreferencesService);
  private api = inject(HostApiService);

  readonly profiles = signal<ProviderProfile[]>([]);
  readonly selectedProfile = signal<ProviderProfile | null>(null);
  readonly statusMessage = signal<string | null>(null);
  readonly isTesting = signal(false);

  inputApiKey = '';

  ngOnInit() {
    this.refreshProfiles();
  }

  refreshProfiles() {
    const list = this.prefs.profiles();
    this.profiles.set(list);
    const active = this.prefs.getActiveProfile();
    this.selectedProfile.set(active ? { ...active } : list[0] ? { ...list[0] } : null);
  }

  selectProfile(id: string) {
    this.prefs.setActiveProfile(id);
    const target = this.prefs.profiles().find((p) => p.profileId === id);
    if (target) {
      this.selectedProfile.set({ ...target });
      this.inputApiKey = '';
    }
  }

  getMaskedKey(key?: string): string {
    if (!key) return '';
    return key.length > 8 ? `...${key.slice(-4)}` : '****';
  }

  saveCurrentProfile() {
    const p = this.selectedProfile();
    if (!p) return;

    if (this.inputApiKey && this.inputApiKey.trim()) {
      p.apiKey = this.inputApiKey.trim();
      p.credentialState = 'stored';
      p.credentialLast4 = p.apiKey.slice(-4);
    }

    this.prefs.saveProfile(p);
    this.prefs.setActiveProfile(p.profileId);
    this.refreshProfiles();
    this.statusMessage.set('✅ Đã lưu cấu hình Provider Profile thành công.');
  }

  deleteKey() {
    const p = this.selectedProfile();
    if (!p) return;
    this.prefs.deleteCredential(p.profileId);
    this.inputApiKey = '';
    this.refreshProfiles();
    this.statusMessage.set('Đã xóa API Key của profile này.');
  }

  async testConnection() {
    const p = this.selectedProfile();
    if (!p) return;

    const testProfile = {
      ...p,
      apiKey: this.inputApiKey.trim() || p.apiKey,
    };

    if (!testProfile.apiKey) {
      this.statusMessage.set('❌ Vui lòng nhập API Key trước khi kiểm tra kết nối.');
      return;
    }

    this.isTesting.set(true);
    this.statusMessage.set('⏳ Đang gửi request kiểm tra tới Provider API...');

    try {
      const res = await this.api.testConnection(testProfile);
      if (res && res.success) {
        this.statusMessage.set(`✅ Kết nối thành công tới ${testProfile.providerId.toUpperCase()} (${testProfile.modelId})!`);
      } else {
        this.statusMessage.set(`❌ Kiểm tra thất bại: ${res?.error || 'Không có phản hồi'}`);
      }
    } catch (err: any) {
      this.statusMessage.set(`❌ Lỗi kết nối: ${err?.message || 'Không thể gọi API'}`);
    } finally {
      this.isTesting.set(false);
    }
  }
}
