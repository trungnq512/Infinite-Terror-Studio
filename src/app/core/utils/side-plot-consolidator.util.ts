import { SidePlotRankEnum } from '../enums/story.enums.js';

export function isAssetOrCurrencyItem(name: string): boolean {
  if (!name || typeof name !== 'string') return false;
  const lower = name.toLowerCase().trim();
  return (
    lower.includes('chi tiết phụ tuyến') ||
    lower.includes('phụ tuyến') ||
    lower.includes('side plot') ||
    lower.includes('side-plot') ||
    lower.includes('điểm thưởng') ||
    lower.includes('reward point') ||
    lower.includes('mảnh vỡ ký ức') ||
    lower.includes('mảnh ghép gen')
  );
}

export class SidePlotConsolidatorUtil {
  public static isAssetOrCurrencyItem(name: string): boolean {
    return isAssetOrCurrencyItem(name);
  }

  public static consolidate(current: Record<string, number>, change?: any): Record<string, number> {
    const ranks = ['F', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];
    const res: Record<string, number> = { F: 0, D: 0, C: 0, B: 0, A: 0, S: 0, SS: 0, SSS: 0, ...current };
    
    // 1. If change is a Record object
    if (change && typeof change === 'object' && !Array.isArray(change)) {
      for (const r of ranks) {
        if (typeof change[r] === 'number') {
          res[r] = Math.max(0, (res[r] || 0) + change[r]);
        }
      }
    }

    // 2. If change is a string (e.g. announcement text or reward string)
    if (typeof change === 'string') {
      const parsedFromText = SidePlotConsolidatorUtil.parseSidePlotFromString(change);
      for (const r of ranks) {
        if (parsedFromText[r]) {
          res[r] = Math.max(0, (res[r] || 0) + parsedFromText[r]);
        }
      }
    }

    // Canon v6.11 rank consolidation rules
    if (res.F >= 2) { res.D += Math.floor(res.F / 2); res.F %= 2; }
    if (res.D >= 2) { res.C += Math.floor(res.D / 2); res.D %= 2; }
    if (res.C >= 2) { res.B += Math.floor(res.C / 2); res.B %= 2; }
    if (res.B >= 2) { res.A += Math.floor(res.B / 2); res.B %= 2; }
    if (res.A >= 3) { res.S += Math.floor(res.A / 3); res.A %= 3; }
    if (res.S >= 3) { res.SS += Math.floor(res.S / 3); res.SS %= 3; }
    if (res.SS >= 3) { res.SSS += Math.floor(res.SS / 3); res.SS %= 3; }

    return res;
  }

  public static parseSidePlotFromString(text: string): Record<string, number> {
    const result: Record<string, number> = {};
    if (!text || typeof text !== 'string') return result;

    // Matches patterns like: "1 Chi tiết phụ tuyến cấp D", "2 Chi tiết phụ tuyến cấp B", "Chi tiết phụ tuyến cấp C", "Chi tiết phụ tuyến D"
    const regex = /(\d+)?\s*(?:chi tiết phụ tuyến|phụ tuyến|chi tiết)\s*(?:cấp)?\s*([FDCBAS]|SS|SSS)\b/gi;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(text)) !== null) {
      const count = match[1] ? parseInt(match[1], 10) : 1;
      const rank = match[2].toUpperCase();
      result[rank] = (result[rank] || 0) + count;
    }

    // Fallback: match "Rank D", "Cấp D" in announcements with reward context
    if (Object.keys(result).length === 0) {
      const rankOnlyRegex = /(?:thưởng|phần thưởng|hoàn thành|phụ tuyến)[^.!\n]*?(\d+)?\s*(?:chi tiết|cấp)\s*([FDCBAS]|SS|SSS)\b/gi;
      while ((match = rankOnlyRegex.exec(text)) !== null) {
        const count = match[1] ? parseInt(match[1], 10) : 1;
        const rank = match[2].toUpperCase();
        result[rank] = (result[rank] || 0) + count;
      }
    }

    return result;
  }

  public static parseRewardPointsFromString(text: string): number {
    if (!text || typeof text !== 'string') return 0;
    // Matches patterns like "1.000 điểm thưởng", "1000 điểm", "500 điểm"
    const match = text.match(/([\d\.]+)\s*đọc?m\s*(?:thưởng)?/i) ||
                  text.match(/thưởng:?\s*([\d\.]+)\s*đọc?m/i) ||
                  text.match(/([\d\.]+)\s*điểm\s*(?:thưởng)?/i);
    if (match) {
      const cleanNum = match[1].replace(/\./g, '');
      const parsed = parseInt(cleanNum, 10);
      if (!isNaN(parsed) && parsed > 0) return parsed;
    }
    return 0;
  }
}
