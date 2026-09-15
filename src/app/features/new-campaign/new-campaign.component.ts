import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, Validators, AbstractControl } from '@angular/forms';
import { Router } from '@angular/router';
import { BackButtonComponent } from '../../components/back-button/back-button.component';
import { CharacterSetupFormComponent } from '../../components/character-setup-form/character-setup-form.component';
import { HostApiService } from '../../core/services/host-api.service';
import { HostPreferencesService } from '../../core/services/host-preferences.service';
import { StoryMemoryService } from '../../core/services/story-memory.service';
import { CharacterSetupFormValue } from '../../../types';
import { RagRetrievalService } from '../../core/ai/rag-retrieval.service';
import { validateOccupation, validateHumanTalents, validateItem } from '../../core/utils/character-validation.util';

@Component({
  selector: 'app-new-campaign',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, BackButtonComponent, CharacterSetupFormComponent],
  templateUrl: './new-campaign.component.html',
  styleUrl: './new-campaign.component.scss'
})
export class NewCampaignComponent implements OnInit {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private api = inject(HostApiService);
  private prefs = inject(HostPreferencesService);
  private storyMemory = inject(StoryMemoryService);
  private ragService = inject(RagRetrievalService);

  readonly isGenerating = signal(false);
  readonly isSubmitting = signal(false);
  readonly statusMessage = signal<string | null>(null);
  readonly popupMessage = signal<string | null>(null);

  form = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(60)]],
    age: [null as number | null, [Validators.min(1), Validators.max(130)]],
    occupation: ['', {
      validators: [Validators.required, (c: AbstractControl) => {
        const res = validateOccupation(c.value || '');
        return res.valid ? null : { invalidOccupation: res.reason };
      }],
      asyncValidators: [async (c: AbstractControl) => {
        const val = (c.value || '').trim();
        if (!val || val.length < 2) return null;
        const profile = this.prefs.getActiveProfile();
        if (!profile || !profile.apiKey) return null;
        try {
          const res = await this.api.validateOccupationAI(val, profile);
          return res.valid ? null : { invalidOccupation: res.reason };
        } catch {
          return null;
        }
      }],
      updateOn: 'blur'
    }],
    background: ['', Validators.required],
    bgOrigin: ['', Validators.required],
    bgPersonality: ['', Validators.required],
    bgTurningPoint: [''],
    humanTalents: ['', {
      validators: [(c: AbstractControl) => {
        const res = validateHumanTalents(c.value || '');
        return res.valid ? null : { invalidTalent: res.reason };
      }],
      asyncValidators: [async (c: AbstractControl) => {
        const val = (c.value || '').trim();
        if (!val || val.length < 3) return null;
        const profile = this.prefs.getActiveProfile();
        if (!profile || !profile.apiKey) return null;
        try {
          const res = await this.api.validateTalentAI(val, profile);
          return res.valid ? null : { invalidTalent: res.reason };
        } catch {
          return null;
        }
      }],
      updateOn: 'blur'
    }],
    basicItems: ['', {
      asyncValidators: [async (c: AbstractControl) => {
        const val = (c.value || '').trim();
        if (!val) return null;
        const profile = this.prefs.getActiveProfile();
        if (!profile || !profile.apiKey) return null;
        try {
          const items = val.split(',').map(x => x.trim()).filter(Boolean);
          for (const item of items) {
            const res = await this.api.validateItemAI(item, profile);
            if (!res.valid) {
              return { invalidItem: res.reason || `Vật phẩm "${item}" không hợp lệ.` };
            }
          }
          return null;
        } catch {
          return null;
        }
      }],
      updateOn: 'blur'
    }],
    adultConfirmed: [false],
    isHellMode: [false],
    writingStyle: ['creative_free', Validators.required],
  });


  ngOnInit() {
    // Sync sub-controls to main background control on value changes
    this.form.valueChanges.subscribe(() => {
      const origin = this.form.get('bgOrigin')?.value || '';
      const personality = this.form.get('bgPersonality')?.value || '';
      const turningPoint = this.form.get('bgTurningPoint')?.value || '';

      const combined = [
        origin ? `Xuất thân: ${origin}` : '',
        personality ? `Tính cách: ${personality}` : '',
        turningPoint ? `Bước ngoặt: ${turningPoint}` : ''
      ].filter(Boolean).join('\n\n');

      this.form.get('background')?.setValue(combined, { emitEvent: false });
    });

    // Watch background changes to split when loaded from outside
    this.form.get('background')?.valueChanges.subscribe(val => {
      const origin = this.form.get('bgOrigin')?.value || '';
      const personality = this.form.get('bgPersonality')?.value || '';
      if (!origin && !personality) {
        this.parseBackground(val || '');
      }
    });
  }

  parseBackground(fullBackground: string) {
    if (!fullBackground) {
      this.form.patchValue({ bgOrigin: '', bgPersonality: '', bgTurningPoint: '' }, { emitEvent: false });
      return;
    }

    let origin = '';
    let personality = '';
    let turningPoint = '';

    const sections = fullBackground.split('\n\n');
    for (const sec of sections) {
      if (sec.startsWith('Xuất thân:')) {
        origin = sec.replace('Xuất thân:', '').trim();
      } else if (sec.startsWith('Tính cách:')) {
        personality = sec.replace('Tính cách:', '').trim();
      } else if (sec.startsWith('Bước ngoặt:')) {
        turningPoint = sec.replace('Bước ngoặt:', '').trim();
      } else {
        if (!origin) {
          origin = sec.trim();
        } else if (!personality) {
          personality = sec.trim();
        } else {
          turningPoint = (turningPoint ? turningPoint + '\n\n' : '') + sec.trim();
        }
      }
    }

    this.form.patchValue({
      bgOrigin: origin,
      bgPersonality: personality || 'Bình thường',
      bgTurningPoint: turningPoint
    }, { emitEvent: false });
  }

  validateOccupation(occupation: string): { valid: boolean; reason?: string } {
    return validateOccupation(occupation);
  }

  validateHumanTalents(talents: string): { valid: boolean; reason?: string } {
    return validateHumanTalents(talents);
  }



  showPopup(message: string) {
    this.popupMessage.set(message);
  }

  closePopup() {
    this.popupMessage.set(null);
  }

  async generateByAi() {
    this.isGenerating.set(true);
    this.form.disable();
    this.statusMessage.set('⏳ Đang tạo hồ sơ nhân vật ngẫu nhiên...');
    try {
      const activeProfile = this.prefs.getActiveProfile();
      const generated = await this.api.generateCharacter(activeProfile);

      this.form.patchValue({
        name: generated.name || this.form.value.name,
        age: generated.age || this.form.value.age,
        occupation: generated.occupation || this.form.value.occupation,
        bgOrigin: generated.bgOrigin || this.form.value.bgOrigin,
        bgPersonality: generated.bgPersonality || this.form.value.bgPersonality,
        bgTurningPoint: generated.bgTurningPoint || this.form.value.bgTurningPoint,
        humanTalents: generated.humanTalents || this.form.value.humanTalents,
        basicItems: generated.basicItems || this.form.value.basicItems,
      });

      this.statusMessage.set(null);
    } catch (err: any) {
      console.error('Lỗi kỹ thuật khi sinh nhân vật bằng AI:', err);
      this.statusMessage.set(null);
      let errorMsg = err.message || 'Lỗi không xác định.';
      if (err.error && err.error.error) {
        errorMsg = err.error.error;
      } else if (err.error && err.error.publicMessage) {
        errorMsg = err.error.publicMessage;
      } else if (err.name === 'HttpErrorResponse') {
        errorMsg = 'Lỗi kết nối API sinh nhân vật.';
      }
      this.showPopup(`❌ Không thể tạo tự động:\n\n${errorMsg}`);
    } finally {
      this.form.enable();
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
        if (!content || typeof content !== 'string' || content.trim() === 'undefined' || content.trim() === 'null') {
          this.showPopup('❌ File JSON không có nội dung hợp lệ.');
          return;
        }
        const parsed = JSON.parse(content);

        if (!parsed || parsed.format !== 'infinite-terror-character-setup') {
          this.showPopup('❌ File JSON không đúng định dạng Character Setup.');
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
          isHellMode: pref.isHellMode || false,
          writingStyle: pref.writingStyle || 'creative_free',
        });
      } catch (err: any) {
        console.error('Lỗi khi phân tích cú pháp Character Setup JSON:', err);
        this.showPopup('❌ Không thể đọc file JSON.');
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
        isHellMode: raw.isHellMode || false,
      },
    };

    const blob = new Blob([JSON.stringify(setupData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `infinite-terror-character-setup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  async onSubmit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();

      const occError = this.form.get('occupation')?.getError('invalidOccupation');
      if (occError) {
        this.showPopup(`❌ Nghề nghiệp không hợp lệ!\n\n${occError}\n\nCách sửa: Chỉ chọn nghề nghiệp đời thường thực tế (ví dụ: Lập trình viên, Bác sĩ, Quân nhân, Giáo viên, Học sinh, Đầu bếp...).`);
        return;
      }

      const talentError = this.form.get('humanTalents')?.getError('invalidTalent');
      if (talentError) {
        this.showPopup(`❌ Tài lẻ / Năng khiếu không hợp lệ!\n\n${talentError}\n\nCách sửa: Chỉ ghi nhận kỹ năng đời thường (ví dụ: Bơi lội, Sơ cứu cơ bản, Phản xạ nhanh, Sửa chữa điện, Bình tĩnh dưới áp lực...).`);
        return;
      }

      this.showPopup('❌ Vui lòng điền đầy đủ các thông tin bắt buộc.');
      return;
    }

    this.isSubmitting.set(true);
    const formValue = this.form.getRawValue() as CharacterSetupFormValue;
    this.form.disable();
    this.statusMessage.set('⏳ Đang khởi tạo thế giới Chủ Thần...');

    const profile = this.prefs.getActiveProfile();

    try {
      let result;
      try {
        result = await this.api.initializeCampaign(formValue, profile);
      } catch (innerErr: any) {
        const isQuota = innerErr.status === 429 || innerErr.error?.kind === 'quota_exceeded' || innerErr.error?.publicMessage?.includes('local embedding') || innerErr.message?.includes('429');
        if (isQuota) {
          console.log('[NewCampaignComponent] Remote embedding failed due to rate limits/quota. Initiating local fallback...');
          this.statusMessage.set('⏳ Hệ thống từ xa quá tải. Đang tạo vector embedding cục bộ trực tiếp trên thiết bị (Web Worker)...');
          
          // 1. Ensure docs are loaded
          await this.ragService.initializeFromDocs();
          
          // 2. Perform local client-side retrieval
          const clientRagResult = await this.ragService.retrieveGenesisContextLocal(formValue, formValue.isHellMode, formValue.writingStyle);
          console.log('[NewCampaignComponent] Local embedding generation and retrieval completed successfully:', clientRagResult);
          
          this.statusMessage.set('⏳ Gửi dữ liệu RAG cục bộ lên máy chủ để mô phỏng thế giới...');
          // 3. Retry initializeCampaign with clientRagResult!
          result = await this.api.initializeCampaign(formValue, profile, clientRagResult);
        } else {
          throw innerErr;
        }
      }

      if (result.kind === 'invalid') {
        this.statusMessage.set(null);
        this.showPopup(`❌ [PROMPT KHÔNG HỢP LỆ]\n\nLý do: ${result.reason}\n\nCách sửa: ${result.correction}`);
        return;
      }

      if (result.kind === 'success' && result.campaign) {
        this.statusMessage.set(null);
        this.storyMemory.saveCampaign(result.campaign);
        this.router.navigate(['/play', result.campaign.id]);
        return;
      }

      this.statusMessage.set(null);
      this.showPopup('❌ Khởi tạo thất bại, vui lòng thử lại.');
    } catch (err: any) {
      console.error('Lỗi kỹ thuật khi kết nối hoặc khởi tạo thế giới Chủ Thần:', err);
      this.statusMessage.set(null);
      
      let errorMsg = 'Lỗi không xác định.';
      if (err.error && typeof err.error === 'object') {
        if (err.error.kind === 'invalid') {
          errorMsg = `${err.error.reason || ''}\n${err.error.correction ? 'Cách sửa: ' + err.error.correction : ''}`.trim();
        } else if (err.error.publicMessage) {
          errorMsg = err.error.publicMessage;
        } else if (typeof err.error.error === 'string') {
          errorMsg = err.error.error;
        } else if (err.error.message) {
          errorMsg = err.error.message;
        }
      } else if (typeof err.error === 'string' && err.error.trim()) {
        errorMsg = err.error;
      } else if (err.message) {
        errorMsg = err.message;
      }
      
      this.showPopup(`❌ Lỗi khởi tạo:\n\n${errorMsg}`);
    } finally {
      this.form.enable();
      this.isSubmitting.set(false);
    }
  }
}
