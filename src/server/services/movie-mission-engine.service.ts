import { MissionUtil, MissionModel } from '../../app/core/models/mission.js';

export type MovieThreatTier = 'standard' | 'high_threat' | 'extreme_disaster' | 'team_battle';

export interface GeneratedMissionSet {
  mainMission: MissionModel;
  opposingPair?: {
    missionA: MissionModel;
    missionB: MissionModel;
  };
  supportiveSideMissions: MissionModel[];
}

export class MovieMissionEngineService {
  /**
   * Evaluates the Threat Tier based on the movie world name.
   */
  public static getThreatTier(worldName: string): MovieThreatTier {
    const nameLower = (worldName || '').toLowerCase();

    if (
      nameLower.includes('godzilla') ||
      nameLower.includes('pacific rim') ||
      nameLower.includes('terminator') ||
      nameLower.includes('the mist') ||
      nameLower.includes('constantine') ||
      nameLower.includes('matrix') ||
      nameLower.includes('cloverfield')
    ) {
      return 'extreme_disaster';
    }

    if (
      nameLower.includes('alien') ||
      nameLower.includes('resident evil 2') ||
      nameLower.includes('resident evil 3') ||
      nameLower.includes('raccoon') ||
      nameLower.includes('train to busan') ||
      nameLower.includes('silent hill') ||
      nameLower.includes('a quiet place') ||
      nameLower.includes('the thing')
    ) {
      return 'high_threat';
    }

    if (nameLower.includes('team battle') || nameLower.includes('đấu đội') || nameLower.includes('luân hồi')) {
      return 'team_battle';
    }

    return 'standard';
  }

  /**
   * Generates the Overarching Main Mission tied to the movie canon plot.
   */
  public static generateMainMission(worldName: string, teamRole?: string): MissionModel {
    const tier = this.getThreatTier(worldName);
    const roleText = teamRole ? ` với vai trò [${teamRole}]` : '';

    let title = `Nhiệm vụ chính: Sinh tồn và tẩu thoát tại ${worldName}`;
    let goal = `Sống sót qua đợt thảm họa kịch bản gốc tại ${worldName}${roleText} và hoàn thành mục tiêu diệt vong/tẩu thoát.`;
    let rewardPoints = 1000;
    let sidePlotDetails: Record<string, number> = {};

    switch (tier) {
      case 'high_threat':
        rewardPoints = 2500;
        sidePlotDetails = { D: 1 };
        title = `Nhiệm vụ chính: Đột phá vòng vây thảm họa tại ${worldName}`;
        goal = `Tận dụng vỏ bọc thân phận${roleText}, vượt qua các đợt sinh vật biến đổi/quái vật nguyên tác và tẩu thoát an toàn trước khi khu vực bị hủy diệt hoàn toàn.`;
        break;
      case 'extreme_disaster':
        rewardPoints = 5000;
        sidePlotDetails = { C: 1 };
        title = `Nhiệm vụ chính: Sinh tồn trước thảm họa diệt vong tại ${worldName}`;
        goal = `Trực diện ngăn chặn hoặc tẩu thoát khỏi thảm họa cấp độ diệt vong tại ${worldName}${roleText}, bảo toàn lực lượng tiểu đội.`;
        break;
      case 'team_battle':
        rewardPoints = 3000;
        sidePlotDetails = { C: 1 };
        title = `Nhiệm vụ chính: Đấu đội sinh tồn tại ${worldName}`;
        goal = `Sinh tồn và tiêu diệt tiểu đội luân hồi đối địch trong bối cảnh ${worldName}.`;
        break;
      case 'standard':
      default:
        rewardPoints = 1000;
        sidePlotDetails = {};
        title = `Nhiệm vụ chính: Sinh tồn tại ${worldName}`;
        goal = `Thực hiện mục tiêu sinh tồn cốt lõi theo dòng chảy kịch bản ${worldName}${roleText}.`;
        break;
    }

    const rewardStr = MissionUtil.formatRewardString(rewardPoints, sidePlotDetails);

    return MissionUtil.createMission({
      id: 'main_1',
      title,
      description: `Nhiệm vụ chính tổng thể quyết định điều kiện hoàn thành kịch bản thế giới phim ${worldName}.`,
      goal,
      isMain: true,
      rewardPoints,
      sidePlotDetails,
      reward: rewardStr,
      penalty: `Tử vong / Khấu trừ ${rewardPoints.toLocaleString('vi-VN')} điểm thưởng`,
      deadline: 'Đến khi kịch bản kết thúc',
      status: 'active',
      progressPercentage: 0,
    });
  }

  /**
   * Generates a pair of mutually exclusive opposing side missions.
   */
  public static generateOpposingMissionPair(worldName: string, teamRole?: string): { missionA: MissionModel; missionB: MissionModel } {
    const pairId = `opp_${Math.random().toString(36).substring(2, 7)}`;
    const roleText = teamRole ? ` [Dựa trên vỏ bọc ${teamRole}]` : '';

    const missionA = MissionUtil.createMission({
      id: `${pairId}_a`,
      title: `Nhiệm vụ phụ (Nhánh A): Hỗ trợ phe Bảo An / Chính phủ tại ${worldName}`,
      description: `Lựa chọn phe phái A${roleText}. Hoàn thành nhiệm vụ này sẽ khiến Nhánh B THẤT BẠI.`,
      goal: `Khôi phục dữ liệu nghiên cứu và bảo vệ mục tiêu nhân vật canon của phe A.`,
      isMain: false,
      rewardPoints: 800,
      sidePlotDetails: { D: 1 },
      reward: '800 điểm thưởng; 1 Chi tiết phụ tuyến cấp D',
      penalty: 'Khấu trừ 500 điểm thưởng; Nhánh B bị khóa',
      status: 'active',
      opposingMissionId: `${pairId}_b`,
      opposingTitle: `Nhiệm vụ phụ (Nhánh B): Hỗ trợ phe Kháng Chiến / Tiêu diệt mục tiêu tại ${worldName}`,
    });

    const missionB = MissionUtil.createMission({
      id: `${pairId}_b`,
      title: `Nhiệm vụ phụ (Nhánh B): Hỗ trợ phe Kháng Chiến / Tiêu diệt mục tiêu tại ${worldName}`,
      description: `Lựa chọn phe phái B${roleText}. Hoàn thành nhiệm vụ này sẽ khiến Nhánh A THẤT BẠI.`,
      goal: `Thủ tiêu mẫu dữ liệu nghiên cứu và hỗ trợ phe đối lập triệt hạ mục tiêu của phe A.`,
      isMain: false,
      rewardPoints: 800,
      sidePlotDetails: { D: 1 },
      reward: '800 điểm thưởng; 1 Chi tiết phụ tuyến cấp D',
      penalty: 'Khấu trừ 500 điểm thưởng; Nhánh A bị khóa',
      status: 'active',
      opposingMissionId: `${pairId}_a`,
      opposingTitle: `Nhiệm vụ phụ (Nhánh A): Hỗ trợ phe Bảo An / Chính phủ tại ${worldName}`,
    });

    return { missionA, missionB };
  }

  /**
   * Generates contextual side missions that directly support the Main Mission.
   */
  public static generateSupportiveSideMissions(worldName: string, teamRole?: string): MissionModel[] {
    const roleContext = teamRole ? `Sử dụng quyền hạn vỏ bọc [${teamRole}]` : 'Khai thác bối cảnh phim';

    return [
      MissionUtil.createMission({
        id: `supp_${Math.random().toString(36).substring(2, 7)}`,
        title: `Nhiệm vụ phụ: Khai thác tài nguyên & Mở đường tại ${worldName}`,
        description: `${roleContext} để thu thập vũ khí/chìa khóa/thẻ an ninh hỗ trợ tẩu thoát cho Nhiệm vụ chính.`,
        goal: `Mở khóa khu vực kho trang bị hoặc khôi phục nguồn điện dự phòng.`,
        isMain: false,
        rewardPoints: 500,
        sidePlotDetails: { F: 1 },
        reward: '500 điểm thưởng; 1 Chi tiết phụ tuyến cấp F',
        penalty: 'Khấu trừ 300 điểm thưởng',
        status: 'active',
      }),
    ];
  }

  /**
   * Resolves conflicts when one opposing mission completes, failing its counterpart.
   */
  public static resolveOpposingMissionConflicts(missions: MissionModel[]): MissionModel[] {
    if (!Array.isArray(missions)) return [];

    const completedOpposingIds = new Set<string>();

    missions.forEach((m) => {
      if (m.status === 'completed' && m.opposingMissionId) {
        completedOpposingIds.add(m.opposingMissionId);
      }
    });

    return missions.map((m) => {
      if (m.id && completedOpposingIds.has(m.id) && m.status !== 'completed') {
        return {
          ...m,
          status: 'failed' as const,
        };
      }
      return m;
    });
  }

  /**
   * Sanitizes god system announcements by suppressing continuous stage/phase/progress spam.
   */
  public static filterProgressSpamAnnouncements(announcement: string | null): string | null {
    if (!announcement) return null;

    // Suppress spam messages mentioning stage/phase progress percentages without real assignment/completion
    const hasStageSpam = /giai đoạn \d+|tiến độ \d+%|mốc \d+\/\d+/i.test(announcement);
    const isMajorEvent = /nhiệm vụ chính|nhiệm vụ phụ|hoàn thành|thất bại|kích hoạt|tiêu diệt|nhận/i.test(announcement);

    if (hasStageSpam && !isMajorEvent) {
      return null;
    }

    return announcement;
  }
}
