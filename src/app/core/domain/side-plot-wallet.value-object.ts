import { SidePlotRankEnum } from '../enums/story.enums.js';

export type SidePlotMap = Record<SidePlotRankEnum, number>;

export class SidePlotWallet {
  private ranks: SidePlotMap;

  constructor(initialRanks?: Partial<SidePlotMap>) {
    this.ranks = {
      [SidePlotRankEnum.F]: initialRanks?.F || 0,
      [SidePlotRankEnum.D]: initialRanks?.D || 0,
      [SidePlotRankEnum.C]: initialRanks?.C || 0,
      [SidePlotRankEnum.B]: initialRanks?.B || 0,
      [SidePlotRankEnum.A]: initialRanks?.A || 0,
      [SidePlotRankEnum.S]: initialRanks?.S || 0,
      [SidePlotRankEnum.SS]: initialRanks?.SS || 0,
      [SidePlotRankEnum.SSS]: initialRanks?.SSS || 0,
    };
    this.consolidate();
  }

  /**
   * Applies changes to the side plot wallet and automatically consolidates according to Canon v6.11:
   * 2 F -> 1 D, 2 D -> 1 C, 2 C -> 1 B, 2 B -> 1 A, 3 A -> 1 S, 3 S -> 1 SS, 3 SS -> 1 SSS.
   */
  public addRewards(change?: Partial<Record<string, number>>): void {
    if (!change || typeof change !== 'object') return;

    for (const key of Object.keys(change)) {
      const rankKey = key.toUpperCase() as SidePlotRankEnum;
      if (this.ranks[rankKey] !== undefined && typeof change[key] === 'number') {
        this.ranks[rankKey] = Math.max(0, this.ranks[rankKey] + change[key]);
      }
    }
    this.consolidate();
  }

  /**
   * Consolidates rank details according to Canon v6.11 exchange rules.
   */
  public consolidate(): void {
    if (this.ranks.F >= 2) { this.ranks.D += Math.floor(this.ranks.F / 2); this.ranks.F %= 2; }
    if (this.ranks.D >= 2) { this.ranks.C += Math.floor(this.ranks.D / 2); this.ranks.D %= 2; }
    if (this.ranks.C >= 2) { this.ranks.B += Math.floor(this.ranks.C / 2); this.ranks.C %= 2; }
    if (this.ranks.B >= 2) { this.ranks.A += Math.floor(this.ranks.B / 2); this.ranks.B %= 2; }
    if (this.ranks.A >= 3) { this.ranks.S += Math.floor(this.ranks.A / 3); this.ranks.A %= 3; }
    if (this.ranks.S >= 3) { this.ranks.SS += Math.floor(this.ranks.S / 3); this.ranks.S %= 3; }
    if (this.ranks.SS >= 3) { this.ranks.SSS += Math.floor(this.ranks.SS / 3); this.ranks.SS %= 3; }
  }

  public getRankCount(rank: SidePlotRankEnum): number {
    return this.ranks[rank] || 0;
  }

  public toJSON(): SidePlotMap {
    return { ...this.ranks };
  }
}
