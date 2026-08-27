export interface ParsedMission {
  id?: string;
  title: string;
  description?: string;
  goal: string;
  deadline?: string;
  reward?: string;
  failurePenalty?: string;
  isMainMission: boolean;
  status?: 'active' | 'completed' | 'failed' | 'hidden';
  progressPercentage?: number;
}

/**
 * Extracts list of parsed missions from the godSystemAnnouncement field.
 * Supports both standard mission arrays (new JSON format) and flat strings (legacy bracket format).
 */
export function extractMissionsFromAnnouncement(announcement: any): ParsedMission[] {
  if (!announcement) return [];

  // If the announcement is already a parsed array of missions from JSON
  if (Array.isArray(announcement)) {
    return announcement
      .filter((item: any) => item && typeof item === 'object' && item.title)
      .map((item: any) => {
        let status: 'active' | 'completed' | 'failed' | 'hidden' = 'active';
        const st = String(item.status || '').toLowerCase();
        if (st.includes('done') || st.includes('complete') || st.includes('thành')) {
          status = 'completed';
        } else if (st.includes('fail') || st.includes('bại')) {
          status = 'failed';
        }

        let progressPercentage: number | undefined;
        if (item.progressPercentage !== undefined && item.progressPercentage !== null) {
          const parsedNum = Number(item.progressPercentage);
          if (!isNaN(parsedNum)) {
            progressPercentage = parsedNum;
          }
        }

        return {
          id: item.id || undefined,
          title: String(item.title || '').trim(),
          description: item.description ? String(item.description).trim() : undefined,
          goal: String(item.goal || item.description || 'Sống sót và hoàn thành chỉ thị.').trim(),
          deadline: item.deadline ? String(item.deadline).trim() : undefined,
          reward: item.reward ? String(item.reward).trim() : undefined,
          failurePenalty: item.failurePenalty ? String(item.failurePenalty).trim() : undefined,
          isMainMission: item.isMainMission === true || String(item.isMainMission).toLowerCase() === 'true',
          status,
          progressPercentage
        };
      });
  }

  // If the announcement is a legacy-formatted string
  if (typeof announcement === 'string') {
    const single = parseMissionFromAnnouncement(announcement);
    if (single) {
      return [single];
    }
  }

  return [];
}

/**
 * Parses Lord God (Chủ Thần) announcement strings to extract structured mission card attributes.
 * Works with both nested and flat square bracket formats.
 */
export function parseMissionFromAnnouncement(announcement: string): ParsedMission | null {
  if (!announcement || typeof announcement !== 'string') return null;

  const lowerAnn = announcement.toLowerCase();
  if (!lowerAnn.includes('chủ thần')) return null;

  let title = '';
  let isMainMission = true;

  const mainMatch = announcement.match(/\[Nhiệm vụ chính:\s*([^\]]+)\]/i);
  const subMatch = announcement.match(/\[Nhiệm vụ phụ:\s*([^\]]+)\]/i);

  if (mainMatch) {
    title = mainMatch[1].trim();
    isMainMission = true;
  } else if (subMatch) {
    title = subMatch[1].trim();
    isMainMission = false;
  } else {
    const godMatch = announcement.match(/\[Thông báo Chủ Thần:\s*([^\]\[:]+)/i);
    if (godMatch) {
      title = godMatch[1].trim();
    }
  }

  let goal = '';
  const goalMatch = announcement.match(/\[Mục tiêu:\s*([^\]]+)\]/i);
  if (goalMatch) {
    goal = goalMatch[1].trim();
  }

  let description = '';
  const descMatch = announcement.match(/\[Bối cảnh:\s*([^\]]+)\]/i) || 
                    announcement.match(/\[Mô tả:\s*([^\]]+)\]/i);
  if (descMatch) {
    description = descMatch[1].trim();
  }

  let deadline = '';
  const deadlineMatch = announcement.match(/\[Thời hạn:\s*([^\]]+)\]/i) || 
                       announcement.match(/\[Thời gian:\s*([^\]]+)\]/i);
  if (deadlineMatch) {
    deadline = deadlineMatch[1].trim();
  }

  let reward = '';
  const rewardMatch = announcement.match(/\[Thưởng:\s*([^\]]+)\]/i) ||
                       announcement.match(/\[Phần thưởng:\s*([^\]]+)\]/i);
  if (rewardMatch) {
    reward = rewardMatch[1].trim();
  }

  let failurePenalty = '';
  const penaltyMatch = announcement.match(/\[Phạt thất bại:\s*([^\]]+)\]/i) ||
                        announcement.match(/\[Phạt:\s*([^\]]+)\]/i) ||
                        announcement.match(/\[Hình phạt:\s*([^\]]+)\]/i);
  if (penaltyMatch) {
    failurePenalty = penaltyMatch[1].trim();
  }

  // Strip brackets that might have been captured
  title = title.replace(/[\[\]]/g, '').trim();
  goal = goal.replace(/[\[\]]/g, '').trim();
  description = description.replace(/[\[\]]/g, '').trim();
  deadline = deadline.replace(/[\[\]]/g, '').trim();
  reward = reward.replace(/[\[\]]/g, '').trim();
  failurePenalty = failurePenalty.replace(/[\[\]]/g, '').trim();

  if (title) {
    return {
      title,
      description: description || undefined,
      goal: goal || 'Sống sót và hoàn thành chỉ thị.',
      deadline: deadline || undefined,
      reward: reward || 'Điểm thưởng',
      failurePenalty: failurePenalty || undefined,
      isMainMission
    };
  }

  return null;
}
