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
  readonly isRandomizing = signal(false);

  // Character Setup Form
  form = this.fb.group({
    name: ['', []],
    age: [null, []],
    occupation: ['', {
      validators: [],
      asyncValidators: [],
      updateOn: 'blur'
    }],
    bgOrigin: ['', []],
    bgPersonality: ['', []],
    bgTurningPoint: [''],
    humanTalents: ['', {
      validators: [],
      asyncValidators: [],
      updateOn: 'blur'
    }],
    basicItems: ['', {
      asyncValidators: [],
      updateOn: 'blur'
    }],
  });

  // Assets
  rewardPoints = signal(0);
  sidePlotF = signal(0);
  sidePlotD = signal(0);
  sidePlotC = signal(0);
  sidePlotB = signal(0);
  sidePlotA = signal(0);
  sidePlotS = signal(0);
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

  async randomizeByAI() {
    if (this.isRandomizing()) return;
    this.isRandomizing.set(true);

    try {
      const profile = this.prefs.getActiveProfile();
      const setup = await this.api.generateGodSpaceSetup(profile);
      
      if (setup) {
        if (setup.character) {
          this.form.patchValue({
            name: setup.character.name || '',
            age: setup.character.age || 26,
            occupation: setup.character.occupation || '',
            bgOrigin: setup.character.bgOrigin || '',
            bgPersonality: setup.character.bgPersonality || '',
            bgTurningPoint: setup.character.bgTurningPoint || '',
            humanTalents: setup.character.humanTalents || '',
            basicItems: Array.isArray(setup.character.basicItems) ? setup.character.basicItems.join(', ') : (setup.character.basicItems || ''),
          });
        }

        if (setup.rewardPoints !== undefined) {
          this.rewardPoints.set(setup.rewardPoints);
        }

        if (setup.sidePlots) {
          this.sidePlotF.set(setup.sidePlots.F || 0);
          this.sidePlotD.set(setup.sidePlots.D || 0);
          this.sidePlotC.set(setup.sidePlots.C || 0);
          this.sidePlotB.set(setup.sidePlots.B || 0);
          this.sidePlotA.set(setup.sidePlots.A || 0);
          this.sidePlotS.set(setup.sidePlots.S || 0);
          this.sidePlotSS.set(setup.sidePlots.SS || 0);
          this.sidePlotSSS.set(setup.sidePlots.SSS || 0);
        }

        if (Array.isArray(setup.teammates)) {
          this.teammates.set(setup.teammates.map((tm: any) => ({
            ...tm,
            status: tm.status || 'active'
          })));
        }
        
        this.showPopup('✅ AI đã hoàn tất việc ngẫu nhiên hóa thiết lập God Space cho bạn!');
      }
    } catch (err: any) {
      this.showPopup(`❌ Lỗi ngẫu nhiên hóa: ${err?.message || 'Không rõ lỗi'}`);
    } finally {
      this.isRandomizing.set(false);
    }
  }

  exportJson() {
    const data = {
      character: this.form.value,
      rewardPoints: this.rewardPoints(),
      sidePlots: {
        F: this.sidePlotF(),
        D: this.sidePlotD(),
        C: this.sidePlotC(),
        B: this.sidePlotB(),
        A: this.sidePlotA(),
        S: this.sidePlotS(),
        SS: this.sidePlotSS(),
        SSS: this.sidePlotSSS(),
      },
      teammates: this.teammates()
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `god-space-setup-${new Date().getTime()}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  importJson(event: any) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e: any) => {
      try {
        const data = JSON.parse(e.target.result);
        if (data.character) {
          this.form.patchValue(data.character);
        }
        if (data.rewardPoints !== undefined) {
          this.rewardPoints.set(data.rewardPoints);
        }
        if (data.sidePlots) {
          this.sidePlotF.set(data.sidePlots.F || 0);
          this.sidePlotD.set(data.sidePlots.D || 0);
          this.sidePlotC.set(data.sidePlots.C || 0);
          this.sidePlotB.set(data.sidePlots.B || 0);
          this.sidePlotA.set(data.sidePlots.A || 0);
          this.sidePlotS.set(data.sidePlots.S || 0);
          this.sidePlotSS.set(data.sidePlots.SS || 0);
          this.sidePlotSSS.set(data.sidePlots.SSS || 0);
        }
        if (Array.isArray(data.teammates)) {
          this.teammates.set(data.teammates);
        }
        this.showPopup('✅ Nhập dữ liệu JSON thành công!');
      } catch (err) {
        this.showPopup('❌ Lỗi định dạng JSON không hợp lệ.');
      }
    };
    reader.readAsText(file);
    // Reset file input
    event.target.value = '';
  }

  async enterGodSpaceCampaign() {
    // Skip validation because this is testing environment
    if (this.isGenerating()) return;
    this.isGenerating.set(true);
    const formValue = this.form.getRawValue();

    try {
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
