import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, Validators, AbstractControl } from '@angular/forms';
import { Router } from '@angular/router';
import { BackButtonComponent } from '../../components/back-button/back-button.component';
import { CharacterSetupFormComponent } from '../../components/character-setup-form/character-setup-form.component';
import { StoryMemoryService } from '../../core/services/story-memory.service';
import { HostApiService } from '../../core/services/host-api.service';
import { HostPreferencesService } from '../../core/services/host-preferences.service';
import { CharacterSetupFormValue } from '../../../types';
import { NPCModel, NPCUtil, NpcStatus } from '../../core/models/NPC';
import { validateOccupation, validateHumanTalents } from '../../core/utils/character-validation.util';

export interface TeammateSetupItem {
  npcName: string;
  archetype: string;
  description: string;
  affection: number;
  trust: number;
  respect: number;
  skills: string;
  equipment: string;
  status: NpcStatus;
}

@Component({
  selector: 'app-god-space',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, BackButtonComponent, CharacterSetupFormComponent],
  templateUrl: './god-space.component.html',
  styleUrl: './god-space.component.scss'
})
export class GodSpaceComponent {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private storyMemory = inject(StoryMemoryService);
  private api = inject(HostApiService);
  private prefs = inject(HostPreferencesService);

  readonly isGenerating = signal(false);

  // Character Setup Form
  form = this.fb.group({
    name: ['Chu Hiên', [Validators.required, Validators.minLength(2), Validators.maxLength(60)]],
    age: [26, [Validators.min(1), Validators.max(130)]],
    occupation: ['Sinh viên CNTT / Trí thức', {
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
    bgOrigin: ['Gia đình trí thức, sinh ra và lớn lên ở đô thị.', Validators.required],
    bgPersonality: ['Bình tĩnh, nhạy bén, thích phân tích logic.', Validators.required],
    bgTurningPoint: ['Vô tình nhấp vào popup "Bạn có muốn hiểu được ý nghĩa của cuộc sống?" trên máy tính.'],
    humanTalents: ['Lập trình, Tư duy phân tích, Sơ cứu cơ bản', {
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
    basicItems: ['Điện thoại di động, Bật lửa, Dao xếp mini, Kính cận', {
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
  });

  // Assets
  rewardPoints = signal(50000);
  sidePlotF = signal(0);
  sidePlotD = signal(5);
  sidePlotC = signal(3);
  sidePlotB = signal(2);
  sidePlotA = signal(1);
  sidePlotS = signal(1);
  sidePlotSS = signal(0);
  sidePlotSSS = signal(0);

  // Teammate list (max 20)
  teammates = signal<TeammateSetupItem[]>([]);

  readonly maxTeammates = 20;
  popupMessage = signal<string | null>(null);

  addTeammate() {
    if (this.teammates().length >= this.maxTeammates) {
      this.showPopup(`⚠️ Tối đa chỉ được thêm ${this.maxTeammates} đồng đội.`);
      return;
    }

    const count = this.teammates().length + 1;
    this.teammates.update((list) => [
      ...list,
      {
        npcName: `Đồng đội ${count}`,
        archetype: 'Tân binh sinh tồn',
        description: 'Đồng đội mới gia nhập đội hình thử nghiệm.',
        affection: 50,
        trust: 50,
        respect: 50,
        skills: 'Thể lực cơ bản',
        equipment: 'Túi đồ cá nhân',
        status: 'active',
      },
    ]);
  }

  addPresetTeammate(presetType: 'doctor' | 'sniper' | 'hacker' | 'veteran' | 'scout') {
    if (this.teammates().length >= this.maxTeammates) {
      this.showPopup(`⚠️ Tối đa chỉ được thêm ${this.maxTeammates} đồng đội.`);
      return;
    }

    const presets: Record<string, TeammateSetupItem> = {
      doctor: {
        npcName: 'Bác sĩ Lâm',
        archetype: 'Bác sĩ chiến trường',
        description: 'Chuyên gia y tế điềm tĩnh, giỏi cấp cứu và khâu vết thương khẩn cấp.',
        affection: 60,
        trust: 65,
        respect: 70,
        skills: 'Giải phẫu, Cấp cứu chiến trường, Chẩn đoán y học',
        equipment: 'Bộ dụng cụ phẫu thuật dã chiến, Thuốc kháng sinh, Băng gạc',
        status: 'active',
      },
      sniper: {
        npcName: 'Xạ thủ Triệu',
        archetype: 'Thiện xạ bắn xa',
        description: 'Cựu lính bắn tỉa có tầm nhìn xa và phản xạ cực nhanh.',
        affection: 55,
        trust: 70,
        respect: 65,
        skills: 'Bắn tỉa cự ly xa, Ngụy trang, Trinh sát địa hình',
        equipment: 'Súng ngắm Remington, Ống nhòm hồng ngoại, Dao găm',
        status: 'active',
      },
      hacker: {
        npcName: 'Hacker Vũ',
        archetype: 'Kỹ sư CNTT / Bẫy điện tử',
        description: 'Thiên tài máy tính có khả năng xâm nhập hệ thống và bẻ khóa cơ khí.',
        affection: 50,
        trust: 60,
        respect: 60,
        skills: 'Lập trình, Bẻ khóa mạng, Vận hành máy móc, Chế tạo bẫy',
        equipment: 'Laptop chuyên dụng, Bộ công cụ bẻ khóa ổ khóa & điện tử',
        status: 'active',
      },
      veteran: {
        npcName: 'Đại Tráng',
        archetype: 'Cựu binh tiên phong / Đột kích',
        description: 'Chiến sĩ lực lượng đặc nhiệm lực lưỡng, chuyên che chắn và càn quét.',
        affection: 65,
        trust: 80,
        respect: 75,
        skills: 'Sử dụng vũ khí hạng nặng, Cận chiến thể lực, Chịu đòn',
        equipment: 'Súng tiểu liên MP5, Áo giáp chống đạn, Khiên cảnh sát',
        status: 'active',
      },
      scout: {
        npcName: 'Mục Lâm',
        archetype: 'Trinh sát / Di chuyển nhanh',
        description: 'Thành viên linh hoạt, di chuyển không tiếng động và phát hiện mối nguy hiểm sớm.',
        affection: 55,
        trust: 60,
        respect: 55,
        skills: 'Di chuyển âm thầm, Parkour, Tránh né bẫy, Cảnh giới',
        equipment: 'Móc dây trèo tường, Dao găm nhỏ, Bộ đàm',
        status: 'active',
      },
    };

    const preset = presets[presetType];
    if (preset) {
      this.teammates.update((list) => [...list, { ...preset }]);
    }
  }

  removeTeammate(index: number) {
    this.teammates.update((list) => list.filter((_, i) => i !== index));
  }

  showPopup(msg: string) {
    this.popupMessage.set(msg);
  }

  closePopup() {
    this.popupMessage.set(null);
  }

  async enterGodSpaceCampaign() {
    this.form.markAllAsTouched();

    if (this.form.invalid) {
      if (this.form.pending) {
        this.showPopup('❌ Đang kiểm tra tính hợp lệ của dữ liệu với Chủ Thần, vui lòng đợi...');
      } else {
        this.showPopup('❌ Vui lòng kiểm tra lại thông tin hồ sơ nhân vật.');
      }
      return;
    }

    if (this.isGenerating()) return;
    this.isGenerating.set(true);

    try {
      const formValue = this.form.value;
      const character: Partial<CharacterSetupFormValue> = {
        name: formValue.name || '',
        age: formValue.age || 26,
        occupation: formValue.occupation || '',
        bgOrigin: formValue.bgOrigin || '',
        bgPersonality: formValue.bgPersonality || '',
        bgTurningPoint: formValue.bgTurningPoint || '',
        humanTalents: formValue.humanTalents || '',
        basicItems: formValue.basicItems || '',
      };

      const sideplotDetails = {
        F: Math.max(0, Number(this.sidePlotF()) || 0),
        D: Math.max(0, Number(this.sidePlotD()) || 0),
        C: Math.max(0, Number(this.sidePlotC()) || 0),
        B: Math.max(0, Number(this.sidePlotB()) || 0),
        A: Math.max(0, Number(this.sidePlotA()) || 0),
        S: Math.max(0, Number(this.sidePlotS()) || 0),
        SS: Math.max(0, Number(this.sidePlotSS()) || 0),
        SSS: Math.max(0, Number(this.sidePlotSSS()) || 0),
      };

      const profile = this.prefs.getActiveProfile();
      const res = await this.api.initializeGodSpace(
        character,
        Math.max(0, Number(this.rewardPoints()) || 0),
        sideplotDetails,
        this.teammates(),
        profile
      );

      if (res && res.kind === 'success' && res.campaign) {
        this.storyMemory.saveCampaign(res.campaign);
        this.router.navigate(['/play', res.campaign.id]);
      } else {
        this.showPopup(`❌ Khởi tạo thất bại: ${res?.publicMessage || 'Lỗi không xác định.'}`);
      }
    } catch (err: any) {
      console.error('[GodSpace] Error initializing campaign:', err);
      this.showPopup(`❌ Lỗi khởi tạo chiến dịch: ${err?.message || 'Không thể kết nối máy chủ.'}`);
    } finally {
      this.isGenerating.set(false);
    }
  }
}
