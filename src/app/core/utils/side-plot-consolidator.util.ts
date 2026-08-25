import { SidePlotRankEnum } from '../enums/story.enums.js';

export class SidePlotConsolidatorUtil {
  public static consolidate(current: Record<string, number>, change?: Record<string, number>): Record<string, number> {
    const ranks = ['F', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];
    const res: Record<string, number> = { F: 0, D: 0, C: 0, B: 0, A: 0, S: 0, SS: 0, SSS: 0, ...current };
    
    if (change && typeof change === 'object') {
      for (const r of ranks) {
        if (typeof change[r] === 'number') {
          res[r] = Math.max(0, (res[r] || 0) + change[r]);
        }
      }
    }

    // Canon v6.11 rank consolidation rules
    if (res.F >= 2) { res.D += Math.floor(res.F / 2); res.F %= 2; }
    if (res.D >= 2) { res.C += Math.floor(res.D / 2); res.D %= 2; }
    if (res.C >= 2) { res.B += Math.floor(res.C / 2); res.C %= 2; }
    if (res.B >= 2) { res.A += Math.floor(res.B / 2); res.B %= 2; }
    if (res.A >= 3) { res.S += Math.floor(res.A / 3); res.A %= 3; }
    if (res.S >= 3) { res.SS += Math.floor(res.S / 3); res.SS %= 3; }
    if (res.SS >= 3) { res.SSS += Math.floor(res.SS / 3); res.SS %= 3; }

    return res;
  }
}
