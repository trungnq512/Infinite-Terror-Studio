import { CampaignSnapshot } from '../../types.js';

export type RollingActType = 'act_1_incursion' | 'act_2_escalation' | 'act_3_climax';

export interface RollingCompass {
  currentAct: RollingActType;
  actLabel: string;
  actProgressRatio: number;
  intensityLevel: 'moderate' | 'high' | 'extreme' | 'lethal';
  actObjective: string;
  isEarlyClimaxTriggered: boolean;
}

export interface RollingStoryBeat {
  id: string;
  description: string;
  urgency: 'medium' | 'high' | 'critical';
  triggerCondition: string;
  expectedConsequence: string;
}

export interface RollingVision {
  immediateBeat: RollingStoryBeat;
  nextAnticipatedCrisis: RollingStoryBeat;
  foreshadowingSeeds: string[];
  activeThreatVector: string;
}

export interface RollingArcPlan {
  compass: RollingCompass;
  vision: RollingVision;
  worldDeadlinePacing: {
    deadlineRaw: string;
    remainingTimeRatio: number;
  };
}

export class RollingArcPlanner {
  /**
   * Plans the dynamic 3-act rolling phase and sliding 2-beat horizon for the current turn.
   * In Hell Mode, escalation triggers immediately and the climax is pushed significantly earlier.
   */
  plan(campaign: CampaignSnapshot): RollingArcPlan {
    const isHellMode = Boolean(campaign.isHellMode);
    const eventSeq = Number(campaign.eventSeq || 1);
    const scene = campaign.sidebar?.sceneContext;
    const mainMission = (campaign.missions || []).find((m) => m.isMainMission && m.status === 'active');
    const deadlineStr = mainMission?.deadline || 'Không có';
    const locationLabel = scene?.locationLabel || 'Vùng nguy hiểm';

    const budget = campaign.movieWorldBudget;
    const movieTurns = typeof budget?.currentTurns === 'number' ? budget.currentTurns : eventSeq;
    const maxMovieTurns = typeof budget?.maxTurns === 'number' && budget.maxTurns > 0
      ? budget.maxTurns
      : (budget?.allocatedActs
          ? (budget.allocatedActs.act1MaxTurns + budget.allocatedActs.act2MaxTurns + budget.allocatedActs.act3MaxTurns)
          : Math.max(eventSeq, 40));

    const deadlineRatio = this.calculateDeadlineRemainingRatio(deadlineStr, movieTurns, maxMovieTurns);
    const casualtyCount = (campaign.npcs || []).filter(
      (n: any) => n.status === 'dead' || n.status === 'deceased'
    ).length;
    const threatScore = Number(campaign.threatEvaluation?.totalScore || 50);

    // Calculate dynamic progress ratio derived from turn count, deadline, and casualties
    const progressFromTurns = Math.min(1.0, movieTurns / maxMovieTurns);
    const progressFromDeadline = 1.0 - deadlineRatio;
    const effectiveProgress = Math.max(progressFromTurns, progressFromDeadline);

    const act1Limit = budget?.allocatedActs?.act1MaxTurns || Math.round(maxMovieTurns * 0.35);
    const act2Limit = budget?.allocatedActs ? (budget.allocatedActs.act1MaxTurns + budget.allocatedActs.act2MaxTurns) : Math.round(maxMovieTurns * 0.70);

    // Phase threshold determination driven by movie world budget
    let currentAct: RollingActType;
    let isEarlyClimaxTriggered = false;

    if (isHellMode) {
      const hellAct1Limit = Math.max(1, Math.round(act1Limit * 0.4));
      const hellAct2Limit = Math.max(2, Math.round(act2Limit * 0.5));
      if (effectiveProgress >= 0.40 || casualtyCount >= 1 || movieTurns >= hellAct2Limit || threatScore >= 75) {
        currentAct = 'act_3_climax';
        isEarlyClimaxTriggered = true;
      } else if (effectiveProgress >= 0.15 || movieTurns >= hellAct1Limit) {
        currentAct = 'act_2_escalation';
      } else {
        currentAct = 'act_1_incursion';
      }
    } else {
      if (effectiveProgress >= 0.70 || casualtyCount >= 2 || movieTurns >= act2Limit) {
        currentAct = 'act_3_climax';
      } else if (effectiveProgress >= 0.35 || movieTurns >= act1Limit) {
        currentAct = 'act_2_escalation';
      } else {
        currentAct = 'act_1_incursion';
      }
    }

    const intensityLevel = isHellMode
      ? (currentAct === 'act_3_climax' ? 'lethal' : 'extreme')
      : (currentAct === 'act_3_climax' ? 'extreme' : currentAct === 'act_2_escalation' ? 'high' : 'moderate');

    const actMetadata = this.resolveActMetadata(currentAct, locationLabel, isHellMode);

    const compass: RollingCompass = {
      currentAct,
      actLabel: actMetadata.label,
      actProgressRatio: Number(effectiveProgress.toFixed(2)),
      intensityLevel,
      actObjective: actMetadata.objective,
      isEarlyClimaxTriggered,
    };

    const vision = this.generateRollingVision(currentAct, locationLabel, isHellMode, eventSeq, threatScore);

    return {
      compass,
      vision,
      worldDeadlinePacing: {
        deadlineRaw: deadlineStr,
        remainingTimeRatio: Number(deadlineRatio.toFixed(2)),
      },
    };
  }

  private calculateDeadlineRemainingRatio(deadlineStr: string, movieTurns: number, maxMovieTurns: number): number {
    if (!deadlineStr || deadlineStr === 'Không có') {
      // Dynamic ratio based on movie world turn budget
      return Math.max(0.05, 1.0 - (movieTurns / maxMovieTurns));
    }

    const match = deadlineStr.match(/(\d{1,2}):(\d{2}):(\d{2})/);
    if (match) {
      const hours = parseInt(match[1], 10);
      const minutes = parseInt(match[2], 10);
      const seconds = parseInt(match[3], 10);
      const totalSeconds = hours * 3600 + minutes * 60 + seconds;
      const initialAssumedSeconds = 3 * 3600; // 3 hours standard mission window
      return Math.max(0.0, Math.min(1.0, totalSeconds / initialAssumedSeconds));
    }

    return Math.max(0.05, 1.0 - (movieTurns / maxMovieTurns));
  }

  private resolveActMetadata(act: RollingActType, location: string, isHellMode: boolean): { label: string; objective: string } {
    if (act === 'act_1_incursion') {
      return {
        label: 'Hồi 1: Thâm nhập & Thăm dò (Incursion)',
        objective: isHellMode
          ? `Nhanh chóng thiết lập phòng tuyến tại ${location}, nhận diện mối đe dọa trước khi phục kích ập tới.`
          : `Thâm nhập an toàn vào ${location}, thu thập dữ liệu và kết nối với đồng đội.`,
      };
    }
    if (act === 'act_2_escalation') {
      return {
        label: isHellMode ? 'Hồi 2: Biến cố dữ dội (Severe Escalation)' : 'Hồi 2: Khủng hoảng leo thang (Escalation)',
        objective: isHellMode
          ? `Chống cự đàn quái biến dị và cạm bẫy liên hoàn; nguồn tài nguyên cạn kiệt, buộc phải đưa ra quyết định sinh tử.`
          : `Đối mặt với sự đứt gãy phòng tuyến, tìm lối thoát thay thế và bảo toàn quân số.`,
      };
    }
    return {
      label: isHellMode ? 'Hồi 3: Cao trào tử địa sớm (Early Climax)' : 'Hồi 3: Sinh tử thoát hiểm (Climax)',
      objective: isHellMode
        ? `Đấu tranh sinh tử trước sinh vật biến dị nguy hiểm/thực thể đầu mục thức tỉnh sớm; đếm ngược tử thần thúc ép, chấp nhận trả giá đắt để sống sót.`
        : `Dốc toàn lực đột phá chốt chặn cuối cùng trước khi cánh cửa sinh mệnh vĩnh viễn đóng sập.`,
    };
  }

  private generateRollingVision(
    act: RollingActType,
    location: string,
    isHellMode: boolean,
    eventSeq: number,
    threatScore: number
  ): RollingVision {
    if (act === 'act_1_incursion') {
      return {
        immediateBeat: {
          id: `beat-${eventSeq}-1`,
          description: `Khảo sát địa hình ${location}, phát hiện dấu vết sinh học lạ và âm thanh kim loại va đập bất thường.`,
          urgency: isHellMode ? 'high' : 'medium',
          triggerCondition: 'Tiến sâu vào khu vực trung tâm hoặc mở cửa chắn bảo vệ.',
          expectedConsequence: 'Xác định được đường đi an toàn hoặc kích hoạt cảm biến báo động cơ sở.',
        },
        nextAnticipatedCrisis: {
          id: `beat-${eventSeq}-2`,
          description: 'Hệ thống an ninh cơ sở chuyển sang trạng thái phong tỏa khẩn cấp, cắt đứt đường lui ban đầu.',
          urgency: 'high',
          triggerCondition: 'Khi bước qua trạm kiểm soát hoặc mất liên lạc với phòng điều khiển.',
          expectedConsequence: 'Buộc tiểu đội phải di chuyển theo tuyến đường hiểm hóc hơn.',
        },
        foreshadowingSeeds: [
          'Vệt máu khô kéo dài vào đường ống thông gió phía trần nhà.',
          'Mùi ozone khét lẹt phát ra từ tụ điện của hệ thống laser bảo vệ.',
        ],
        activeThreatVector: isHellMode ? 'Môi trường thù địch & phục kích chớp nhoáng' : 'Ẩn họa tiềm tàng',
      };
    }

    if (act === 'act_2_escalation') {
      return {
        immediateBeat: {
          id: `beat-${eventSeq}-1`,
          description: `Đàn sinh vật biến dị hoặc cạm bẫy cơ học tại ${location} bất ngờ kích hoạt, cô lập một thành viên.`,
          urgency: isHellMode ? 'critical' : 'high',
          triggerCondition: 'Tiếng súng nổ hoặc tiếng la hét thu hút quái vật xung quanh.',
          expectedConsequence: 'Tiêu hao đạn dược và thể lực nghiêm trọng; thử thách lòng tin đồng đội.',
        },
        nextAnticipatedCrisis: {
          id: `beat-${eventSeq}-2`,
          description: 'Xuất hiện tín hiệu của sinh vật đột biến cấp cao với tốc độ săn mồi vượt trội.',
          urgency: 'critical',
          triggerCondition: 'Khi tiểu đội vừa xử lý xong đợt quái đầu tiên.',
          expectedConsequence: 'Buộc phải tháo chạy tán loạn hoặc hợp lực dùng vũ khí hạng nặng.',
        },
        foreshadowingSeeds: [
          'Những vết cào sâu xé rách vách thép kiên cố dày 10cm.',
          'Tiếng thở khò khè nhịp nhàng từ trên cao vọng xuống theo nhịp tim người chơi.',
        ],
        activeThreatVector: isHellMode ? 'Đột kích bầy đàn & cạm bẫy sát thương cao' : 'Khủng hoảng leo thang',
      };
    }

    // Act 3: Climax
    return {
      immediateBeat: {
        id: `beat-${eventSeq}-1`,
        description: `Đối mặt trực diện với thực thể đầu mục hoặc đợt phục kích tử thần ngay tại lối thoát hiểm duy nhất của ${location}.`,
        urgency: 'critical',
        triggerCondition: 'Tiếp cận toa tàu thoát hiểm hoặc điểm truyền tống của Chủ Thần.',
        expectedConsequence: 'Phân định sinh tử toàn đội; khai mở tiềm năng hoặc trả giá bằng sinh mạng.',
      },
      nextAnticipatedCrisis: {
        id: `beat-${eventSeq}-2`,
        description: 'Hệ thống tự hủy kích hoạt chuông báo động 100 giây cuối cùng; địa hình bắt đầu sụp đổ từng phần.',
        urgency: 'critical',
        triggerCondition: 'Khi sinh lực của thực thể đầu mục giảm xuống ngưỡng nguy kịch hoặc hết thời gian kịch bản.',
        expectedConsequence: 'Toàn bộ sinh mạng bị xoá sổ nếu không kịp bước vào vòng bảo hộ đúng hạn.',
      },
      foreshadowingSeeds: [
        'Đồng hồ đếm ngược chuyển sang màu đỏ nhấp nháy liên tục.',
        'Mặt đất rung chuyển dữ dội báo hiệu kết cấu ngầm đang tan rã.',
      ],
      activeThreatVector: isHellMode ? 'Tử địa tuyệt đối: Thực thể đầu mục + Thời gian tự hủy' : 'Cao trào quyết định',
    };
  }
}
