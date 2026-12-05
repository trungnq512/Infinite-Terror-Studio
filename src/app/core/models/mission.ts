import { SidePlotConsolidatorUtil } from '../utils/side-plot-consolidator.util.js';
import { MissionProgressEntry } from '../../../types.js';

export interface MissionModel {
  id?: string;
  title: string;
  description?: string;
  goal: string;
  isMain: boolean;
  isMainMission?: boolean; // Compatibility alias
  rewardPoints: number;
  sidePlotDetails: Record<string, number>;
  reward: string;
  penalty?: string;
  failurePenalty?: string; // Compatibility alias
  deadline?: string;
  status: 'active' | 'completed' | 'failed' | 'hidden';
  progressPercentage?: number;
  rewardClaimed?: boolean;
  opposingMissionId?: string;
  opposingTitle?: string;
  worldName?: string;
  latestProgressSummary?: string;
  history?: MissionProgressEntry[];
  progressHistory?: MissionProgressEntry[];
}

export class MissionUtil {
  /**
   * Formats rewardPoints and sidePlotDetails into a canonical Vietnamese string.
   * e.g., 1000 pts, empty side plots => "1.000 điểm thưởng"
   * e.g., 500 pts, { D: 1 } => "500 điểm thưởng; 1 Chi tiết phụ tuyến cấp D"
   */
  public static formatRewardString(
    rewardPoints: number,
    sidePlotDetails?: Record<string, number>
  ): string {
    const parts: string[] = [];
    if (rewardPoints > 0) {
      parts.push(`${rewardPoints.toLocaleString('vi-VN')} điểm thưởng`);
    } else {
      parts.push('0 điểm thưởng');
    }

    if (sidePlotDetails && typeof sidePlotDetails === 'object') {
      const ranks = ['F', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];
      for (const rank of ranks) {
        const count = sidePlotDetails[rank];
        if (count && count > 0) {
          parts.push(`${count} Chi tiết phụ tuyến cấp ${rank}`);
        }
      }
    }

    return parts.join('; ');
  }

  /**
   * Parses rewardInput (string or object) to extract rewardPoints and sidePlotDetails.
   * Supports dynamic rewards for both Main and Side missions.
   */
  public static parseRewardDetails(
    rewardInput: any,
    isMain: boolean
  ): { rewardPoints: number; sidePlotDetails: Record<string, number> } {
    let rewardPoints = 0;
    const sidePlotDetails: Record<string, number> = {};

    if (typeof rewardInput === 'string') {
      rewardPoints = SidePlotConsolidatorUtil.parseRewardPointsFromString(rewardInput);
      const parsedPlots = SidePlotConsolidatorUtil.parseSidePlotFromString(rewardInput);
      Object.assign(sidePlotDetails, parsedPlots);
    } else if (rewardInput && typeof rewardInput === 'object') {
      if (typeof rewardInput.rewardPoints === 'number') {
        rewardPoints = rewardInput.rewardPoints;
      } else if (typeof rewardInput.reward === 'string') {
        rewardPoints = SidePlotConsolidatorUtil.parseRewardPointsFromString(rewardInput.reward);
      }

      if (rewardInput.sidePlotDetails && typeof rewardInput.sidePlotDetails === 'object') {
        Object.assign(sidePlotDetails, rewardInput.sidePlotDetails);
      } else if (typeof rewardInput.reward === 'string') {
        const parsedPlots = SidePlotConsolidatorUtil.parseSidePlotFromString(rewardInput.reward);
        Object.assign(sidePlotDetails, parsedPlots);
      }
    }

    if (isMain && rewardPoints === 0 && Object.keys(sidePlotDetails).length === 0) {
      rewardPoints = 1000;
    }

    return { rewardPoints, sidePlotDetails };
  }

  private static normalizeHistoryList(rawHistory: any): MissionProgressEntry[] {
    if (!Array.isArray(rawHistory)) return [];
    const seenKeys = new Set<string>();
    const normalized: MissionProgressEntry[] = [];

    for (const h of rawHistory) {
      if (!h || typeof h !== 'object') continue;
      const turnSeq = Number(h.turnSeq || h.eventSeq || h.turn || 1);
      const actionSummary = String(h.actionSummary || h.title || `Cột mốc lượt #${turnSeq}`).trim();
      const impactDescription = String(h.impactDescription || h.impact || h.description || '').trim();
      const progressPercentage = typeof h.progressPercentage === 'number'
        ? Math.max(0, Math.min(100, Math.round(h.progressPercentage)))
        : 0;
      const status: MissionProgressEntry['status'] =
        h.status === 'completed' || h.status === 'failed' || h.status === 'hidden' ? h.status : 'active';
      const impactType: MissionProgressEntry['impactType'] =
        h.impactType === 'positive' || h.impactType === 'negative' || h.impactType === 'neutral'
          ? h.impactType
          : undefined;

      const dedupeKey = `${turnSeq}::${actionSummary.toLowerCase()}::${progressPercentage}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);

      normalized.push({
        turnSeq,
        ...(h.title ? { title: String(h.title).trim() } : {}),
        actionSummary,
        impactDescription: impactDescription || `${actionSummary} (${progressPercentage}%)`,
        ...(impactType ? { impactType } : {}),
        ...(typeof h.progressChange === 'number' ? { progressChange: Math.round(h.progressChange) } : {}),
        progressPercentage,
        status,
        ...(h.timestamp ? { timestamp: String(h.timestamp) } : {}),
      });
    }

    return normalized.sort((a, b) => a.turnSeq - b.turnSeq);
  }

  /**
   * Creates or normalizes a MissionModel object from raw input.
   */
  public static createMission(raw: any): MissionModel {
    if (!raw) {
      return MissionUtil.createMainMission({
        goal: 'Sống sót và hoàn thành chỉ thị.'
      });
    }

    const titleLower = String(raw.title || '').toLowerCase().trim();
    const idLower = String(raw.id || '').toLowerCase().trim();
    const typeLower = String(raw.type || '').toLowerCase().trim();

    let isMain = false;
    if (raw.isMain === false || raw.isMainMission === false || typeLower === 'side') {
      isMain = false;
    } else if (
      raw.isMain === true ||
      raw.isMainMission === true ||
      typeLower === 'main' ||
      titleLower.includes('nhiệm vụ chính') ||
      /^m[-_]?1$|^main[-_]|^mission[-_]?main/i.test(idLower)
    ) {
      isMain = true;
    }

    const { rewardPoints, sidePlotDetails } = MissionUtil.parseRewardDetails(raw.reward || raw, isMain);
    const rewardFormatted = MissionUtil.formatRewardString(rewardPoints, sidePlotDetails);

    const titleStr = String(raw.title || (isMain ? 'Nhiệm vụ chính: Sinh tồn trong thế giới phim' : 'Nhiệm vụ phụ')).trim();
    const goalStr = String(raw.goal || raw.description || 'Sống sót và hoàn thành chỉ thị.').trim();

    let penaltyStr = raw.penalty || raw.failurePenalty;
    if (!penaltyStr) {
      penaltyStr = isMain
        ? 'Trừ 1.000 điểm thưởng (Số điểm âm sẽ bị XÓA SỔ)'
        : 'Trừ 500 điểm thưởng';
    } else {
      penaltyStr = String(penaltyStr).trim();
    }

    const deadline = raw.deadline ? String(raw.deadline).trim() : undefined;

    let status: 'active' | 'completed' | 'failed' | 'hidden' = 'active';
    const stStr = String(raw.status || '').toLowerCase().trim();
    if (stStr === 'completed' || stStr.includes('done') || stStr.includes('complete') || stStr.includes('thành')) {
      status = 'completed';
    } else if (stStr === 'failed' || stStr.includes('fail') || stStr.includes('bại')) {
      status = 'failed';
    } else if (stStr === 'hidden') {
      status = 'hidden';
    } else {
      status = 'active';
    }

    const progressVal = typeof raw.progressPercentage === 'number'
      ? Math.max(0, Math.min(100, Math.round(raw.progressPercentage)))
      : (typeof raw.progress === 'number'
        ? Math.max(0, Math.min(100, Math.round(raw.progress)))
        : (status === 'completed' ? 100 : 0));

    const history = MissionUtil.normalizeHistoryList(raw.history || raw.progressHistory);
    const latestProgressSummary = raw.latestProgressSummary
      ? String(raw.latestProgressSummary).trim()
      : (history.length > 0 ? history[history.length - 1].impactDescription : undefined);

    return {
      id: raw.id || (isMain ? 'main-1' : `side-${Date.now()}`),
      title: titleStr,
      description: raw.description ? String(raw.description).trim() : undefined,
      goal: goalStr,
      isMain,
      isMainMission: isMain,
      rewardPoints,
      sidePlotDetails,
      reward: rewardFormatted,
      penalty: penaltyStr,
      failurePenalty: penaltyStr,
      deadline,
      status,
      progressPercentage: progressVal,
      rewardClaimed: raw.rewardClaimed === true,
      ...(raw.worldName ? { worldName: String(raw.worldName).trim() } : {}),
      ...(latestProgressSummary ? { latestProgressSummary } : {}),
      ...(history.length > 0 ? { history, progressHistory: history } : {}),
    };
  }

  /**
   * Reconciles missions list to guarantee:
   * - No duplicate IDs or identical active missions
   * - Strictly at most 1 Main Mission per world / at most 1 active Main Mission overall
   * - Merged progression history and highest progress when duplicate Main Missions are consolidated
   */
  public static reconcileMissions(rawMissions: any[], defaultWorldName?: string): MissionModel[] {
    if (!Array.isArray(rawMissions) || rawMissions.length === 0) {
      return [];
    }

    const normalized = rawMissions
      .filter((m) => Boolean(m && typeof m === 'object'))
      .map((m) => MissionUtil.createMission(m));

    const result: MissionModel[] = [];
    const seenSideKeys = new Map<string, number>();

    const activeMainCandidates: MissionModel[] = [];
    const historicalMainByWorld = new Map<string, MissionModel>();
    const otherMissions: MissionModel[] = [];

    const mergeTwoMissions = (primary: MissionModel, duplicate: MissionModel): MissionModel => {
      const mergedHistory = MissionUtil.normalizeHistoryList([
        ...(primary.history || []),
        ...(duplicate.history || []),
      ]);
      const primaryProgress = typeof primary.progressPercentage === 'number' ? primary.progressPercentage : 0;
      const dupProgress = typeof duplicate.progressPercentage === 'number' ? duplicate.progressPercentage : 0;
      const mergedProgress = primary.status === 'completed' || duplicate.status === 'completed'
        ? 100
        : Math.max(primaryProgress, dupProgress);

      const mergedStatus: MissionModel['status'] =
        primary.status === 'completed' || duplicate.status === 'completed'
          ? 'completed'
          : (primary.status === 'failed' && duplicate.status === 'failed'
            ? 'failed'
            : (primary.status === 'active' || duplicate.status === 'active' ? 'active' : primary.status));

      const bestRewardPoints = Math.max(primary.rewardPoints || 0, duplicate.rewardPoints || 0);
      const mergedPlots = { ...(duplicate.sidePlotDetails || {}), ...(primary.sidePlotDetails || {}) };

      return {
        ...duplicate,
        ...primary,
        title: primary.title && !primary.title.endsWith('thế giới phim') ? primary.title : (duplicate.title || primary.title),
        description: (primary.description && primary.description.length >= (duplicate.description || '').length)
          ? primary.description
          : (duplicate.description || primary.description),
        goal: (primary.goal && primary.goal.length >= (duplicate.goal || '').length)
          ? primary.goal
          : (duplicate.goal || primary.goal),
        deadline: primary.deadline || duplicate.deadline,
        worldName: primary.worldName || duplicate.worldName || defaultWorldName,
        status: mergedStatus,
        progressPercentage: mergedProgress,
        rewardClaimed: Boolean(primary.rewardClaimed || duplicate.rewardClaimed),
        rewardPoints: bestRewardPoints,
        sidePlotDetails: mergedPlots,
        reward: MissionUtil.formatRewardString(bestRewardPoints, mergedPlots),
        latestProgressSummary: (mergedHistory.length > 0 ? mergedHistory[mergedHistory.length - 1]?.impactDescription : undefined) || duplicate.latestProgressSummary || primary.latestProgressSummary,
        ...(mergedHistory.length > 0 ? { history: mergedHistory, progressHistory: mergedHistory } : {}),
      };
    };

    for (const m of normalized) {
      if (m.isMain || m.isMainMission) {
        if (m.status === 'active') {
          activeMainCandidates.push(m);
        } else {
          const worldKey = (m.worldName || defaultWorldName || '__default_world__').toLowerCase().trim();
          if (historicalMainByWorld.has(worldKey)) {
            historicalMainByWorld.set(worldKey, mergeTwoMissions(historicalMainByWorld.get(worldKey)!, m));
          } else {
            historicalMainByWorld.set(worldKey, m);
          }
        }
      } else {
        otherMissions.push(m);
      }
    }

    // Strictly 1 active Main Mission across the current active world
    if (activeMainCandidates.length > 0) {
      let canonicalMain = activeMainCandidates[0];
      for (let i = 1; i < activeMainCandidates.length; i++) {
        canonicalMain = mergeTwoMissions(canonicalMain, activeMainCandidates[i]);
      }
      const canonicalWorldKey = (canonicalMain.worldName || defaultWorldName || '__default_world__').toLowerCase().trim();
      // If a historical Main Mission shares the same world with activeMain and isn't already completed in a past arc, collapse into canonicalMain
      if (historicalMainByWorld.has(canonicalWorldKey) && historicalMainByWorld.get(canonicalWorldKey)!.status !== 'completed') {
        canonicalMain = mergeTwoMissions(canonicalMain, historicalMainByWorld.get(canonicalWorldKey)!);
        historicalMainByWorld.delete(canonicalWorldKey);
      }
      result.push(canonicalMain);
    }

    for (const histMain of historicalMainByWorld.values()) {
      result.push(histMain);
    }

    for (const side of otherMissions) {
      const idKey = side.id ? `id::${side.id.toLowerCase().trim()}` : '';
      const titleKey = `title::${side.title.toLowerCase().replace(/^nhiệm vụ phụ:\s*/i, '').trim()}::${side.status}`;
      const matchIdx = (idKey && seenSideKeys.has(idKey))
        ? seenSideKeys.get(idKey)!
        : (seenSideKeys.has(titleKey) ? seenSideKeys.get(titleKey)! : -1);

      if (matchIdx !== -1) {
        result[matchIdx] = mergeTwoMissions(result[matchIdx], side);
      } else {
        const nextIdx = result.length;
        result.push(side);
        if (idKey) seenSideKeys.set(idKey, nextIdx);
        seenSideKeys.set(titleKey, nextIdx);
      }
    }

    return result;
  }

  /**
   * Factory for creating a Main Mission (Fixed: 1,000 pts, 0 side plots).
   */
  public static createMainMission(params: {
    id?: string;
    title?: string;
    description?: string;
    goal: string;
    deadline?: string;
    penalty?: string;
    worldName?: string;
  }): MissionModel {
    return MissionUtil.createMission({
      id: params.id || 'main-1',
      title: params.title || 'Nhiệm vụ chính: Sinh tồn trong thế giới phim',
      description: params.description,
      goal: params.goal,
      isMain: true,
      deadline: params.deadline,
      penalty: params.penalty || 'Trừ 1.000 điểm thưởng (Số điểm âm sẽ bị XÓA SỔ)',
      worldName: params.worldName,
    });
  }

  /**
   * Factory for creating a Side Mission (Reward points & Side-plot details from rank F to S).
   */
  public static createSideMission(params: {
    id?: string;
    title: string;
    description?: string;
    goal: string;
    reward?: string;
    rewardPoints?: number;
    sidePlotDetails?: Record<string, number>;
    deadline?: string;
    penalty?: string;
    status?: 'active' | 'completed' | 'failed' | 'hidden';
    progressPercentage?: number;
    worldName?: string;
  }): MissionModel {
    return MissionUtil.createMission({
      id: params.id || `side-${Date.now()}`,
      title: params.title.startsWith('Nhiệm vụ phụ') ? params.title : `Nhiệm vụ phụ: ${params.title}`,
      description: params.description,
      goal: params.goal,
      isMain: false,
      reward: params.reward,
      rewardPoints: params.rewardPoints,
      sidePlotDetails: params.sidePlotDetails,
      deadline: params.deadline,
      penalty: params.penalty || 'Trừ 500 điểm thưởng',
      status: params.status,
      progressPercentage: params.progressPercentage,
      worldName: params.worldName,
    });
  }

  /**
   * Parses God System announcement string or array into MissionModel[].
   */
  public static extractMissionsFromAnnouncement(announcement: any): MissionModel[] {
    if (!announcement) return [];

    if (Array.isArray(announcement)) {
      return announcement
        .filter((item: any) => item && typeof item === 'object' && (item.title || item.goal))
        .map((item: any) => MissionUtil.createMission(item));
    }

    if (typeof announcement === 'string') {
      const single = MissionUtil.parseFromAnnouncementString(announcement);
      if (single) return [single];
    }

    return [];
  }

  /**
   * Parses a single God System announcement string into a MissionModel.
   */
  public static parseFromAnnouncementString(announcement: string): MissionModel | null {
    if (!announcement || typeof announcement !== 'string') return null;

    const lowerAnn = announcement.toLowerCase();
    if (!lowerAnn.includes('chủ thần')) return null;

    let id = '';
    const idMatch = announcement.match(/\[ID:\s*([^\]\n]+)\]/i) ||
                    announcement.match(/(?:•|\*|-)?\s*ID(?:\s+nhiệm\s+vụ)?:\s*([^\n\r]+)/i);
    if (idMatch) {
      id = idMatch[1].trim();
    }

    let title = '';
    let isMain = false; // Default to false unless explicitly 'Nhiệm vụ chính'

    const mainMatch = announcement.match(/\[Nhiệm vụ chính:\s*([^\]\n]+)\]/i) ||
                      announcement.match(/\[Thông báo Chủ Thần:\s*Nhiệm vụ chính\s*[:-]\s*([^\]\n]+)\]/i) ||
                      announcement.match(/(?:•|\*|-)?\s*Nhiệm vụ chính\s*[:-]\s*([^\n\r]+)/i);
    const subMatch = announcement.match(/\[Nhiệm vụ phụ:\s*([^\]\n]+)\]/i) ||
                     announcement.match(/\[Thông báo Chủ Thần:\s*Nhiệm vụ phụ\s*[:-]\s*([^\]\n]+)\]/i) ||
                     announcement.match(/(?:•|\*|-)?\s*Nhiệm vụ phụ\s*[:-]\s*([^\n\r]+)/i);

    if (mainMatch) {
      title = `Nhiệm vụ chính: ${mainMatch[1].trim()}`;
      isMain = true;
    } else if (subMatch) {
      title = `Nhiệm vụ phụ: ${subMatch[1].trim()}`;
      isMain = false;
    } else {
      // It's not explicitly labeled as a mission. 
      // Only treat it as a mission if it has a goal (Mục tiêu).
      const godMatch = announcement.match(/\[Thông báo Chủ Thần:\s*([^\]\[\n]+)\]/i);
      if (godMatch) {
        title = godMatch[1].trim();
      }
    }

    let goal = '';
    const goalMatch = announcement.match(/\[Mục tiêu:\s*([^\]\n]+)\]/i) ||
                      announcement.match(/(?:•|\*|-)?\s*Mục tiêu:\s*([^\n\r]+)/i);
    if (goalMatch) goal = goalMatch[1].trim();

    if (!mainMatch && !subMatch && !goal) {
        return null; // Not a mission, just a general notification.
    }

    let description = '';
    const descMatch = announcement.match(/\[Bối cảnh:\s*([^\]\n]+)\]/i) || 
                      announcement.match(/\[Mô tả:\s*([^\]\n]+)\]/i) ||
                      announcement.match(/(?:•|\*|-)?\s*(?:Bối cảnh|Mô tả):\s*([^\n\r]+)/i);
    if (descMatch) description = descMatch[1].trim();

    let deadline = '';
    const deadlineMatch = announcement.match(/\[Thời hạn:\s*([^\]\n]+)\]/i) || 
                          announcement.match(/\[Thời gian:\s*([^\]\n]+)\]/i) ||
                          announcement.match(/(?:•|\*|-)?\s*(?:Thời hạn|Thời gian):\s*([^\n\r]+)/i);
    if (deadlineMatch) deadline = deadlineMatch[1].trim();

    let rewardRaw = '';
    const rewardMatch = announcement.match(/\[Thưởng:\s*([^\]\n]+)\]/i) ||
                         announcement.match(/\[Phần thưởng:\s*([^\]\n]+)\]/i) ||
                         announcement.match(/(?:•|\*|-)?\s*(?:Thưởng|Phần thưởng):\s*([^\n\r]+)/i);
    if (rewardMatch) rewardRaw = rewardMatch[1].trim();

    let penalty = '';
    const penaltyMatch = announcement.match(/\[Phạt thất bại:\s*([^\]\n]+)\]/i) ||
                          announcement.match(/\[Phạt:\s*([^\]\n]+)\]/i) ||
                          announcement.match(/\[Hình phạt:\s*([^\]\n]+)\]/i) ||
                          announcement.match(/(?:•|\*|-)?\s*(?:Phạt thất bại|Phạt|Hình phạt|Trừng phạt):\s*([^\n\r]+)/i);
    if (penaltyMatch) penalty = penaltyMatch[1].trim();

    title = title.replace(/[\[\]]/g, '').trim();
    goal = goal.replace(/[\[\]]/g, '').trim();
    description = description.replace(/[\[\]]/g, '').trim();
    deadline = deadline.replace(/[\[\]]/g, '').trim();
    rewardRaw = rewardRaw.replace(/[\[\]]/g, '').trim();
    penalty = penalty.replace(/[\[\]]/g, '').trim();

    if (!title && !goal) return null;

    return MissionUtil.createMission({
      id: id || undefined,
      title,
      description: description || undefined,
      goal: goal || 'Sống sót và hoàn thành chỉ thị.',
      isMain,
      deadline: deadline || undefined,
      reward: rewardRaw,
      penalty: penalty || undefined
    });
  }

  /**
   * Checks if a mission object or parsed mission is completed, failed, hidden, or has rewardClaimed === true.
   * Also cross-references with existing campaign missions if provided.
   */
  public static isMissionInactiveOrClaimed(mission: any, campaignMissions: any[] = []): boolean {
    if (!mission) return true;

    const status = String(mission.status || '').toLowerCase();
    if (status === 'completed' || status === 'failed' || status === 'hidden') {
      return true;
    }
    if (mission.rewardClaimed === true) {
      return true;
    }

    // Cross-reference with existing campaign missions
    const mTitle = String(mission.title || '').trim().toLowerCase();
    const mId = mission.id;

    if (campaignMissions && campaignMissions.length > 0) {
      const matched = campaignMissions.find(cm => 
        (mId && cm.id === mId) || 
        (mTitle && String(cm.title || '').trim().toLowerCase() === mTitle)
      );

      if (matched) {
        const cmStatus = String(matched.status || '').toLowerCase();
        if (cmStatus === 'completed' || cmStatus === 'failed' || cmStatus === 'hidden') {
          return true;
        }
        if (matched.rewardClaimed === true) {
          return true;
        }
      }
    }

    return false;
  }

  /**
   * Filters out completed, failed, hidden, or reward-claimed missions from announcement structures.
   */
  public static filterActiveAnnouncements(announcement: any, campaignMissions: any[] = []): any {
    if (!announcement) return null;

    let announcementData = announcement;

    // Try parsing string if it's JSON
    if (typeof announcementData === 'string' && (announcementData.trim().startsWith('[') || announcementData.trim().startsWith('{'))) {
      try {
        const parsed = JSON.parse(announcementData);
        if (parsed) announcementData = parsed;
      } catch (e) {
        // keep as string
      }
    }

    if (Array.isArray(announcementData)) {
      const activeItems = announcementData.filter(m => !MissionUtil.isMissionInactiveOrClaimed(m, campaignMissions));
      return activeItems.length > 0 ? activeItems : null;
    }

    if (typeof announcementData === 'object' && announcementData !== null) {
      return MissionUtil.isMissionInactiveOrClaimed(announcementData, campaignMissions) ? null : announcementData;
    }

    if (typeof announcementData === 'string') {
      const rawStr = announcementData.trim();
      const extracted = MissionUtil.extractMissionsFromAnnouncement(rawStr);
      if (extracted.length > 0) {
        const activeExtracted = extracted.filter(m => !MissionUtil.isMissionInactiveOrClaimed(m, campaignMissions));
        if (activeExtracted.length === 0) {
          return null;
        }
      }

      // If mentions a mission that is completed/failed/rewardClaimed in campaignMissions, filter out specific lines
      if (campaignMissions && campaignMissions.length > 0) {
        const inactiveMissions = campaignMissions.filter(cm => {
          return cm.status === 'completed' || cm.status === 'failed' || cm.status === 'hidden' || cm.rewardClaimed === true;
        });

        if (inactiveMissions.length > 0) {
          const lines = rawStr.split('\n');
          const filteredLines = lines.filter(line => {
            const lineLower = line.toLowerCase();
            const matchesInactive = inactiveMissions.some(cm => {
              const cmTitle = String(cm.title || '').trim().toLowerCase();
              return cmTitle && lineLower.includes(cmTitle);
            });
            return !matchesInactive;
          });

          const joined = filteredLines.join('\n').trim();
          if (!joined) return null;
          return joined;
        }
      }

      return rawStr;
    }

    return null;
  }
}
