import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, Validators, AbstractControl } from '@angular/forms';
import { Router } from '@angular/router';
import { BackButtonComponent } from '../../components/back-button/back-button.component';
import { CharacterSetupFormComponent } from '../../components/character-setup-form/character-setup-form.component';
import { HostApiService } from '../../core/services/host-api.service';
import { HostPreferencesService } from '../../core/services/host-preferences.service';
import { StoryMemoryService } from '../../core/services/story-memory.service';
import { CharacterSetupFormValue, ConfirmedMovieWorld } from '../../../types';
import { RagRetrievalService } from '../../core/ai/rag-retrieval.service';
import { validateOccupation, validateHumanTalents } from '../../core/utils/character-validation.util';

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
  readonly isValidatingWorld = signal(false);
  readonly confirmedMovieWorld = signal<ConfirmedMovieWorld | null>(null);
  readonly pendingWorldConfirmation = signal<ConfirmedMovieWorld | null>(null);
  readonly worldValidationError = signal<string | null>(null);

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
    customWorldEnabled: [false],
    customWorldName: [''],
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

    // Clear stale confirmedMovieWorld if the user edits the movie name after confirmation
    this.form.get('customWorldName')?.valueChanges.subscribe(val => {
      const confirmed = this.confirmedMovieWorld();
      if (confirmed && String(val || '').trim() !== confirmed.query) {
        this.confirmedMovieWorld.set(null);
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

  async validateCustomWorld() {
    const rawName = String(this.form.get('customWorldName')?.value || '').trim();
    if (!rawName || rawName.length < 2) {
      this.worldValidationError.set('Vui lòng nhập tên thế giới phim hoặc tác phẩm trước khi kiểm tra (tối thiểu 2 ký tự).');
      return;
    }
    if (this.isValidatingWorld()) return;

    this.isValidatingWorld.set(true);
    this.worldValidationError.set(null);
    this.pendingWorldConfirmation.set(null);

    try {
      const profile = this.prefs.getActiveProfile();
      const res = await this.api.validateMovieWorldAI(rawName, profile);

      if (!res || !res.valid || !res.title) {
        this.confirmedMovieWorld.set(null);
        this.worldValidationError.set(
          res?.reason ||
          `"${rawName}" không phải là thế giới phim hợp lệ theo chuẩn tài liệu /docs.`
        );
        return;
      }

      const candidate: ConfirmedMovieWorld = {
        query: rawName,
        title: res.title,
        vietnameseTitle: res.vietnameseTitle,
        releaseYear: Number(res.releaseYear) || new Date().getFullYear(),
        genre: res.genre || 'Sinh tồn kịch tính',
        description: res.description || `Thế giới của tác phẩm ${res.title}.`,
        continuityNote: res.continuityNote,
        entryLocation: res.entryLocation,
        timelinePosition: res.timelinePosition,
        coreHazard: res.coreHazard,
        threatTier: res.threatTier,
        confirmedAt: new Date().toISOString(),
      };

      this.pendingWorldConfirmation.set(candidate);
    } catch (err: any) {
      this.confirmedMovieWorld.set(null);
      this.worldValidationError.set(err?.message || 'Lỗi kết nối khi kiểm tra thế giới phim. Vui lòng thử lại.');
    } finally {
      this.isValidatingWorld.set(false);
    }
  }

  confirmSelectedWorld() {
    const pending = this.pendingWorldConfirmation();
    if (!pending) return;
    this.confirmedMovieWorld.set(pending);
    this.form.get('customWorldName')?.setValue(pending.query, { emitEvent: false });
    this.pendingWorldConfirmation.set(null);
  }

  cancelPendingWorldConfirmation() {
    this.pendingWorldConfirmation.set(null);
  }

  closeWorldValidationError() {
    this.worldValidationError.set(null);
  }

  clearConfirmedMovieWorld() {
    this.confirmedMovieWorld.set(null);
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
          customWorldEnabled: Boolean(pref.customWorldEnabled && pref.selectedMovieWorld?.title),
          customWorldName: pref.selectedMovieWorld?.query || pref.selectedMovieWorld?.title || '',
          writingStyle: pref.writingStyle || 'creative_free',
        });
        if (pref.customWorldEnabled && pref.selectedMovieWorld?.title) {
          this.confirmedMovieWorld.set(pref.selectedMovieWorld);
        } else {
          this.confirmedMovieWorld.set(null);
        }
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
    const confirmedWorld = raw.customWorldEnabled ? this.confirmedMovieWorld() : null;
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
        customWorldEnabled: Boolean(raw.customWorldEnabled && confirmedWorld),
        selectedMovieWorld: confirmedWorld || undefined,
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

    const isCustomWorld = Boolean(this.form.get('customWorldEnabled')?.value);
    const selectedWorld = isCustomWorld ? this.confirmedMovieWorld() : null;
    if (isCustomWorld && !selectedWorld) {
      this.worldValidationError.set('Bạn đã bật tùy chọn tự chọn thế giới phim khởi đầu. Vui lòng nhập tên thế giới, nhấn "Kiểm tra" và xác nhận trước khi bắt đầu chiến dịch.');
      return;
    }

    this.isSubmitting.set(true);
    const rawFormValue = this.form.getRawValue();
    const formValue: CharacterSetupFormValue = {
      ...(rawFormValue as unknown as CharacterSetupFormValue),
      selectedMovieWorld: selectedWorld,
    };
    this.form.disable();
    this.statusMessage.set(
      selectedWorld
        ? `⏳ Đang nạp tri thức thế giới "${selectedWorld.title} (${selectedWorld.releaseYear})" vào bộ nhớ RAG & khởi tạo Chủ Thần...`
        : '⏳ Đang khởi tạo thế giới Chủ Thần...'
    );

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
        if (Array.isArray(result.campaign.worldRagChunks) && result.campaign.worldRagChunks.length > 0) {
          this.ragService.registerCampaignChunks(result.campaign.worldRagChunks);
        }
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
