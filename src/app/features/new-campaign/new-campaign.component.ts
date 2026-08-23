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
  readonly popupMessage = signal<string | null>(null);

  readonly itemList = signal<string[]>([]);
  readonly showAddInput = signal(false);
  readonly newItemName = signal('');

  form = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(60)]],
    age: [26, [Validators.min(1), Validators.max(130)]],
    occupation: ['', Validators.required],
    background: ['', Validators.required],
    bgOrigin: ['', Validators.required],
    bgPersonality: ['', Validators.required],
    bgTurningPoint: [''],
    humanTalents: [''],
    basicItems: [''],
    adultConfirmed: [false],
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

    // Watch basicItems to sync with the interactive itemList signal
    this.form.get('basicItems')?.valueChanges.subscribe(val => {
      const items = (val || '').split(',').map(s => s.trim()).filter(Boolean);
      if (JSON.stringify(items.slice(0, 5)) !== JSON.stringify(this.itemList())) {
        this.itemList.set(items.slice(0, 5));
      }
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

  validateItem(name: string): { valid: boolean; reason?: string } {
    const itemLower = name.toLowerCase();

    // Check against official server illegal keywords
    const illegalServerKeywords = [
      'kiếm có linh hồn', 'nhẫn không gian', 'pháp bảo', 'linh đan', 'ma thuật',
      'súng laser', 'súng plasma', 'bình máu', 'ma pháp', 'thần dược', 'gậy phép', 'bí kíp'
    ];

    for (const kw of illegalServerKeywords) {
      if (itemLower.includes(kw)) {
        return {
          valid: false,
          reason: `Vật phẩm chứa từ khóa siêu nhiên "${kw}" không được phép mang theo.`
        };
      }
    }

    // Additional magical, mythical, and superhuman items
    const magicalKeywords = [
      'phép thuật', 'ma pháp', 'ma thuật', 'thần thánh', 'vô địch', 'huyền bí', 'bất tử',
      'linh hồn', 'huyết thống', 'tiên đan', 'linh đơn', 'bí kíp', 'pháp bảo', 'bùa hộ mệnh',
      'gậy phép', 'đũa phép', 'chén thánh', 'vương miện', 'đá vô cực', 'nhẫn ma thuật',
      'excalibur', 'mjolnir', 'găng tay vô cực', 'chấn thiên'
    ];

    for (const kw of magicalKeywords) {
      if (itemLower.includes(kw)) {
        return {
          valid: false,
          reason: `Vật phẩm mang thuộc tính siêu nhiên, phép thuật hoặc thần thoại ("${kw}") không hợp lệ.`
        };
      }
    }

    // Highly futuristic, sci-fi, and empowered tech
    const futuristicKeywords = [
      'laser', 'plasma', 'lightsaber', 'kiếm ánh sáng', 'giáp nano', 'nanotech',
      'cổng dịch chuyển', 'súng điện từ', 'súng năng lượng',
      'omnitrix', 'tesseract', 'gundam', 'iron man', 'death note', 'mangekyou',
      'sharingan', 'vật thể ngoài hành tinh', 'alien tech', 'phi thuyền', 'ufo'
    ];

    for (const kw of futuristicKeywords) {
      if (itemLower.includes(kw)) {
        return {
          valid: false,
          reason: `Vật phẩm thuộc công nghệ viễn tưởng cao cấp hoặc vũ khí năng lượng tương lai ("${kw}") không hợp lệ.`
        };
      }
    }

    // Overpowered military-grade weaponry, bombs, or large explosives
    const militaryKeywords = [
      'lựu đạn', 'thuốc nổ', 'tnt', 'c4', 'bazooka', 'pháo', 'tên lửa', 'bom', 'súng chống tăng',
      'mìn', 'súng đại liên', 'súng máy', 'vũ khí hạt nhân'
    ];

    for (const kw of militaryKeywords) {
      if (itemLower.includes(kw)) {
        return {
          valid: false,
          reason: `Vật phẩm là vũ khí quân dụng hạng nặng hoặc chất nổ sát thương diện rộng ("${kw}") không được phép.`
        };
      }
    }

    // Unrealistic large-scale property / vehicles
    const unrealisticKeywords = [
      'xe tăng', 'máy bay', 'tau chien', 'tàu chiến', 'ô tô', 'xe máy', 'nhà cửa', 'biệt thự'
    ];

    for (const kw of unrealisticKeywords) {
      if (itemLower === kw || itemLower.includes(' ' + kw) || itemLower.includes(kw + ' ')) {
        return {
          valid: false,
          reason: `Không thể mang theo tài sản lớn hoặc phương tiện giao thông hạng nặng ("${kw}") bên mình.`
        };
      }
    }

    return { valid: true };
  }

  readonly isValidatingItem = signal(false);

  async addItem() {
    const name = this.newItemName().trim();
    if (!name) return;
    const current = this.itemList();
    if (current.length >= 5) {
      this.showPopup('⚠️ Bạn chỉ được mang tối đa 5 vật dụng.');
      return;
    }
    if (current.includes(name)) {
      this.showPopup('⚠️ Vật dụng này đã tồn tại.');
      return;
    }

    const validation = this.validateItem(name);
    if (!validation.valid) {
      this.showPopup(`❌ Vật dụng không hợp lệ!\n\n${validation.reason}\n\nCách sửa: Chỉ ghi nhận các vật phẩm đời thường, thực tế (ví dụ: bật lửa, ví tiền, điện thoại, dao xếp nhỏ...).`);
      return;
    }

    // Dynamic AI validation if provider profile is configured and ready
    const profile = this.prefs.getActiveProfile();
    const hasKey = !!profile && !!profile.apiKey && profile.apiKey.trim().length > 0;

    if (hasKey && profile) {
      this.isValidatingItem.set(true);
      try {
        const aiValidation = await this.api.validateItemAI(name, profile);
        if (aiValidation && aiValidation.valid === false) {
          this.showPopup(`❌ Vật dụng không hợp lệ (Phát hiện bởi AI Game Master)!\n\n${aiValidation.reason || 'Vật phẩm mang yếu tố siêu nhiên hoặc không thực tế.'}\n\nCách sửa: Chỉ ghi nhận các vật phẩm đời thường, thực tế (ví dụ: bật lửa, ví tiền, điện thoại, dao xếp nhỏ...).`);
          this.isValidatingItem.set(false);
          return;
        }
      } catch (err) {
        this.showPopup("❌ Lỗi kiểm tra vật phẩm bằng AI. Vui lòng thử lại sau.");
        this.isValidatingItem.set(false);
        return;
      } finally {
        this.isValidatingItem.set(false);
      }
    }

    const updated = [...current, name];
    this.itemList.set(updated);
    this.form.get('basicItems')?.setValue(updated.join(', '), { emitEvent: false });
    this.newItemName.set('');
    this.showAddInput.set(false);
  }

  removeItem(index: number) {
    const current = this.itemList();
    const updated = current.filter((_, i) => i !== index);
    this.itemList.set(updated);
    this.form.get('basicItems')?.setValue(updated.join(', '), { emitEvent: false });
  }

  toggleAddInput() {
    if (this.itemList().length >= 5) {
      this.showPopup('⚠️ Bạn chỉ được mang tối đa 5 vật dụng.');
      return;
    }
    this.showAddInput.set(!this.showAddInput());
    if (this.showAddInput()) {
      this.newItemName.set('');
    }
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
      this.showPopup('✨ Đã sinh hồ sơ nhân vật hợp lệ.');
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
        const parsed = JSON.parse(content);

        if (parsed.format !== 'infinite-terror-character-setup') {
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
          writingStyle: pref.writingStyle || 'creative_free',
        });

        this.showPopup('📥 Đã nhập Character Setup JSON thành công.');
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
    this.showPopup('📤 Đã xuất Character Setup JSON thành công.');
  }

  async onSubmit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.showPopup('❌ Vui lòng điền đầy đủ các thông tin bắt buộc.');
      return;
    }

    this.isSubmitting.set(true);
    const formValue = this.form.getRawValue() as CharacterSetupFormValue;
    this.form.disable();
    this.statusMessage.set('⏳ Đang khởi tạo thế giới Chủ Thần...');

    const profile = this.prefs.getActiveProfile();

    try {
      const result = await this.api.initializeCampaign(formValue, profile);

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
      if (err.error) {
        if (err.error.kind === 'invalid') {
          errorMsg = `${err.error.reason || ''}\n${err.error.correction ? 'Cách sửa: ' + err.error.correction : ''}`.trim();
        } else if (err.error.publicMessage) {
          errorMsg = err.error.publicMessage;
        } else if (err.error.error) {
          errorMsg = err.error.error;
        }
      } else if (err.message) {
        errorMsg = 'Lỗi kết nối máy chủ hoặc API, vui lòng xem log trong DevTools Console.';
      }
      
      this.showPopup(`❌ Lỗi khởi tạo:\n\n${errorMsg}`);
    } finally {
      this.form.enable();
      this.isSubmitting.set(false);
    }
  }
}
