import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { CharacterSetupFormValue, ProviderProfile, CampaignSnapshot } from '../../../types';

@Injectable({
  providedIn: 'root',
})
export class HostApiService {
  private http = inject(HttpClient);

  async generateCharacter(profile: ProviderProfile | null): Promise<Partial<CharacterSetupFormValue>> {
    try {
      const res: any = await firstValueFrom(
        this.http.post('/api/generate-character', {
          providerId: profile?.providerId || 'google',
          modelId: profile?.modelId,
          apiKey: profile?.apiKey,
        })
      );
      if (res && res.success && res.character) {
        return res.character;
      }
    } catch {
      // Fallback local random generator
    }

    const names = ['Lâm Hoài Phong', 'Vũ Quốc Trung', 'Trần Nhật Minh', 'Đặng Hải Đăng', 'Nguyễn Gia Bảo', 'Lê Khánh Linh'];
    const occupations = ['Lập trình viên backend', 'Kỹ thuật viên điện dân dụng', 'Bác sĩ cấp cứu thực tập', 'Cựu trinh sát viên bộ binh', 'Giáo viên thể chất'];
    const backgrounds = [
      'Tốt nghiệp đại học công nghệ, từng có 2 năm rèn luyện trong quân ngũ. Tính cách điềm đạm, ưa quan sát trước khi hành động, không dễ hoảng loạn.',
      'Làm việc tại trung tâm y tế quận, quen xử lý các ca chấn thương cấp tính. Thể lực trung bình khá nhưng tinh thần dẻo dai, biết giữ bình tĩnh trong máu me.',
      'Thợ sửa chữa cơ khí và điện tử tự do, thường xuyên làm việc trong môi trường áp lực cao. Giác quan nhạy bén và khả năng ứng biến vật lý tốt.',
    ];
    const talents = [
      'Sơ cứu cơ bản, băng bó nẹp cố định vết thương gãy xương, nhận biết dấu hiệu nhiễm độc nhanh.',
      'Sức bền thể lực tốt, bơi lội cự ly dài, kỹ năng định hướng và quan sát hiện trường chi tiết.',
      'Kỹ năng sửa chữa mạch điện, am hiểu cơ cấu khóa chốt cơ khí và phương tiện động cơ.',
    ];
    const items = [
      'Điện thoại thông minh, ví da, đèn pin mini gắn móc khóa, bật lửa bỏ túi.',
      'Đồng hồ đeo tay thể thao, túi cứu thương cá nhân nhỏ, băng gạc cá nhân, bút bi thép.',
      'Áo khoác dã ngoại nhiều túi, dao đa năng du lịch, ví tiền, chìa khóa.',
    ];

    const idx = Math.floor(Math.random() * names.length);
    return {
      name: names[idx],
      age: 24 + Math.floor(Math.random() * 10),
      occupation: occupations[idx % occupations.length],
      background: backgrounds[idx % backgrounds.length],
      humanTalents: talents[idx % talents.length],
      basicItems: items[idx % items.length],
    };
  }

  async initializeCampaign(form: CharacterSetupFormValue, profile: ProviderProfile | null): Promise<any> {
    try {
      const res: any = await firstValueFrom(
        this.http.post('/api/initialize-campaign', {
          character: form,
          providerId: profile?.providerId,
          modelId: profile?.modelId,
          apiKey: profile?.apiKey,
          contentMode: form.adultConfirmed ? 'mature_subject_to_policy' : 'safe',
          writingStyle: form.writingStyle,
        })
      );
      return res;
    } catch (err: any) {
      // Local fallback
      const campaignId = `cmp-${Math.random().toString(36).slice(2, 10)}`;
      const now = new Date().toISOString();
      const narrative = `Cơn choáng váng ập đến như thể trọng lực vừa bị bẻ gãy. Khi mí mắt nặng trĩu của ${form.name} khẽ mở ra, cảm giác đầu tiên là cái lạnh buốt của sàn kim loại và mùi dầu máy nồng nặc phả vào sống mũi.

Xung quanh là một toa tàu điện ngầm đang lao vun vút trong đường hầm tối tăm. Ánh đèn huỳnh quang trên trần chớp giật liên hồi, hắt bóng những con người đang nằm la liệt trên sàn. Cách đó vài bước chân, một người đàn ông mặt sẹo với điếu thuốc lá đang đỏ lửa chậm rãi nhìn quanh với ánh mắt sắc lạnh.

"Tỉnh rồi à? Kẻ thức dậy sớm nhất lần này tố chất không tồi đâu." Người đàn ông rít một hơi thuốc, giọng khàn đặc đầy giễu cợt. "Chào mừng đến với trò chơi của Chủ Thần... Nơi này là Resident Evil 1. Và các người có đúng sáu mươi giây trước khi tấm chắn bảo vệ biến mất."`;

      return {
        kind: 'success',
        campaign: {
          id: campaignId,
          name: form.name,
          status: 'active',
          eventSeq: 1,
          sidebar: {
            eventSeq: 1,
            sceneContext: {
              timeLabel: 'Ngày 1 - 00:05 (Vòng bảo vệ)',
              locationLabel: 'Toa tàu điện ngầm ngầm nối Raccoon City & The Hive',
              locationDetail: 'Resident Evil 1 - Toa số 3',
              updatedEventSeq: 1,
            },
            character: {
              name: form.name,
              publicIdentity: form.occupation || 'Người mới nhập cảnh',
            },
            attributes: {
              intelligence: { mode: 'numeric', base: 100, current: 100, modifiers: [{ source: 'Trạng thái ban đầu', direction: 'neutral', description: 'Tỉnh táo' }] },
              mentalForce: { mode: 'numeric', base: 100, current: 100, modifiers: [{ source: 'Căng thẳng nhập cảnh', direction: 'neutral', description: 'Tập trung sinh tồn' }] },
              neuralReflex: { mode: 'numeric', base: 100, current: 100, modifiers: [{ source: 'Thể trạng người thường', direction: 'neutral', description: 'Bình thường' }] },
              muscleStrength: { mode: 'numeric', base: 100, current: 100, modifiers: [{ source: 'Thể lực ban đầu', direction: 'neutral', description: 'Bình thường' }] },
              cellVitality: { mode: 'numeric', base: 100, current: 100, modifiers: [{ source: 'Chưa có thương tích', direction: 'neutral', description: 'Khỏe mạnh' }] },
              immunity: { mode: 'numeric', base: 100, current: 100, modifiers: [{ source: 'Kháng sinh tự nhiên', direction: 'neutral', description: 'Bình thường' }] },
            },
            assets: {
              rewardPoints: 0,
              sidePlotDetails: { F: 0, D: 0, C: 0, B: 0, A: 0, S: 0, SS: 0, SSS: 0 },
              lastUpdatedEventSeq: 1,
            },
            skillsSummary: { knownCount: 1, lastRefreshedEventSeq: 1 },
            statusSummary: {
              consciousness: { label: 'Tỉnh táo', severity: 'neutral' },
              activeIssueCount: 0,
              lastRefreshedEventSeq: 1,
            },
            inventorySummary: { carriedCount: form.basicItems ? 2 : 1, lastUpdatedEventSeq: 1 },
            codexSummary: { entryCount: 2 },
          },
          narratives: [
            {
              eventSeq: 1,
              playerAction: 'Khởi tạo chiến dịch',
              narrative,
              createdAt: now,
              openSceneRef: 'scene-1',
            },
          ],
          codexEntries: [
            {
              id: 'world-re1',
              name: 'The Hive (Tổ Ong)',
              description: 'Phòng thí nghiệm ngầm của tập đoàn Umbrella dưới lòng thành phố Raccoon.',
              kind: 'location',
              tags: ['resident-evil', 'world-entry'],
            },
            {
              id: 'npc-jie',
              name: 'Trương Kiệt',
              description: 'Cựu binh dày dạn kinh nghiệm, người sống sót qua nhiều thế giới phim.',
              kind: 'character',
              tags: ['veteran', 'reincarnator'],
            },
          ],
        },
      };
    }
  }

  async submitTurn(campaign: CampaignSnapshot, actionText: string, profile: ProviderProfile | null): Promise<any> {
    try {
      const res: any = await firstValueFrom(
        this.http.post('/api/submit-turn', {
          campaign,
          actionText,
          providerId: profile?.providerId,
          modelId: profile?.modelId,
          apiKey: profile?.apiKey,
        })
      );
      return res;
    } catch {
      // Local deterministic fallback
      const nextSeq = (campaign.eventSeq || 1) + 1;
      const now = new Date().toISOString();
      const narrative = `Bạn thực hiện hành động: "${actionText.trim()}".

Không gian xung quanh lập tức chuyển động theo nhân quả. Tiếng bước chân kim loại của nhóm lính đánh thuê vang lên gấp gáp phía trước. Trương Kiệt liếc mắt nhìn bạn một thoáng, ánh mắt hơi nheo lại như đang đánh giá phản ứng thực tế của một tân binh.

Tấm chắn bảo hộ phát ra tiếng rít chói tai rồi tan biến vào không khí. Cánh cửa toa tàu phía trước nặng nề trượt mở, để lộ ra khoảng tối hun hút dẫn vào nhà ga ngầm của The Hive.`;

      const nextCampaign = {
        ...campaign,
        eventSeq: nextSeq,
        sidebar: {
          ...campaign.sidebar,
          eventSeq: nextSeq,
          sceneContext: {
            ...campaign.sidebar?.sceneContext,
            timeLabel: `Ngày 1 - 00:${nextSeq < 10 ? '0' + nextSeq * 3 : nextSeq * 3}`,
            updatedEventSeq: nextSeq,
          },
          assets: {
            ...(campaign.sidebar?.assets || { rewardPoints: 0, sidePlotDetails: { F: 0, D: 0, C: 0, B: 0, A: 0, S: 0, SS: 0, SSS: 0 } }),
            lastUpdatedEventSeq: nextSeq,
          },
        },
        narratives: [
          ...(campaign.narratives || []),
          {
            eventSeq: nextSeq,
            playerAction: actionText.trim(),
            narrative,
            createdAt: now,
            openSceneRef: `scene-${nextSeq}`,
          },
        ],
      };

      return {
        kind: 'success',
        campaign: nextCampaign,
      };
    }
  }

  async testConnection(profile: ProviderProfile): Promise<any> {
    return firstValueFrom(
      this.http.post('/api/test-connection', {
        providerId: profile.providerId,
        modelId: profile.modelId,
        apiKey: profile.apiKey,
      })
    );
  }
}
