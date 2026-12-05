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
   * Formats an announcement string into clean line breaks with bullet points.
   */
  public static formatAsBulletedAnnouncement(text: string): string {
    if (!text || typeof text !== 'string') return '';
    const trimmed = text.trim();
    if (!trimmed) return '';

    // If the text already has multiple lines with bullet points, normalize spaces and return
    const existingLines = trimmed.split('\n').map(l => l.trim()).filter(Boolean);
    if (existingLines.length > 1 && existingLines.some(l => /^(\s*•|\s*\-|\s*\*)/.test(l))) {
      return existingLines.map(l => {
        if (/^(\s*•|\s*\-|\s*\*)/.test(l)) {
          return l.replace(/^(\s*•|\s*\-|\s*\*)\s*/, '• ');
        }
        return l;
      }).join('\n');
    }

    // Check if text is a single-line run-on with multiple [bracketed items]
    // Example: [Thông báo Chủ Thần: Nhiệm vụ chính] [ID: m_main] [Mục tiêu: ...] [Thưởng: ...]
    const bracketMatches = trimmed.match(/\[([^\]]+)\]/g);
    if (bracketMatches && bracketMatches.length >= 3) {
      const headerBlock = bracketMatches[0];
      const detailBlocks = bracketMatches.slice(1);

      // Check if details look like key-value pairs or sub-items
      const lines: string[] = [headerBlock];
      detailBlocks.forEach(block => {
        const inner = block.slice(1, -1).trim();
        lines.push(`• ${inner}`);
      });
      return lines.join('\n');
    }

    // Check if text has semicolons separating distinct reward/punishment actions
    // Example: [Thông báo Chủ Thần: Tiêu diệt Licker, nhận 500 điểm thưởng; Hoàn tất kịch bản, nhận 500 điểm]
    if (trimmed.includes(';') && (trimmed.toLowerCase().includes('thông báo') || trimmed.toLowerCase().includes('chủ thần'))) {
      const parts = trimmed.split(';').map(p => p.trim()).filter(Boolean);
      if (parts.length > 1) {
        const header = parts[0];
        const lines: string[] = [];
        if (header.startsWith('[') && !header.endsWith(']')) {
          lines.push(header + ']');
        } else {
          lines.push(header);
        }
        for (let i = 1; i < parts.length; i++) {
          let item = parts[i];
          if (item.endsWith(']')) item = item.slice(0, -1).trim();
          lines.push(`• ${item}`);
        }
        return lines.join('\n');
      }
    }

    return trimmed;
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

    const lines: string[] = [
      `[Thông báo Chủ Thần: ${missionType} - ${title}]`,
    ];
    if (mission.id) lines.push(`• ID: ${mission.id}`);
    if (mission.description && mission.description !== goal) {
      lines.push(`• Mô tả: ${mission.description}`);
    }
    lines.push(`• Mục tiêu: ${goal}`);
    if (mission.deadline) lines.push(`• Thời hạn: ${mission.deadline}`);
    if (mission.reward) lines.push(`• Phần thưởng: ${mission.reward}`);
    if (mission.failurePenalty || mission.penalty) {
      lines.push(`• Phạt thất bại: ${mission.failurePenalty || mission.penalty}`);
    }
    return lines.join('\n');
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
    return [
      `[00:00:00] ▶ CHỦ THẦN / GOD SYSTEM: [Nhiệm vụ chính: Sinh tồn tại ${worldName}]`,
      `• Số lượng thành viên tiểu đội: ${totalSquadCount} người`,
      `• Thân phận gán ghép / Vai trò: ${teamRole}`,
      `• Mục tiêu: ${mainGoal}`,
      `• Phần thưởng: 1.000 điểm thưởng`,
      `• Phạt thất bại: Tử vong / Khấu trừ 1.000 điểm thưởng nếu thất bại.`
    ].join('\n');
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
   * Strips outer system brackets or tags from announcement text and ensures bullet formatting.
  /**
   * Extracts server deduplication ID from a notification block if present.
   * Example: [ID: notif_turn5_1] or • ID: notif_turn5_1
   */
  public static extractNotificationId(text: string): string | null {
    if (!text || typeof text !== 'string') return null;
    const match = text.match(/(?:•|\*|-)?\s*ID(?:\s+thông\s+báo)?:\s*([^\s\n\r\]]+)/i) ||
                  text.match(/\[ID:\s*([^\]\n]+)\]/i) ||
                  text.match(/"id"\s*:\s*"([^"]+)"/i);
    return match ? match[1].trim() : null;
  }

  /**
   * Strips server notification IDs from notification text so they are NEVER shown on screen.
   */
  public static stripNotificationId(text: string): string {
    if (!text || typeof text !== 'string') return '';
    return text
      .split('\n')
      .filter(line => !/^\s*(?:•|\*|-)?\s*ID(?:\s+thông\s+báo|\s+notification)?:\s*[^\n\r]+/i.test(line) && !/^\s*\[ID:\s*[^\]]+\]\s*$/i.test(line))
      .join('\n')
      .replace(/\[ID:\s*[^\]]+\]/gi, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  /**
   * Cleans raw notice text, strips server ID (preventing screen display), strips forbidden meta-references, and normalizes bullet points.
   */
  public static cleanNoticeText(text: string): string {
    if (!text || typeof text !== 'string') return '';
    let cleaned = text.trim();

    // Strip forbidden meta text from announcements
    cleaned = cleaned.replace(/\[?(thông báo\s+)?(chế độ\s+địa\s+ngục|hell\s*mode(\s*-\s*bật)?|độ\s+khó\s+hell|ishellmode)[^\]\n]*\]?/gi, '');
    cleaned = cleaned.replace(/(chế độ\s+địa\s+ngục|hell\s*mode(\s*-\s*bật)?|độ\s+khó\s+hell|ishellmode)/gi, '');

    if (cleaned.startsWith('[CHỦ THẦN:') && cleaned.endsWith(']')) {
      cleaned = cleaned.substring(10, cleaned.length - 1).trim();
    } else if (cleaned.startsWith('[') && cleaned.endsWith(']') && !cleaned.includes('\n') && !cleaned.includes('] [')) {
      cleaned = cleaned.slice(1, -1).trim();
    }

    // STRIP SERVER DEDUPLICATION ID (DO NOT SHOW ID ON SCREEN)
    cleaned = this.stripNotificationId(cleaned);

    return this.formatAsBulletedAnnouncement(cleaned.trim());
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
   * Helper to normalize text for deduplication comparison (ignoring brackets, bullet symbols, and whitespace)
   */
  private static normalizeForComparison(text: string): string {
    return (text || '')
      .toLowerCase()
      .replace(/^[\[\s•\-\*▶▪]+/gm, '')
      .replace(/[\]\[]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /**
   * Deduplicates announcement blocks using server notification IDs and content hashes.
   */
  public static deduplicateAnnouncements(
    announcementInput: any,
    processedIdsSet: Set<string> = new Set()
  ): { uniqueAnnouncement: string | null; newIds: string[] } {
    const raw = this.normalize(announcementInput);
    if (!raw) return { uniqueAnnouncement: null, newIds: [] };

    const blocks = raw.split(/\n{2,}/).map(b => b.trim()).filter(Boolean);
    const uniqueBlocks: string[] = [];
    const newIds: string[] = [];

    for (const block of blocks) {
      const notifId = this.extractNotificationId(block);
      const norm = this.normalizeForComparison(block);

      let isDup = false;
      if (notifId && processedIdsSet.has(notifId)) {
        isDup = true;
      } else if (norm && processedIdsSet.has(norm)) {
        isDup = true;
      }

      if (!isDup) {
        if (notifId) {
          processedIdsSet.add(notifId);
          newIds.push(notifId);
        }
        if (norm) {
          processedIdsSet.add(norm);
        }
        uniqueBlocks.push(block);
      }
    }

    const uniqueAnnouncement = uniqueBlocks.length > 0 ? uniqueBlocks.join('\n\n') : null;
    return { uniqueAnnouncement, newIds };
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

    const existingNormalized = existingParts.map(p => this.normalizeForComparison(p.content));
    const resultsNormalized = new Set<string>();

    const addPart = (content: string) => {
      const notifId = this.extractNotificationId(content);
      const clean = this.cleanNoticeText(content);
      if (!clean) return;
      const norm = this.normalizeForComparison(clean);
      if (!norm) return;

      const alreadyInExisting = existingNormalized.some(e => e === norm || (norm.length > 20 && e.includes(norm)) || (e.length > 20 && norm.includes(e)));
      const alreadyInResults = resultsNormalized.has(norm) || (notifId ? resultsNormalized.has(notifId) : false);

      if (!alreadyInExisting && !alreadyInResults) {
        if (notifId) resultsNormalized.add(notifId);
        resultsNormalized.add(norm);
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
