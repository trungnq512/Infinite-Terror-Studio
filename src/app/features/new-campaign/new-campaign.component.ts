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
  template: `
    <div class="max-w-3xl mx-auto p-4 sm:p-6">
      <div class="flex items-center justify-between mb-6 pb-4 border-b border-[var(--border)]">
        <app-back-button to="/" label="Về trang chủ"></app-back-button>
        <h1 class="text-xl sm:text-2xl font-bold font-serif text-[var(--foreground)]">
          Khởi tạo thế giới Chủ Thần
        </h1>
      </div>

      <!-- Top Action Toolbar -->
      <div class="flex flex-wrap items-center justify-between gap-3 mb-6 p-3.5 bg-[var(--surface)] border border-[var(--border)] rounded-2xl">
        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            (click)="generateByAi()"
            [disabled]="isGenerating()"
            class="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[var(--surface-hover)] border border-[var(--border)] text-[var(--foreground)] hover:border-[var(--accent)] text-sm font-medium transition-all cursor-pointer disabled:opacity-50"
          >
            <span *ngIf="!isGenerating()">✨ Khởi tạo bằng AI</span>
            <span *ngIf="isGenerating()">⏳ Đang tạo...</span>
          </button>

          <label
            class="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[var(--surface-hover)] border border-[var(--border)] text-[var(--foreground)] hover:border-[var(--accent)] text-sm font-medium transition-all cursor-pointer"
          >
            <span>📥 Nhập JSON</span>
            <input type="file" accept=".json" (change)="onImportJson($event)" class="hidden" />
          </label>
        </div>

        <button
          type="button"
          (click)="exportSetupJson()"
          class="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[var(--surface-hover)] border border-[var(--border)] text-[var(--foreground)] hover:border-[var(--accent)] text-sm font-medium transition-all cursor-pointer"
        >
          <span>📤 Xuất JSON</span>
        </button>
      </div>

      <!-- Status Notification -->
      <div
        *ngIf="statusMessage()"
        class="mb-6 p-4 rounded-xl text-sm font-mono whitespace-pre-line border transition-all"
        [ngClass]="statusMessage()?.startsWith('❌') ? 'bg-red-950/40 border-red-800/60 text-red-300' : 'bg-emerald-950/40 border-emerald-800/60 text-emerald-300'"
      >
        {{ statusMessage() }}
      </div>

      <!-- Form Container -->
      <form [formGroup]="form" (ngSubmit)="onSubmit()" class="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6 sm:p-8 space-y-6">
        <!-- Tên nhân vật -->
        <div>
          <label for="name" class="block text-sm font-medium mb-1.5 text-[var(--foreground)]">
            Tên nhân vật <span class="text-red-400">*</span>
          </label>
          <input
            id="name"
            type="text"
            formControlName="name"
            placeholder="Ví dụ: Lâm Hoài Phong, Vũ Quốc Trung..."
            class="w-full px-4 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)] text-sm"
          />
          <div *ngIf="form.get('name')?.touched && form.get('name')?.invalid" class="text-xs text-red-400 mt-1">
            Tên nhân vật phải từ 2 đến 60 ký tự.
          </div>
        </div>

        <!-- Tuổi & Nghề nghiệp -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label for="age" class="block text-sm font-medium mb-1.5 text-[var(--foreground)]">
              Tuổi (tùy chọn)
            </label>
            <input
              id="age"
              type="number"
              formControlName="age"
              placeholder="26"
              min="1"
              max="130"
              class="w-full px-4 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)] text-sm"
            />
          </div>

          <div>
            <label for="occupation" class="block text-sm font-medium mb-1.5 text-[var(--foreground)]">
              Nghề nghiệp <span class="text-red-400">*</span>
            </label>
            <input
              id="occupation"
              type="text"
              formControlName="occupation"
              placeholder="Lập trình viên, Bác sĩ, Quân nhân..."
              class="w-full px-4 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)] text-sm"
            />
            <div *ngIf="form.get('occupation')?.touched && form.get('occupation')?.invalid" class="text-xs text-red-400 mt-1">
              Vui lòng nhập nghề nghiệp.
            </div>
          </div>
        </div>

        <!-- Bối cảnh nhân vật -->
        <div>
          <label for="background" class="block text-sm font-medium mb-1.5 text-[var(--foreground)]">
            Bối cảnh nhân vật <span class="text-red-400">*</span>
          </label>
          <textarea
            id="background"
            rows="3"
            formControlName="background"
            placeholder="Mô tả hoàn cảnh sống, xuất thân đời thực, tính cách..."
            class="w-full px-4 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)] text-sm resize-y"
          ></textarea>
          <div *ngIf="form.get('background')?.touched && form.get('background')?.invalid" class="text-xs text-red-400 mt-1">
            Vui lòng nhập bối cảnh nhân vật.
          </div>
          <p class="text-xs text-[var(--muted)] mt-1.5">
            💡 Chỉ nêu thông tin đời thực hợp lý. Không nhận năng lực siêu nhiên, huyết thống đặc biệt hay quan hệ meta.
          </p>
        </div>

        <!-- Tài lẻ / Năng khiếu -->
        <div>
          <label for="humanTalents" class="block text-sm font-medium mb-1.5 text-[var(--foreground)]">
            Tài lẻ / Năng khiếu bẩm sinh (trong giới hạn người thường)
          </label>
          <textarea
            id="humanTalents"
            rows="2"
            formControlName="humanTalents"
            placeholder="Ví dụ: sơ cứu cơ bản, bơi lội, sửa điện gia dụng, quan sát tỉ mỉ..."
            class="w-full px-4 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)] text-sm resize-y"
          ></textarea>
        </div>

        <!-- Vật dụng cơ bản -->
        <div>
          <label for="basicItems" class="block text-sm font-medium mb-1.5 text-[var(--foreground)]">
            Vật dụng mang theo bên mình
          </label>
          <input
            id="basicItems"
            type="text"
            formControlName="basicItems"
            placeholder="Ví dụ: điện thoại, ví tiền, đèn pin nhỏ, bật lửa..."
            class="w-full px-4 py-2.5 rounded-xl border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)] text-sm"
          />
        </div>

        <!-- 18+ Switch Control -->
        <div class="flex items-center justify-between p-4 bg-[var(--surface-hover)] border border-[var(--border)] rounded-xl">
          <div>
            <label for="adultConfirmed" class="font-medium text-sm text-[var(--foreground)] block cursor-pointer">
              Có yếu tố 18+
            </label>
            <span class="text-xs text-[var(--muted)]">
              Cho phép miêu tả máu me và nội dung trưởng thành theo chính sách model.
            </span>
          </div>
          <label class="switch-control" for="adultConfirmed">
            <input id="adultConfirmed" type="checkbox" formControlName="adultConfirmed" />
            <span class="switch-slider"></span>
          </label>
        </div>

        <!-- Văn phong -->
        <div>
          <label class="block text-sm font-medium mb-2 text-[var(--foreground)]">
            Văn phong kể chuyện <span class="text-red-400">*</span>
          </label>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label
              class="flex items-center gap-3 p-3 rounded-xl border border-[var(--border)] bg-[var(--background)] hover:bg-[var(--surface-hover)] cursor-pointer text-sm"
              [ngClass]="{'border-[var(--accent)] ring-1 ring-[var(--accent)]': form.get('writingStyle')?.value === 'creative_free'}"
            >
              <input type="radio" value="creative_free" formControlName="writingStyle" class="text-[var(--accent)]" />
              <div>
                <strong class="block text-[var(--foreground)]">Sáng tạo tự do</strong>
                <span class="text-xs text-[var(--muted)]">Văn phong linh hoạt, giàu cảm xúc</span>
              </div>
            </label>

            <label
              class="flex items-center gap-3 p-3 rounded-xl border border-[var(--border)] bg-[var(--background)] hover:bg-[var(--surface-hover)] cursor-pointer text-sm"
              [ngClass]="{'border-[var(--accent)] ring-1 ring-[var(--accent)]': form.get('writingStyle')?.value === 'canon_strict'}"
            >
              <input type="radio" value="canon_strict" formControlName="writingStyle" class="text-[var(--accent)]" />
              <div>
                <strong class="block text-[var(--foreground)]">Bám sát cốt truyện</strong>
                <span class="text-xs text-[var(--muted)]">Nghiêm túc, bám sát canon phim</span>
              </div>
            </label>
          </div>
        </div>

        <!-- Submit Button -->
        <div class="pt-4 border-t border-[var(--border)] flex justify-end">
          <button
            type="submit"
            [disabled]="form.invalid || isSubmitting()"
            class="px-8 py-3.5 rounded-xl bg-[var(--accent)] text-white hover:opacity-90 font-medium text-base transition-all shadow-md cursor-pointer disabled:opacity-50"
          >
            <span *ngIf="!isSubmitting()">Khởi tạo thế giới ➜</span>
            <span *ngIf="isSubmitting()">⏳ Đang kết nối Chủ Thần...</span>
          </button>
        </div>
      </form>
    </div>
  `,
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
