import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, Validators, AbstractControl } from '@angular/forms';
import { Router } from '@angular/router';
import { BackButtonComponent } from '../../components/back-button/back-button.component';
import { HostApiService } from '../../core/services/host-api.service';
import { HostPreferencesService } from '../../core/services/host-preferences.service';
import { StoryMemoryService } from '../../core/services/story-memory.service';
import { CharacterSetupFormValue } from '../../../types';
import { RagRetrievalService } from '../../core/ai/rag-retrieval.service';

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
  private ragService = inject(RagRetrievalService);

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
    occupation: ['', [Validators.required, (c: AbstractControl) => {
      const res = this.validateOccupation(c.value || '');
      return res.valid ? null : { invalidOccupation: res.reason };
    }]],
    background: ['', Validators.required],
    bgOrigin: ['', Validators.required],
    bgPersonality: ['', Validators.required],
    bgTurningPoint: [''],
    humanTalents: ['', {
      validators: [(c: AbstractControl) => {
        const res = this.validateHumanTalents(c.value || '');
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
    basicItems: [''],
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

  validateOccupation(occupation: string): { valid: boolean; reason?: string } {
    const occTrimmed = (occupation || '').trim();
    if (!occTrimmed) {
      return { valid: true }; // Handled by 'required' validator
    }
    if (occTrimmed.length < 2) {
      return { valid: false, reason: 'Nghề nghiệp phải có ít nhất 2 ký tự.' };
    }

    const occLower = occTrimmed.toLowerCase();

    // Supernatural, mythical, or fictional entities
    const supernaturalKeywords = [
      'pháp sư', 'phù thủy', 'tu tiên', 'tu sĩ', 'thần tiên', 'thánh nữ', 'thần chết',
      'ma vương', 'quỷ vương', 'ma cà rồng', 'người sói', 'thầy pháp', 'đại đế', 'chủ thần',
      'thần thánh', 'tiên nhân', 'vô địch', 'thầy cúng', 'thần thông', 'nguyệt thần'
    ];

    for (const kw of supernaturalKeywords) {
      if (occLower.includes(kw)) {
        return {
          valid: false,
          reason: `Nghề nghiệp chứa yếu tố siêu nhiên hoặc hư cấu ("${kw}") không thuộc giới hạn con người đời thường.`
        };
      }
    }

    // Superhero, pop culture, sci-fi
    const superheroKeywords = [
      'siêu nhân', 'người nhện', 'spider-man', 'spiderman', 'batman', 'superman',
      'iron man', 'captain america', 'thor', 'cyborg', 'robot', 'người ngoài hành tinh',
      'alien', 'mutant', 'x-man', 'god', 'hệ thống'
    ];

    for (const kw of superheroKeywords) {
      if (occLower.includes(kw)) {
        return {
          valid: false,
          reason: `Nghề nghiệp chứa danh xưng viễn tưởng hoặc siêu anh hùng ("${kw}") không hợp lệ.`
        };
      }
    }

    // Overpowered godlike/unrealistic titles
    const godlikeKeywords = [
      'chúa tể', 'sát thủ xuyên không', 'thần chém gió', 'bá chủ', 'đế vương', 'đại vương',
      'trùm vũ trụ', 'vô địch thiên hạ'
    ];

    for (const kw of godlikeKeywords) {
      if (occLower.includes(kw)) {
        return {
          valid: false,
          reason: `Nghề nghiệp chứa danh xưng phi thực tế ("${kw}") không hợp lệ.`
        };
      }
    }

    return { valid: true };
  }

  validateHumanTalents(talents: string): { valid: boolean; reason?: string } {
    const talentTrimmed = (talents || '').trim();
    if (!talentTrimmed) {
      return { valid: true }; // Talent is optional
    }

    if (talentTrimmed.length > 300) {
      return { valid: false, reason: 'Tài lẻ / Năng khiếu không được vượt quá 300 ký tự.' };
    }

    const talentLower = talentTrimmed.toLowerCase();

    // Supernatural powers, magic, sci-fi superpowers
    const illegalPowers = [
      'phép thuật', 'ma pháp', 'ma thuật', 'nội lực', 'tu tiên', 'bất tử', 'toàn năng',
      'phun lửa', 'bắn tia', 'laser', 'plasma', 'bay', 'lượn', 'lơ lửng', 'không trung', 'trên trời', 'tàng hình', 'đọc suy nghĩ', 'đọc tâm trí',
      'thôi miên điều khiển', 'di chuyển tức thời', 'xuyên tường', 'điều khiển thời gian',
      'biến hình', 'thấu thị', 'thiên nhãn', 'chữa lành mọi', 'hồi máu', 'pháp bảo', 'hệ thống',
      'siêu năng lực', 'sức mạnh thần', 'bất hoại', 'phân thân', 'huyết thống', 'mangekyou',
      'sharingan', 'death note', 'teleport', 'telekinesis', 'spider-man', 'superman',
      'iron man', 'batman', 'triệu hồi', 'ngoài hành tinh', 'vũ trụ'
    ];

    for (const kw of illegalPowers) {
      if (talentLower.includes(kw)) {
        return {
          valid: false,
          reason: `Tài lẻ chứa năng lực siêu nhiên, ma thuật hoặc sức mạnh phi thực tế ("${kw}") không thuộc giới hạn con người đời thường.`
        };
      }
    }

    return { valid: true };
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
