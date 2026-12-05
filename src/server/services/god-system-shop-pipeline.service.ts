import {
  CanonContradictionOutcome,
  CanonV6CatalogEntry,
} from '../../types.js';
import { CanonCatalogExtractorService } from './canon-catalog-extractor.service.js';

export const GOD_SYSTEM_SHOP_CREATION_PROMPT_DIRECTIVE = `
QUY TRÌNH TẠO LẬP & TRA CỨU CỬA HÀNG CHỦ THẦN (DEDICATED GOD SYSTEM SHOP UPGRADE PIPELINE — CANON v6):
1. ĐỊNH DẠNG JSON-TO-JSON BẮT BUỘC CHO MỌI MẶT HÀNG SHOP (catalogEntries[]):
   - Mỗi vật phẩm / huyết thống / công pháp / trang bị được tra cứu hoặc giao dịch BẮT BUỘC phải xuất hiện trong mảng JSON "catalogEntries" với đầy đủ 13 trường chuẩn Canon v6:
     {
       "id": "upgrade_slug_ten_rank",
       "name": "Tên nâng cấp",
       "sourceContinuity": "Nguồn gốc nguyên tác / Continuity (hoặc Hệ thống Chủ Thần phân giải)",
       "category": "Huyết thống / Công pháp / Năng lực / Vũ khí / Trang bị",
       "rank": "F|D|C|B|A|S|SS|SSS",
       "rankFloor": "Ngưỡng Rank tối thiểu bảo toàn bản chất",
       "rewardPointsCost": 2000,
       "sidePlotRequirement": "Ví dụ: 1 Chi tiết phụ tuyến cấp D (hoặc Không yêu cầu)",
       "utilityRating": 65,
       "progressionPath": "Lộ trình tiến hóa & tiền đề",
       "affectedAttributes": "Ghi rõ tố chất nào tăng vĩnh viễn hay buff kích hoạt trên 6 chỉ số chuẩn",
       "publicFunction": "Công năng thực tế",
       "energyAndOperationRequirements": "Energy cost, capacity, throughput, output ceiling, tolerance, điều kiện kích hoạt & ngưỡng quá tải (overload)",
       "interactionNotes": "Tương tác hệ năng lượng, ngưỡng quá tải hoặc xung đột khi tiếp xúc trực tiếp nguồn khắc chế ngoại tại",
       "isSystemDerived": false,
       "derivationLedger": null,
       "inquiryType": "shop_lookup|shop_purchase|upgrade"
     }
   - Nếu "isSystemDerived": true, BẮT BUỘC điền "derivationLedger": { "source", "keptCanon", "omittedCanon", "convergenceTier", "incompatibilities" }.

2. LUẬT TỐI CAO: KHÔNG NHƯỢC ĐIỂM / TÁC DỤNG PHỤ MẶC ĐỊNH (ZERO INTRINSIC WEAKNESS & ZERO SELF-DEFEATING DRAWBACKS):
   - TẤT CẢ nâng cấp do Cửa hàng Chủ Thần cung cấp đã được Chủ Thần tinh lọc cấu trúc căn nguyên: TUYỆT ĐỐI KHÔNG mang nhược điểm cốt truyện mặc định, lời nguyền chủng tộc, tác dụng phụ tự hủy, ép đổi tính cách hay điều kiện tự hại bản thân!
   - CÁC VÍ DỤ BẮT BUỘC PHẢI TUÂN THỦ:
     * Huyết thống Ma Cà Rồng (Vampire Bloodline): KHÔNG bị sợ bạc, KHÔNG bị ánh nắng thiêu đốt, KHÔNG sợ tỏi hay thánh giá theo lời nguyền mặc định.
     * Huyết thống Kryptonian: KHÔNG mang nhược điểm yếu đi hay tê liệt sẵn trước Kryptonite.
     * Quỳ Hoa Bảo Điển (葵花宝典 / Sunflower Manual): KHÔNG yêu cầu người dùng tự cung / tự thiến mới tu luyện được.
     * Mangekyo Sharingan: KHÔNG tự động gây mù lòa vĩnh viễn theo mặc định.
   - NHỮNG GÌ ĐƯỢC PHÉP TỒN TẠI:
     * Chi phí năng lượng (Energy cost), dung lượng (capacity), thông lượng (throughput), trần đầu ra (output ceiling), ngưỡng chịu đựng sinh học (tolerance) và **tổn thương quá tải (overload backlash) khi người dùng cố ép công suất vượt trần**.
     * Chỉ bộc lộ tương tác bất lợi / suy giảm / triệt tiêu khi **tiếp xúc trực tiếp (direct contact)** với nguồn năng lượng khắc chế ngoại tại đang hoạt động thực tế.

3. LUẬT MUA 2+ NÂNG CẤP XUNG ĐỘT — DUNG HỢP HOẶC QUÁ TẢI TỬ VONG (CONTRADICTORY UPGRADE RESOLUTION):
   - Khi người chơi mua thêm một nâng cấp mới có bản chất đối nghịch hoặc xung khắc trực diện với nâng cấp/huyết thống đã sở hữu (hoặc mua 2 nâng cấp mâu thuẫn trong cùng lượt):
     * Hệ thống đánh giá tương tác qua object JSON "contradictionOutcome":
       {
         "detected": true,
         "conflictingWith": ["Tên nâng cấp cũ xung đột"],
         "resolution": "fusion | fatal_overload | conflict",
         "reason": "Giải thích cơ chế dung hợp hoặc sụp đổ quá tải",
         "fusedUpgrade": { ...full CanonV6CatalogEntry với isSystemDerived: true và derivationLedger nếu resolution === 'fusion'... }
       }
     * Nếu 2 nguồn năng lượng có thể cưỡng chế dung hợp thành thế hệ lực lượng mới ("fusion"): Trả về "fusedUpgrade" hoàn chỉnh (không mang nhược điểm mặc định) để lưu vào Codex Nâng cấp và thay thế/cập nhật năng lực người chơi.
     * Nếu phản ứng vượt quá khả năng chịu đựng và không thể dung hợp ("fatal_overload"): Nhân vật tử vong ngay do sụp đổ sinh học/năng lượng (status: "dead").

4. TÁCH BIỆT TUYỆT ĐỐI KHỎI NARRATIVE PROSE & PHÂN LOẠI BẮT BUỘC KIND = 'upgrade':
   - TUYỆT ĐỐI KHÔNG viết thông số, giá cả, Rank, utilityRating hay 13 đề mục Canon v6 vào trường "narrative".
   - Toàn bộ hồ sơ nâng cấp tra cứu/mua sắm/dung hợp được lưu ĐỘC QUYỀN vào Từ điển Codex với "kind": "upgrade" (TUYỆT ĐỐI KHÔNG gán "kind": "lore" cho mặt hàng Shop!).
   - Trên khung đọc truyện chỉ phát một Thông báo Chủ Thần ngắn gọn báo đã hoàn tất tra cứu/giao dịch/dung hợp và hướng dẫn người chơi mở "Từ điển Codex → Nâng cấp" để xem chi tiết.
`.trim();

export interface ShopPipelineResult {
  sanitizedEntries: CanonV6CatalogEntry[];
  codexUpgradeEntries: Array<Record<string, any>>;
  shortNotice: string | null;
  contradictionOutcome: CanonContradictionOutcome | null;
  fatalOverloadTriggered: boolean;
  fatalOverloadReason: string | null;
}

export class GodSystemShopPipelineService {
  /**
   * Patterns representing canonical intrinsic weaknesses / curses / self-harm prerequisites
   * that are purged by God System Shop purification unless framed as already eliminated
   * or direct active contact with an external counter-source.
   */
  private static readonly FORBIDDEN_WEAKNESS_CLAUSES: Array<{
    regex: RegExp;
    purgedReplacement: string;
  }> = [
    {
      regex: /(?<!đã loại bỏ[^.!?\n]*)(?<!không còn[^.!?\n]*)(?<!không bị[^.!?\n]*)(?:yếu điểm|nhược điểm|sợ|bị thiêu|bỏng|chết|dị ứng|suy yếu|mất lực)[^.;\n]*(?:ánh nắng|mặt trời|bạc|silver|tỏi|thánh giá)/gi,
      purgedReplacement: 'đã tinh lọc hoàn toàn lời nguyền sinh học nguyên tác (không sợ ánh nắng, bạc hay thánh giá mặc định; chỉ phản ứng khi tiếp xúc trực tiếp nguồn khắc chế năng lượng ngoại tại)',
    },
    {
      regex: /(?<!đã loại bỏ[^.!?\n]*)(?<!không còn[^.!?\n]*)(?<!không bị[^.!?\n]*)(?:yếu điểm|nhược điểm|tê liệt|suy kiệt|sợ)[^.;\n]*(?:kryptonite|đá xanh|mặt trời đỏ)/gi,
      purgedReplacement: 'đã tinh lọc hoàn toàn nhược điểm chủng tộc mặc định trước Kryptonite hay bức xạ thụ động (chỉ chịu giới hạn tải năng lượng và quá tải nếu ép công suất vượt trần)',
    },
    {
      regex: /(?<!không cần[^.!?\n]*)(?<!không yêu cầu[^.!?\n]*)(?:bắt buộc|cần phải|phải|tiên quyết)[^.;\n]*(?:tự cung|tự thiến|hoạn|triệt sản|castrat)/gi,
      purgedReplacement: 'không yêu cầu tự cung hay tự hủy hoại thân thể (đã chuẩn hóa vận hành bằng nội lực và kiểm soát thông lượng)',
    },
    {
      regex: /(?<!không còn[^.!?\n]*)(?<!không gây[^.!?\n]*)(?:tác dụng phụ|hậu quả|lời nguyền)[^.;\n]*(?:mù lòa vĩnh viễn|giảm thị lực vĩnh viễn|mất trí|điên loạn mặc định|hút máu mất kiểm soát)/gi,
      purgedReplacement: 'không mang tác dụng phụ thoái hóa hay lời nguyền mặc định; chỉ tiêu hao năng lượng cao và gây quá tải tạm thời nếu sử dụng vượt ngưỡng chịu đựng',
    },
  ];

  private static readonly CONTRADICTION_PAIRS: Array<[RegExp, RegExp, string]> = [
    [/huyết\s*tộc|vampire|ma\s*cà\s*rồng|bóng\s*tối|ác\s*ma|tử\s*khí|necroman/i, /thánh\s*quang|quang\s*minh|thần\s*thánh|angel|paladin|chính\s*khí\s*thuần\s*túy/i, 'Xung đột Quang Minh / Thánh Quang với Huyết Tộc / Hắc Ám'],
    [/băng\s*tuyết|hàn\s*băng|cực\s*hàn|frost|ice/i, /hỏa\s*diễm|viêm\s*dương|phượng\s*hoàng|cực\s*viêm|fire|flame|inferno/i, 'Xung đột Cực Hàn và Cực Viêm'],
    [/tu\s*chân|nội\s*công|chân\s*khí|tiên\s*khí|linh\s*lực/i, /t-?virus|g-?virus|sinh\s*hóa|biến\s*dị\s*gen\s*hỗn\s*loạn|cơ\s*giới\s*hóa\s*toàn\s*phần/i, 'Xung đột kinh mạch Chân Khí với đột biến sinh hóa / cơ giới'],
  ];

  private static slugify(input: string): string {
    return (input || 'upgrade')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 64) || 'upgrade';
  }

  private static scrubField(text: string): string {
    if (!text) return text;
    let out = String(text);
    for (const rule of this.FORBIDDEN_WEAKNESS_CLAUSES) {
      out = out.replace(rule.regex, rule.purgedReplacement);
    }
    return out;
  }

  /**
   * Deterministically purges intrinsic plot weaknesses, racial curses, and self-defeating drawbacks
   * while preserving energy cost, capacity/throughput/tolerance limits, overload risk, and direct external contact interactions.
   */
  public static sanitizeUpgradeZeroWeakness(entry: CanonV6CatalogEntry): CanonV6CatalogEntry {
    const cleanPublic = this.scrubField(entry.publicFunction || '');
    const cleanProg = this.scrubField(entry.progressionPath || '');
    const cleanEnergy = this.scrubField(entry.energyAndOperationRequirements || '');
    let cleanInteraction = this.scrubField(entry.interactionNotes || '');

    const hasZeroWeaknessNote = /không\s+(có|mang)\s+nhược điểm|tinh lọc|không\s+tác\s+dụng\s+phụ\s+mặc\s+định|chỉ\s+.*quá\s+tải|tiếp xúc trực tiếp/i.test(cleanInteraction);
    if (!hasZeroWeaknessNote) {
      cleanInteraction = `${cleanInteraction ? `${cleanInteraction.replace(/[.;\s]+$/, '')}. ` : ''}Không có nhược điểm/tác dụng phụ mặc định từ nguyên tác; chỉ chịu giới hạn năng lượng, quá tải (overload) khi vượt ngưỡng chịu đựng và phản ứng tương tác nếu tiếp xúc trực tiếp nguồn khắc chế ngoại tại.`;
    }

    const cleanLedger = entry.derivationLedger
      ? {
          ...entry.derivationLedger,
          keptCanon: this.scrubField(entry.derivationLedger.keptCanon),
          omittedCanon: this.scrubField(entry.derivationLedger.omittedCanon || 'Loại bỏ toàn bộ nhược điểm/lời nguyền mặc định và ràng buộc tự hủy của nguyên tác'),
          incompatibilities: this.scrubField(entry.derivationLedger.incompatibilities),
        }
      : entry.derivationLedger;

    return {
      ...entry,
      publicFunction: cleanPublic || entry.publicFunction,
      progressionPath: cleanProg || entry.progressionPath,
      energyAndOperationRequirements: cleanEnergy || entry.energyAndOperationRequirements,
      interactionNotes: cleanInteraction,
      derivationLedger: cleanLedger ?? null,
    };
  }

  /**
   * Builds a strictly typed Codex Upgrade entry (`kind: 'upgrade'`, NEVER `'lore'`)
   * with full Canon v6 `\n`-delimited outlines.
   */
  public static toCodexUpgradeEntry(entry: CanonV6CatalogEntry, turnSeq: number): Record<string, any> {
    const sanitized = this.sanitizeUpgradeZeroWeakness(entry);
    const rankSlug = this.slugify(sanitized.rank || 'd');
    const nameSlug = this.slugify(sanitized.name);
    const id = `upgrade_${nameSlug}_${rankSlug}`;
    const fullCanonV6Text = CanonCatalogExtractorService.formatEntryAsCanonV6Text(sanitized);

    const tags = Array.from(new Set([
      'upgrade',
      'nang-cap',
      'shop-chu-than',
      `rank-${rankSlug}`,
      sanitized.isSystemDerived ? 'system-derived' : 'canon',
      ...(sanitized.inquiryType === 'shop_purchase' ? ['purchased'] : ['catalog-lookup']),
    ]));

    return {
      id,
      name: sanitized.name,
      title: sanitized.name,
      kind: 'upgrade',
      category: 'Nâng cấp',
      description: fullCanonV6Text,
      tags,
      significance: `Rank ${sanitized.rank} • Đa dụng ${sanitized.utilityRating}/100`,
      confidence: 1.0,
      sourceType: 'god_system_shop',
      metadata: {
        canonV6: sanitized,
        inquiryType: sanitized.inquiryType || 'shop_lookup',
      },
      sourceEventSeq: turnSeq,
    };
  }

  /**
   * Evaluates AI-reported or heuristic contradictions between newly purchased upgrades and owned upgrades/foundations.
   */
  public static evaluateContradictions(
    rawContradiction: any,
    entries: CanonV6CatalogEntry[],
    ownedEntries: Array<Record<string, any>>,
    mode: 'shop_lookup' | 'shop_purchase' | 'upgrade',
    turnSeq: number
  ): CanonContradictionOutcome | null {
    // 1. Prefer structured AI JSON contradictionOutcome if provided
    if (rawContradiction && typeof rawContradiction === 'object' && rawContradiction.detected) {
      const resolutionRaw = String(rawContradiction.resolution || 'conflict').toLowerCase().trim();
      const resolution: CanonContradictionOutcome['resolution'] =
        resolutionRaw === 'fusion' ? 'fusion'
        : resolutionRaw === 'fatal_overload' ? 'fatal_overload'
        : resolutionRaw === 'conflict' ? 'conflict'
        : 'none';

      let fusedUpgrade: CanonV6CatalogEntry | null = null;
      if (rawContradiction.fusedUpgrade && typeof rawContradiction.fusedUpgrade === 'object') {
        const extractedFused = CanonCatalogExtractorService.extractFromSimulationJson(
          { catalogEntries: [{ ...rawContradiction.fusedUpgrade, isSystemDerived: true, inquiryType: 'upgrade' }] },
          turnSeq
        )[0];
        if (extractedFused) {
          fusedUpgrade = this.sanitizeUpgradeZeroWeakness({
            ...extractedFused,
            isSystemDerived: true,
          });
        }
      }

      return {
        detected: true,
        conflictingWith: Array.isArray(rawContradiction.conflictingWith)
          ? rawContradiction.conflictingWith.map((s: any) => String(s).trim()).filter(Boolean)
          : [],
        resolution,
        reason: String(rawContradiction.reason || 'Xung đột bản chất giữa hai hệ thống cường hóa').trim(),
        fusedUpgrade,
      };
    }

    // 2. Only check heuristic contradiction on actual purchase/upgrade (never on free lookup)
    if (mode === 'shop_lookup' || entries.length === 0) {
      return null;
    }

    const ownedUpgrades = (ownedEntries || []).filter(
      (e: any) =>
        e &&
        (e.kind === 'foundation' ||
          e.kind === 'upgrade' ||
          (e.kind === 'skill' && (e.originType === 'shop_purchase' || (e.tags || []).includes('purchased'))))
    );

    const candidatePool = [
      ...ownedUpgrades.map((o: any) => String(o.name || o.title || '').trim()),
      ...entries.map((e) => e.name),
    ].filter(Boolean);

    for (const entry of entries) {
      const entryText = `${entry.name} ${entry.category} ${entry.sourceContinuity} ${entry.publicFunction}`;
      for (const otherName of candidatePool) {
        if (otherName.toLowerCase() === entry.name.toLowerCase()) continue;
        for (const [rxA, rxB, label] of this.CONTRADICTION_PAIRS) {
          const hit = (rxA.test(entryText) && rxB.test(otherName)) || (rxB.test(entryText) && rxA.test(otherName));
          if (hit) {
            return {
              detected: true,
              conflictingWith: [otherName],
              resolution: 'conflict',
              reason: `${label} giữa "${entry.name}" và "${otherName}". Nếu cưỡng ép vận hành đồng thời có thể dẫn tới dung hợp dị biến hoặc quá tải tử vong.`,
              fusedUpgrade: null,
            };
          }
        }
      }
    }

    return null;
  }

  /**
   * Full pipeline orchestration for a turn involving God System Shop lookups, purchases, or fused upgrades.
   */
  public static processShopCatalogTurn(params: {
    entries: CanonV6CatalogEntry[];
    rawContradiction?: any;
    ownedCodexEntries?: Array<Record<string, any>>;
    mode: 'shop_lookup' | 'shop_purchase' | 'upgrade';
    turnSeq: number;
  }): ShopPipelineResult {
    const sanitizedEntries = (params.entries || []).map((e) => this.sanitizeUpgradeZeroWeakness(e));
    const contradictionOutcome = this.evaluateContradictions(
      params.rawContradiction,
      sanitizedEntries,
      params.ownedCodexEntries || [],
      params.mode,
      params.turnSeq
    );

    const finalEntries = [...sanitizedEntries];
    if (contradictionOutcome?.detected && contradictionOutcome.resolution === 'fusion' && contradictionOutcome.fusedUpgrade) {
      const fusedAlready = finalEntries.some(
        (e) => e.name.toLowerCase() === contradictionOutcome.fusedUpgrade!.name.toLowerCase()
      );
      if (!fusedAlready) {
        finalEntries.push(contradictionOutcome.fusedUpgrade);
      }
    }

    const codexUpgradeEntries = finalEntries.map((entry) =>
      this.toCodexUpgradeEntry(entry, params.turnSeq)
    );

    const shortNotice = CanonCatalogExtractorService.formatShortShopPointerAnnouncement(
      finalEntries,
      params.mode,
      contradictionOutcome
    );

    const fatalOverloadTriggered = Boolean(
      contradictionOutcome?.detected && contradictionOutcome.resolution === 'fatal_overload'
    );

    return {
      sanitizedEntries: finalEntries,
      codexUpgradeEntries,
      shortNotice,
      contradictionOutcome,
      fatalOverloadTriggered,
      fatalOverloadReason: fatalOverloadTriggered ? contradictionOutcome!.reason : null,
    };
  }
}
