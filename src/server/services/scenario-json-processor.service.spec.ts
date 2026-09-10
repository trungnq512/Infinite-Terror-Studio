import { describe, it, expect } from 'vitest';
import { ScenarioJsonProcessorService } from './scenario-json-processor.service.js';

describe('ScenarioJsonProcessorService', () => {
  it('should parse raw JSON string and dynamically extract progression and environmental pressure', () => {
    const rawAiJson = JSON.stringify({
      eventSummary: 'Tiểu đội phá tung cửa sổ phòng thí nghiệm và lao vào hành lang phụ.',
      actionConsequences: 'Báo động phòng vệ mức độ 3 vang lên chói tai, khói độc tràn vào từ trần nhà.',
      suggestedAction: 'Bịt mũi và tìm van khóa hệ thống thông gió.',
      actionClassification: {
        type: 'progression',
        turnCost: 1.5,
        environmentalPressing: 'Khói độc lan nhanh với vận tốc 2m/s, tầm nhìn giảm xuống dưới 3m.',
        wasteOpportunityAssessment: 'Do dự sẽ dẫn đến ngộ độc phổi sau 2 lượt.',
        softElasticityAdjustment: 0.5,
        rationale: 'Hành động phá cửa tạo lối thoát hiểm nhưng kích hoạt hệ thống tự động khử trùng.',
      },
      turnBudgetDelta: {
        worldName: 'The Hive - Resident Evil 1',
        maxTurns: 38,
        currentTurns: 12,
        allocatedActs: {
          act1MaxTurns: 12,
          act2MaxTurns: 16,
          act3MaxTurns: 10,
        },
        environmentalPressureProfile: {
          urgencyVector: 'Nồng độ độc tố thần kinh tăng 15% mỗi lượt',
          collapseCondition: 'Hệ thống khử trùng kích hoạt laser toàn diện khi đạt 100%',
          elasticityNotes: 'Có thể làm chậm bằng cách kích nổ bình chữa cháy CO2',
        },
        difficultyFactorRationale: 'Chế độ tử địa nâng cao',
        isBudgetExhausted: false,
        hardDeathTriggered: false,
      },
      sidebarDelta: {
        fatigueChange: 15,
        sceneContext: {
          locationLabel: 'Hành lang B3 - Khu nghiên cứu B',
          timeLabel: '17:45',
        },
      },
      missionDelta: {
        update: [],
        add: [
          {
            title: 'Khóa van khí độc B3',
            goal: 'Ngắt nguồn khí độc trong 3 lượt',
            reward: '+300 điểm thưởng',
            isMainMission: false,
          },
        ],
      },
      codexDelta: {
        add: [
          {
            name: 'Khí độc thần kinh T-Agent',
            kind: 'lore',
            description: 'Hợp chất làm tê liệt hệ thần kinh vận động phát triển bởi Umbrella.',
          },
        ],
      },
    });

    const result = ScenarioJsonProcessorService.processSimulationScenario(rawAiJson);

    expect(result.turnResult.eventSummary).toContain('Tiểu đội phá tung cửa sổ');
    expect(result.progression.turnCost).toBe(1.5);
    expect(result.progression.updatedMaxTurns).toBe(38);
    expect(result.progression.updatedCurrentTurns).toBe(11.5);
    expect(result.progression.allocatedActs).toEqual({
      act1MaxTurns: 12,
      act2MaxTurns: 16,
      act3MaxTurns: 10,
    });
    expect(result.progression.hardDeathTriggered).toBe(false);

    expect(result.environmentalPressure.environmentalPressing).toContain('Khói độc lan nhanh');
    expect(result.environmentalPressure.urgencyVector).toBe('Nồng độ độc tố thần kinh tăng 15% mỗi lượt');
    expect(result.environmentalPressure.collapseCondition).toBe('Hệ thống khử trùng kích hoạt laser toàn diện khi đạt 100%');
    expect(result.environmentalPressure.tacticalPressureAssessment).toContain('Do dự sẽ dẫn đến ngộ độc');

    expect(result.movieWorldBudget.worldName).toBe('The Hive - Resident Evil 1');
    expect(result.movieWorldBudget.maxTurns).toBe(38);
    expect(result.movieWorldBudget.currentTurns).toBe(11.5);
    expect(result.stateDelta.missionDelta.add).toHaveLength(1);
    expect(result.stateDelta.codexDelta.add).toHaveLength(1);
  });

  it('should dynamically handle inquiry turns with 0 cost without hardcoded defaults', () => {
    const rawAiJson = {
      eventSummary: 'Tra cứu thông tin quái vật Licker trong cơ sở dữ liệu Codex.',
      actionConsequences: 'Màn hình hiển thị dữ liệu phân tích cấu trúc giải phẫu và thính giác siêu nhạy.',
      suggestedAction: 'Tắt đèn pin và di chuyển không gây tiếng động.',
      actionClassification: {
        type: 'inquiry',
        environmentalPressing: 'Licker đang bò trên trần nhà cách 15m, bị thu hút bởi âm thanh.',
      },
    };

    const result = ScenarioJsonProcessorService.processSimulationScenario(rawAiJson, {
      currentEventSeq: 5,
      previousBudget: {
        worldName: 'Resident Evil 1',
        maxTurns: 40,
        currentTurns: 5,
        allocatedActs: { act1MaxTurns: 14, act2MaxTurns: 16, act3MaxTurns: 10 },
        environmentalPressureProfile: {
          urgencyVector: 'Áp lực âm thầm từ bóng tối',
          collapseCondition: 'Bị quái vật phát hiện vị trí',
        },
      },
    });

    expect(result.progression.actionClassification.type).toBe('inquiry');
    expect(result.progression.turnCost).toBe(0);
    expect(result.progression.updatedCurrentTurns).toBe(5);
    expect(result.environmentalPressure.environmentalPressing).toContain('Licker đang bò');
  });

  it('should dynamically extract hard-death state when triggered by AI scenario evaluation', () => {
    const rawAiJson = {
      eventSummary: 'Người chơi chần chừ không thoát thân khi phòng điều áp sập hoàn toàn.',
      actionConsequences: 'Cửa kim loại nghiền nát lối thoát duy nhất, nước tràn vào nuốt chửng khu vực.',
      suggestedAction: 'Không thể cứu vãn.',
      actionClassification: {
        type: 'minor',
        turnCost: 1.0,
        wasteOpportunityAssessment: 'Do dự quá lâu khiến cửa sập hoàn toàn.',
        environmentalPressing: 'Toàn bộ khoang bị ngập nước áp suất cao.',
      },
      turnBudgetDelta: {
        isBudgetExhausted: true,
        hardDeathTriggered: true,
        hardDeathReason: 'Áp suất nước phá vỡ lồng ngực do không kịp thoát hiểm.',
      },
    };

    const result = ScenarioJsonProcessorService.processSimulationScenario(rawAiJson);

    expect(result.progression.hardDeathTriggered).toBe(true);
    expect(result.progression.hardDeathReason).toBe('Áp suất nước phá vỡ lồng ngực do không kịp thoát hiểm.');
    expect(result.progression.isBudgetExhausted).toBe(true);
  });
});
