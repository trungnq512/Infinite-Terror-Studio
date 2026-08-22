import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { BackButtonComponent } from '../../components/back-button/back-button.component';
import { HostApiService } from '../../core/services/host-api.service';
import { HostPreferencesService } from '../../core/services/host-preferences.service';
import { StoryMemoryService } from '../../core/services/story-memory.service';
import { CharacterSetupFormValue } from '../../../types';

@Component({
  selector: 'app-new-campaign',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, BackButtonComponent],
  templateUrl: './new-campaign.component.html',
})
export class NewCampaignComponent implements OnInit {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private api = inject(HostApiService);
  private prefs = inject(HostPreferencesService);
  private storyMemory = inject(StoryMemoryService);

  readonly isGenerating = signal(false);
  readonly isSubmitting = signal(false);
  readonly statusMessage = signal<string | null>(null);

  form = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(60)]],
    age: [26, [Validators.min(1), Validators.max(130)]],
    occupation: ['', Validators.required],
    background: ['', Validators.required],
    humanTalents: [''],
    basicItems: ['Điện thoại, ví tiền, bật lửa mini'],
    adultConfirmed: [false],
    writingStyle: ['creative_free', Validators.required],
  });

  ngOnInit() {}

  async generateByAi() {
    this.isGenerating.set(true);
    this.statusMessage.set('⏳ Đang tạo hồ sơ nhân vật ngẫu nhiên...');
    try {
      const activeProfile = this.prefs.getActiveProfile();
      const generated = await this.api.generateCharacter(activeProfile);

      this.form.patchValue({
        name: generated.name || this.form.value.name,
        age: (generated.age as any) || this.form.value.age,
        occupation: generated.occupation || this.form.value.occupation,
        background: generated.background || this.form.value.background,
        humanTalents: generated.humanTalents || this.form.value.humanTalents,
        basicItems: generated.basicItems || this.form.value.basicItems,
      });

      this.statusMessage.set('✨ Đã sinh hồ sơ nhân vật hợp lệ.');
    } catch {
      this.statusMessage.set('Không thể tạo tự động.');
    } finally {
      this.isGenerating.set(false);
    }
  }

  onImportJson(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const content = e.target?.result as string;
        const parsed = JSON.parse(content);

        if (parsed.format !== 'infinite-terror-character-setup') {
          this.statusMessage.set('❌ File JSON không đúng định dạng Character Setup.');
          return;
        }

        const char = parsed.character || {};
        const pref = parsed.preferences || {};

        this.form.patchValue({
          name: char.name || '',
          age: char.age || 26,
          occupation: char.occupation || '',
          background: char.background || '',
          humanTalents: char.humanTalents || '',
          basicItems: char.basicItems || '',
          adultConfirmed: pref.contentMode === 'mature_subject_to_policy',
          writingStyle: pref.writingStyle || 'creative_free',
        });

        this.statusMessage.set('📥 Đã nhập Character Setup JSON thành công.');
      } catch {
        this.statusMessage.set('❌ Không thể đọc file JSON.');
      }
    };
    reader.readAsText(file);
    input.value = '';
  }

  exportSetupJson() {
    const raw = this.form.value;
    const setupData = {
      format: 'infinite-terror-character-setup',
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      appVersion: '1.1.0',
      character: {
        name: raw.name || '',
        age: raw.age || undefined,
        occupation: raw.occupation || '',
        background: raw.background || '',
        humanTalents: raw.humanTalents || '',
        basicItems: raw.basicItems || '',
      },
      preferences: {
        contentMode: raw.adultConfirmed ? 'mature_subject_to_policy' : 'safe',
        writingStyle: raw.writingStyle || 'creative_free',
        adultConfirmed: raw.adultConfirmed,
      },
    };

    const blob = new Blob([JSON.stringify(setupData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `infinite-terror-character-setup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    this.statusMessage.set('📤 Đã xuất Character Setup JSON.');
  }

  async onSubmit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.statusMessage.set('❌ Vui lòng điền đầy đủ các thông tin bắt buộc.');
      return;
    }

    this.isSubmitting.set(true);
    this.statusMessage.set('⏳ Đang khởi tạo thế giới Chủ Thần...');

    const formValue = this.form.value as CharacterSetupFormValue;
    const profile = this.prefs.getActiveProfile();

    try {
      const result = await this.api.initializeCampaign(formValue, profile);

      if (result.kind === 'invalid') {
        this.statusMessage.set(`❌ [PROMPT KHÔNG HỢP LỆ]\nLý do: ${result.reason}\nCách sửa: ${result.correction}`);
        this.isSubmitting.set(false);
        return;
      }

      if (result.kind === 'success' && result.campaign) {
        this.storyMemory.saveCampaign(result.campaign);
        this.router.navigate(['/play', result.campaign.id]);
        return;
      }

      this.statusMessage.set('Khởi tạo thất bại, vui lòng thử lại.');
    } catch (err: any) {
      this.statusMessage.set(`Lỗi khởi tạo: ${err?.message || 'Không xác định'}`);
    } finally {
      this.isSubmitting.set(false);
    }
  }
}
