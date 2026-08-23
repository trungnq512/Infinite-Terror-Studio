import { TestBed } from '@angular/core/testing';
import { ResponseValidatorService } from './response-validator.service';

describe('ResponseValidatorService', () => {
  let service: ResponseValidatorService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [ResponseValidatorService],
    });
    service = TestBed.inject(ResponseValidatorService);
  });

  it('should parse valid clean JSON response', () => {
    const raw = JSON.stringify({
      narrative: 'Bạn bước vào phòng thí nghiệm lạnh lẽo.',
      statePatch: {
        fatigueChange: -2,
        mentalState: { label: 'Cảnh giác' },
      },
    });

    const result = service.parseAndValidate(raw);
    expect(result.isValid).toBe(true);
    expect(result.parsed?.narrative).toBe('Bạn bước vào phòng thí nghiệm lạnh lẽo.');
    expect(result.parsed?.statePatch?.fatigueChange).toBe(-2);
  });

  it('should strip markdown code fences and extract valid JSON', () => {
    const raw = '```json\n{"narrative":"Tiếng còi báo động vang lên.", "statePatch":{"fatigueChange":-1}}\n```';
    const result = service.parseAndValidate(raw);
    expect(result.isValid).toBe(true);
    expect(result.parsed?.narrative).toBe('Tiếng còi báo động vang lên.');
  });

  it('should sanitize forbidden terms in missions and rewards', () => {
    const raw = JSON.stringify({
      narrative: 'Bạn nhận được thông báo mới.',
      statePatch: {
        newMissions: [
          {
            title: 'Sống sót',
            goal: 'Thoát khỏi Hive',
            reward: '500 điểm thưởng + 1 thẻ biến số cấp D',
          },
        ],
      },
    });

    const result = service.parseAndValidate(raw);
    expect(result.isValid).toBe(true);
    const mission = result.parsed?.statePatch?.newMissions?.[0];
    expect(mission?.reward).not.toContain('thẻ biến số');
    expect(mission?.reward).toContain('Chi tiết phụ tuyến');
  });

  it('should repair broken or prose-only response gracefully without crashing', () => {
    const prose = 'Đột nhiên có tiếng bước chân từ xa. Bạn nép vào góc tường tối.';
    const result = service.parseAndValidate(prose);
    expect(result.isValid).toBe(true);
    expect(result.parsed?.narrative).toContain('tiếng bước chân');
    expect(result.repaired).toBe(true);
  });
});
