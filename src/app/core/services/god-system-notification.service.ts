import { Injectable } from '@angular/core';

export type NotificationMessageType = 'mission' | 'reward_penalty' | 'settlement' | 'system_notice';

export interface UnifiedNotificationPayload {
  godSystemAnnouncement: string | null;
  lordGodAnnouncement: string | null;
  type?: NotificationMessageType;
}

@Injectable({
  providedIn: 'root',
})
export class GodSystemNotificationService {
  /**
   * Normalizes raw input from LLM JSON responses or state objects into a single clean announcement string.
   */
  public static normalize(raw: any): string | null {
    if (!raw) return null;

    let candidate: any = null;

    if (typeof raw === 'string') {
      candidate = raw;
    } else if (typeof raw === 'object') {
      candidate = raw.godSystemAnnouncement ?? raw.lordGodAnnouncement ?? raw.announcement ?? raw.godAnnouncement ?? null;
      if (!candidate && Array.isArray(raw)) {
        candidate = raw;
      }
    }

    if (!candidate) return null;

    if (typeof candidate === 'string') {
      const trimmed = candidate.trim();
      if (!trimmed || trimmed === 'null' || trimmed === 'undefined') return null;
      return trimmed;
    }

    if (Array.isArray(candidate)) {
      const parts = candidate
        .map(item => (typeof item === 'string' ? item.trim() : this.formatMissionNotice(item)))
        .filter(Boolean);
      return parts.length > 0 ? parts.join('\n\n') : null;
    }

    if (typeof candidate === 'object') {
      return this.formatMissionNotice(candidate);
    }

    return null;
  }

  /**
   * Synchronizes and attaches unified announcement fields to any payload object.
   * Ensures godSystemAnnouncement and lordGodAnnouncement are ALWAYS identical.
   */
  public static attachToPayload<T extends object>(
    payload: T,
    announcementInput: any
  ): T & UnifiedNotificationPayload {
    const cleanAnn = this.normalize(announcementInput);
    return {
      ...payload,
      godSystemAnnouncement: cleanAnn,
      lordGodAnnouncement: cleanAnn,
    };
  }

  /**
   * Formats a mission card or list of mission objects into a standardized God System notification string.
   */
  public static formatMissionNotice(mission: any): string {
    if (!mission || typeof mission !== 'object') return String(mission || '');

    if (Array.isArray(mission)) {
      return mission.map(m => this.formatMissionNotice(m)).join('\n\n');
    }

    const isMain = mission.isMainMission !== false && mission.isMain !== false && mission.type !== 'side';
    const missionType = isMain ? 'Nhiệm vụ chính' : 'Nhiệm vụ phụ';
    const title = mission.title || 'Không tên';
    const goal = mission.goal || mission.description || 'Sinh tồn';

    let msg = `**[${missionType}: ${title}]**\n`;
    if (mission.description) msg += `* **Mô tả**: ${mission.description}\n`;
    msg += `* **Mục tiêu**: ${goal}\n`;
    if (mission.deadline) msg += `* **Thời hạn**: ${mission.deadline}\n`;
    if (mission.reward) msg += `* **Thưởng**: ${mission.reward}\n`;
    if (mission.failurePenalty || mission.penalty) {
      msg += `* **Phạt thất bại**: ${mission.failurePenalty || mission.penalty}`;
    }
    return msg.trim();
  }

  /**
   * Formats standardized opening announcement for Event 1 when entering a campaign.
   */
  public static formatOpeningNotice(
    worldName: string,
    teamRole: string = 'Tiên phong',
    totalSquadCount: number = 1,
    mainGoal: string = 'Sinh tồn'
  ): string {
    return `[00:00:00] ▶ CHỦ THẦN / GOD SYSTEM: [Số lượng thành viên tiểu đội: ${totalSquadCount} người] [Vai trò: ${teamRole}] [Nhiệm vụ chính: Sinh tồn tại ${worldName}. Mục tiêu: ${mainGoal}. Phần thưởng: 1.000 điểm thưởng. Trừng phạt: Tử vong / Khấu trừ 1.000 điểm thưởng nếu thất bại.]`;
  }

  /**
   * Detects whether a string line represents a God System notice or announcement block.
   */
  public static isGodNoticeLine(line: string): boolean {
    if (!line || typeof line !== 'string') return false;
    const trimmed = line.trim();
    if (!trimmed) return false;

    const prefixMatch = /^(\[\d{1,2}:\d{2}(?::\d{2})?\]|\s*▶|\s*\[(?:CHỦ THẦN|THÔNG BÁO CHỦ THẦN|GOD SYSTEM|NHIỆM VỤ CHÍNH|NHIỆM VỤ PHỤ|HOÀN TẤT KẾT TOÁN|TÀI SẢN))/i.test(trimmed);
    if (prefixMatch) return true;

    if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
      const lower = trimmed.toLowerCase();
      return lower.includes('chủ thần') || lower.includes('nhiệm vụ') || lower.includes('thưởng') || lower.includes('phạt');
    }

    return false;
  }

  /**
   * Strips outer system brackets or tags from announcement text.
   */
  public static cleanNoticeText(text: string): string {
    if (!text || typeof text !== 'string') return '';
    let cleaned = text.trim();
    if (cleaned.startsWith('[CHỦ THẦN:') && cleaned.endsWith(']')) {
      cleaned = cleaned.substring(10, cleaned.length - 1).trim();
    } else if (cleaned.startsWith('[') && cleaned.endsWith(']') && !cleaned.includes('\n')) {
      cleaned = cleaned.slice(1, -1).trim();
    }
    return cleaned;
  }

  /**
   * Classifies the type of announcement message.
   */
  public static classifyMessage(content: string): NotificationMessageType {
    if (!content) return 'system_notice';
    const lower = content.toLowerCase();
    if (lower.includes('nhiệm vụ chính') || lower.includes('nhiệm vụ phụ')) return 'mission';
    if (lower.includes('hoàn tất kết toán') || lower.includes('kết toán chiến dịch')) return 'settlement';
    if (lower.includes('điểm thưởng') || lower.includes('chi tiết phụ tuyến') || lower.includes('thưởng') || lower.includes('phạt')) return 'reward_penalty';
    return 'system_notice';
  }

  /**
   * Parses raw announcement data into structured rendering items for UI consumption.
   */
  public static extractRenderableParts(
    announcementData: any,
    existingParts: Array<{ type: string; content: string }> = []
  ): Array<{ type: 'lord-god-announcement'; content: string }> {
    const results: Array<{ type: 'lord-god-announcement'; content: string }> = [];
    if (!announcementData) return results;

    const addPart = (content: string) => {
      const clean = this.cleanNoticeText(content);
      if (clean && !existingParts.some(p => p.content === clean) && !results.some(r => r.content === clean)) {
        results.push({ type: 'lord-god-announcement', content: clean });
      }
    };

    if (typeof announcementData === 'string') {
      addPart(announcementData);
    } else if (Array.isArray(announcementData)) {
      announcementData.forEach(item => {
        if (typeof item === 'string') {
          addPart(item);
        } else if (typeof item === 'object' && item !== null) {
          addPart(this.formatMissionNotice(item));
        }
      });
    } else if (typeof announcementData === 'object' && announcementData !== null) {
      addPart(this.formatMissionNotice(announcementData));
    }

    return results;
  }

  public normalize(raw: any): string | null {
    return GodSystemNotificationService.normalize(raw);
  }

  public attachToPayload<T extends object>(payload: T, announcementInput: any): T & UnifiedNotificationPayload {
    return GodSystemNotificationService.attachToPayload(payload, announcementInput);
  }

  public formatMissionNotice(mission: any): string {
    return GodSystemNotificationService.formatMissionNotice(mission);
  }

  public formatOpeningNotice(worldName: string, teamRole?: string, totalSquadCount?: number, mainGoal?: string): string {
    return GodSystemNotificationService.formatOpeningNotice(worldName, teamRole, totalSquadCount, mainGoal);
  }

  public isGodNoticeLine(line: string): boolean {
    return GodSystemNotificationService.isGodNoticeLine(line);
  }

  public cleanNoticeText(text: string): string {
    return GodSystemNotificationService.cleanNoticeText(text);
  }

  public classifyMessage(content: string): NotificationMessageType {
    return GodSystemNotificationService.classifyMessage(content);
  }

  public extractRenderableParts(
    announcementData: any,
    existingParts: Array<{ type: string; content: string }> = []
  ): Array<{ type: 'lord-god-announcement'; content: string }> {
    return GodSystemNotificationService.extractRenderableParts(announcementData, existingParts);
  }
}
