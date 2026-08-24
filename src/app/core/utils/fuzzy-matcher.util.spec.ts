import { describe, it, expect } from 'vitest';
import { FuzzyMatcherUtil, CanonicalEntity, ExtractedEntityRaw } from './fuzzy-matcher.util';

describe('FuzzyMatcherUtil', () => {
  it('normalizes Vietnamese text and removes diacritics', () => {
    const raw = '  T-Virus (Chủng Gốc)  ';
    const normalized = FuzzyMatcherUtil.normalize(raw);
    expect(normalized).toBe('t-virus chung goc');
  });

  it('calculates string similarity with high accuracy for typos and slight variations', () => {
    const score1 = FuzzyMatcherUtil.calculateSimilarity('T-Virus', 'T-Vyrus');
    expect(score1).toBeGreaterThan(0.8);

    const score2 = FuzzyMatcherUtil.calculateSimilarity('Trịnh Xá', 'Trinh Xa');
    expect(score2).toBe(1.0); // normalized matches exactly

    const score3 = FuzzyMatcherUtil.calculateSimilarity('Súng Lục Sa Mạc', 'Desert Eagle');
    expect(score3).toBeLessThan(0.5);
  });

  it('finds best matching canonical entity in ledger', () => {
    const ledger: CanonicalEntity[] = [
      {
        id: 'c-1',
        name: 'Trịnh Xá',
        aliases: ['Đội Trưởng', 'Zheng Zha'],
        kind: 'npc',
        description: 'Đội trưởng Trung Châu Đội',
        tags: ['protagonist'],
        weight: 10,
        confidence: 1.0,
      },
      {
        id: 'c-2',
        name: 'Súng Lục Sa Mạc',
        aliases: ['Desert Eagle'],
        kind: 'item',
        description: 'Khẩu súng lục uy lực lớn',
        tags: ['item', 'gun'],
        weight: 5,
        confidence: 0.95,
      },
    ];

    // Match via alias
    const matchByAlias = FuzzyMatcherUtil.findBestMatch('Desert Eagle', ledger);
    expect(matchByAlias).toBeDefined();
    expect(matchByAlias?.entity.id).toBe('c-2');
    expect(matchByAlias?.score).toBe(1.0);

    // Match via fuzzy name
    const matchByName = FuzzyMatcherUtil.findBestMatch('Trinh Xa', ledger);
    expect(matchByName).toBeDefined();
    expect(matchByName?.entity.id).toBe('c-1');
    expect(matchByName?.score).toBe(1.0);
  });

  it('filters out low-confidence entities below threshold', () => {
    const initialLedger: CanonicalEntity[] = [];
    const rawEntities: ExtractedEntityRaw[] = [
      {
        name: 'Nữ Thần Ánh Sáng',
        type: 'god_system',
        description: 'Thần linh hư cấu',
        confidence_score: 0.70, // Below 0.85 default threshold
      },
      {
        name: 'T-Virus',
        type: 'lore',
        description: 'Virus gây đột biến',
        confidence_score: 0.96, // Above 0.85
      },
    ];

    const result = FuzzyMatcherUtil.mergeIntoLedger(initialLedger, rawEntities, 0.85);

    expect(result.filteredCount).toBe(1);
    expect(result.newCount).toBe(1);
    expect(result.updatedLedger.length).toBe(1);
    expect(result.updatedLedger[0].name).toBe('T-Virus');
  });

  it('merges new aliases and enriches existing entities without duplicating', () => {
    const initialLedger: CanonicalEntity[] = [
      {
        id: 'c-1',
        name: 'Trịnh Xá',
        aliases: ['Đội Trưởng'],
        kind: 'npc',
        description: 'Tân thủ vừa vào trò chơi.',
        tags: ['protagonist'],
        weight: 5,
        confidence: 0.9,
      },
    ];

    const newExtracted: ExtractedEntityRaw[] = [
      {
        name: 'Trịnh Xá',
        aliases: ['Zheng Zha', 'Đội Trưởng Trung Châu'],
        type: 'npc',
        description: 'Đã mở khóa Cơ Duyên Chi Khóa bậc 1 và trở thành đội trưởng đáng tin cậy.',
        confidence_score: 0.98,
        significance: 'Trụ cột sức mạnh của đội.',
      },
    ];

    const result = FuzzyMatcherUtil.mergeIntoLedger(initialLedger, newExtracted, 0.85);

    expect(result.mergedCount).toBe(1);
    expect(result.newCount).toBe(0);
    expect(result.updatedLedger.length).toBe(1);

    const merged = result.updatedLedger[0];
    expect(merged.aliases).toContain('Zheng Zha');
    expect(merged.aliases).toContain('Đội Trưởng');
    expect(merged.significance).toBe('Trụ cột sức mạnh của đội.');
    expect(merged.description).toContain('Cơ Duyên Chi Khóa');
  });
});
