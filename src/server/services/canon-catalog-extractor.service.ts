import { CanonV6CatalogEntry, CanonV6DerivationLedger } from '../../types.js';

/**
 * CanonCatalogExtractorService
 *
 * Pure deterministic JSON-to-JSON extractor and formatter for God System Shop lookups,
 * upgrades, and purchases adhering strictly to Full Canon v6 schema
 * (Infinite-Terror-Canon-Hop-Nhat-v6.md Section 8.1 - 8.3.1).
 */
export class CanonCatalogExtractorService {
  private static normalizeRank(val: unknown, fallback = 'D'): string {
    const str = String(val || '').trim().toUpperCase();
    for (const r of ['SSS', 'SS', 'S', 'A', 'B', 'C', 'D', 'F']) {
      if (str === r || str.startsWith(`${r} `) || str.includes(`RANK ${r}`) || str.includes(`CẤP ${r}`)) {
        return r;
      }
    }
    return str || fallback;
  }

  private static clampUtilityRating(val: unknown): number {
    if (typeof val === 'number' && Number.isFinite(val)) {
      return Math.max(0, Math.min(100, Math.round(val)));
    }
    const parsed = Number(String(val ?? '').replace(/[^0-9.-]/g, ''));
    if (Number.isFinite(parsed) && String(val ?? '').trim() !== '') {
      return Math.max(0, Math.min(100, Math.round(parsed)));
    }
    return 50;
  }

  private static normalizeDerivationLedger(raw: any, sourceFallback: string): CanonV6DerivationLedger | null {
    if (!raw || typeof raw !== 'object') {
      return null;
    }

    const source = String(raw.source || raw.sources || sourceFallback || 'Chưa xác định').trim();
    const keptCanon = String(raw.keptCanon || raw.retainedCanon || raw.kept || 'Giữ nguyên cơ chế lõi theo nguồn dẫn chiếu').trim();
    const omittedCanon = String(raw.omittedCanon || raw.omitted || 'Không có lược bỏ đáng kể hoặc đã tinh giản để tương thích').trim();
    const convergenceTier = String(raw.convergenceTier || raw.tier || raw.rank || 'Theo Rank công bố').trim();
    const incompatibilities = String(
      raw.incompatibilities || raw.interaction || raw.overload || 'Tuân thủ giới hạn tải năng lượng và xung đột hệ năng lượng'
    ).trim();

    return {
      source,
      keptCanon,
      omittedCanon,
      convergenceTier,
      incompatibilities,
    };
  }

  /**
   * Deterministically extracts and normalizes Canon v6 catalog entries from Pass 1 Simulation JSON.
   */
  public static extractFromSimulationJson(raw: Record<string, any> | null | undefined, turnSeq?: number): CanonV6CatalogEntry[] {
    if (!raw || typeof raw !== 'object') return [];

    const rawCandidates = [
      ...(Array.isArray(raw.catalogEntries) ? raw.catalogEntries : []),
      ...(Array.isArray(raw.upgradeEntries) ? raw.upgradeEntries : []),
      ...(Array.isArray(raw.shopCatalogEntries) ? raw.shopCatalogEntries : []),
      ...(Array.isArray(raw.shopItems) ? raw.shopItems : []),
      ...(raw.sidebarDelta && Array.isArray(raw.sidebarDelta.catalogEntries) ? raw.sidebarDelta.catalogEntries : []),
      ...(raw.sidebarDelta && Array.isArray(raw.sidebarDelta.upgradeEntries) ? raw.sidebarDelta.upgradeEntries : []),
    ];

    if (rawCandidates.length === 0) return [];

    const seenNames = new Set<string>();
    const results: CanonV6CatalogEntry[] = [];

    for (let i = 0; i < rawCandidates.length; i++) {
      const item = rawCandidates[i];
      if (!item || typeof item !== 'object') continue;

      const name = String(item.name || item.ten || item.title || '').trim();
      if (!name) continue;

      const dedupeKey = name.toLowerCase();
      if (seenNames.has(dedupeKey)) continue;
      seenNames.add(dedupeKey);

      const sourceContinuity = String(
        item.sourceContinuity || item.source || item.continuity || item.nguon || 'Chủ Thần Catalog (Canon / Nguyên tác xác thực)'
      ).trim();

      const category = String(
        item.category || item.phanLoai || item.type || 'Cường hóa / Trang bị'
      ).trim();

      const rank = this.normalizeRank(item.rank || item.tier, 'D');
      const rankFloor = String(item.rankFloor || item.floor || `Tối thiểu Rank ${rank} (giữ identity cốt lõi)`).trim();

      let rewardPointsCost: number | string = item.rewardPointsCost ?? item.price ?? item.gia ?? item.cost ?? 'Theo niêm yết Chủ Thần';
      if (typeof rewardPointsCost === 'number' && !Number.isFinite(rewardPointsCost)) {
        rewardPointsCost = 'Theo niêm yết Chủ Thần';
      }

      const sidePlotRequirement = String(
        item.sidePlotRequirement || item.phuTuyenYeuCau || item.sidePlot || 'Không yêu cầu chi tiết phụ tuyến'
      ).trim();

      const utilityRating = this.clampUtilityRating(
        item.utilityRating ?? item.utilityScore ?? item.danhGiaDaDung ?? item.utility
      );

      const progressionPath = String(
        item.progressionPath || item.progression || item.prerequisites || item.tienDe || 'Lộ trình chuẩn theo cấp bậc nguồn gốc'
      ).trim();

      const affectedAttributes = String(
        item.affectedAttributes || item.toChatTacDong || item.statEffects || item.attributes || 'Không thay đổi tố chất nền hoặc chỉ tăng khi kích hoạt đúng điều kiện'
      ).trim();

      const publicFunction = String(
        item.publicFunction || item.description || item.chucNangCongKhai || item.moTa || 'Chức năng công khai theo hồ sơ Chủ Thần'
      ).trim();

      const energyAndOperationRequirements = String(
        item.energyAndOperationRequirements || item.energyRequirement || item.vanHanhVaNangLuong || item.operationCondition || 'Tuân theo tiêu hao năng lượng, throughput, tolerance và giới hạn quá tải của hệ nguồn'
      ).trim();

      const interactionNotes = String(
        item.interactionNotes || item.interaction || item.tuongTac || 'Ổn định trong ngưỡng vận hành đơn lẻ; phối hợp/dung hợp đa hệ có thể phát sinh cộng hưởng hoặc xung đột'
      ).trim();

      const isSystemDerived = Boolean(
        item.isSystemDerived === true ||
        item.systemDerived === true ||
        /system[-_\s]*derived|phân\s*giải|tổng\s*hợp|dung\s*hợp/i.test(sourceContinuity) ||
        item.derivationLedger
      );

      const derivationLedger = isSystemDerived
        ? this.normalizeDerivationLedger(item.derivationLedger, sourceContinuity)
        : null;

      const rawInquiryType = String(item.inquiryType || '').toLowerCase();
      const inquiryType: CanonV6CatalogEntry['inquiryType'] =
        rawInquiryType === 'shop_purchase' ? 'shop_purchase'
        : rawInquiryType === 'upgrade' ? 'upgrade'
        : 'shop_lookup';

      results.push({
        id: String(item.id || `catalog_${name.toLowerCase().replace(/[^a-z0-9]+/gi, '_')}_${i + 1}`),
        name,
        sourceContinuity,
        category,
        rank,
        rankFloor,
        rewardPointsCost,
        sidePlotRequirement,
        utilityRating,
        progressionPath,
        affectedAttributes,
        publicFunction,
        energyAndOperationRequirements,
        interactionNotes,
        isSystemDerived,
        derivationLedger,
        inquiryType,
        ...(turnSeq !== undefined ? { turnSeq } : {}),
      });
    }

    return results;
  }

  /**
   * Deterministically renders a single Canon v6 Catalog Entry into structured bullet lines
   * with explicit line breaks per outline so none of the agreed Canon v6 fields are ever omitted.
   */
  public static formatEntryAsCanonV6Text(entry: CanonV6CatalogEntry): string {
    const costLabel = typeof entry.rewardPointsCost === 'number'
      ? `${entry.rewardPointsCost.toLocaleString('en-US')} Điểm thưởng`
      : String(entry.rewardPointsCost || 'Theo niêm yết Chủ Thần');

    const provenanceTag = entry.isSystemDerived ? '[SYSTEM-DERIVED]' : '[CANON]';

    const cleanLine = (val: unknown, fallback: string): string => {
      const s = String(val ?? '').replace(/\r\n/g, '\n').replace(/\n+/g, ' ').trim();
      return s || fallback;
    };

    const lines: string[] = [
      `[${cleanLine(entry.name, 'Nâng cấp Chủ Thần')} ${provenanceTag}]`,
      `• Tên: ${cleanLine(entry.name, 'Chưa xác định')}`,
      `• Nguồn / Continuity: ${cleanLine(entry.sourceContinuity, 'Chủ Thần Catalog (Canon / Nguyên tác xác thực)')}`,
      `• Phân loại: ${cleanLine(entry.category, 'Cường hóa / Trang bị')}`,
      `• Rank: ${cleanLine(entry.rank, 'D')}`,
      `• Rank Floor: ${cleanLine(entry.rankFloor, `Tối thiểu Rank ${entry.rank || 'D'} (giữ identity cốt lõi)`)}`,
      `• Giá: ${costLabel}`,
      `• Phụ tuyến yêu cầu: ${cleanLine(entry.sidePlotRequirement, 'Không yêu cầu chi tiết phụ tuyến')}`,
      `• Đánh giá đa dụng: ${this.clampUtilityRating(entry.utilityRating)}/100 (đo phạm vi tình huống sử dụng hợp lý, không thay Rank hay sức mạnh tuyệt đối)`,
      `• Progression / Tiền đề: ${cleanLine(entry.progressionPath, 'Lộ trình chuẩn theo cấp bậc nguồn gốc')}`,
      `• Tố chất tác động: ${cleanLine(entry.affectedAttributes, 'Không thay đổi tố chất nền hoặc chỉ tăng khi kích hoạt đúng điều kiện')}`,
      `• Chức năng công khai: ${cleanLine(entry.publicFunction, 'Chức năng công khai theo hồ sơ Chủ Thần')}`,
      `• Nguồn năng lượng & Điều kiện vận hành: ${cleanLine(entry.energyAndOperationRequirements, 'Tiêu hao năng lượng nội tại theo công suất, ngưỡng tolerance và giới hạn quá tải')}`,
      `• Tương tác / Giới hạn: ${cleanLine(entry.interactionNotes, 'Không có nhược điểm/lời nguyền nội tại; chỉ chịu quá tải khi vượt ngưỡng hoặc phản ứng khi tiếp xúc trực tiếp nguồn khắc chế ngoại tại')}`,
    ];

    if (entry.isSystemDerived) {
      const ledger = entry.derivationLedger;
      if (ledger) {
        lines.push(
          `• System-derived / Derivation Ledger: Nguồn: ${cleanLine(ledger.source, entry.sourceContinuity)} | Giữ Canon: ${cleanLine(ledger.keptCanon, 'Cơ chế lõi')} | Bỏ Canon: ${cleanLine(ledger.omittedCanon, 'Đã tinh giản nhược điểm/ràng buộc tự hủy')} | Hội tụ Tier: ${cleanLine(ledger.convergenceTier, entry.rank)} | Xung đột/Quá tải: ${cleanLine(ledger.incompatibilities, 'Chịu ngưỡng quá tải khi ép công suất vượt trần')}`
        );
      } else {
        lines.push(
          `• System-derived / Derivation Ledger: Hệ thống Chủ Thần phân giải/dung hợp từ ${cleanLine(entry.sourceContinuity, 'đa nguồn')}; giữ cơ chế lõi và giới hạn quá tải, không đồng nhất với nguyên tác thuần túy.`
        );
      }
    }

    return lines.join('\n');
  }

  /**
   * Concise God System pointer notice for the narrative reader:
   * Confirms the shop lookup/purchase/fusion outcome and redirects full specs to Từ điển Codex → Nâng cấp.
   */
  public static formatShortShopPointerAnnouncement(
    entries: CanonV6CatalogEntry[],
    mode: 'shop_lookup' | 'shop_purchase' | 'upgrade' = 'shop_lookup',
    contradictionOutcome?: {
      detected?: boolean;
      conflictingWith?: string[];
      resolution?: string;
      reason?: string;
      fusedUpgrade?: CanonV6CatalogEntry | null;
    } | null
  ): string | null {
    if ((!Array.isArray(entries) || entries.length === 0) && !contradictionOutcome?.detected) {
      return null;
    }

    if (contradictionOutcome?.detected && contradictionOutcome.resolution === 'fatal_overload') {
      return `[Thông báo Chủ Thần: Phản ứng xung đột năng lượng giữa các hệ thống nâng cấp vượt ngưỡng chịu đựng sinh học${contradictionOutcome.reason ? ` (${contradictionOutcome.reason})` : ''}, dẫn đến quá tải tử vong.]`;
    }

    if (contradictionOutcome?.detected && contradictionOutcome.resolution === 'fusion' && contradictionOutcome.fusedUpgrade) {
      const fused = contradictionOutcome.fusedUpgrade;
      return `[Thông báo Chủ Thần: Hai hệ thống xung khắc đã kích hoạt dung hợp cực hạn, hình thành nâng cấp mới "${fused.name}" (Rank ${fused.rank}). Toàn bộ thông số Canon v6 chi tiết đã được cập nhật tại Từ điển Codex → Nâng cấp.]`;
    }

    const itemNames = entries.map((e) => `${e.name}${e.rank ? ` (Rank ${e.rank})` : ''}`).join(', ');
    if (mode === 'shop_purchase') {
      return `[Thông báo Chủ Thần: Giao dịch & cường hóa thành công (${itemNames}). Toàn bộ thông số Canon v6 chi tiết đã được lưu tại Từ điển Codex → Nâng cấp.]`;
    }
    if (mode === 'upgrade') {
      return `[Thông báo Chủ Thần: Cập nhật lộ trình thăng cấp (${itemNames}). Toàn bộ thông số Canon v6 chi tiết đã được lưu tại Từ điển Codex → Nâng cấp.]`;
    }
    return `[Thông báo Chủ Thần: Hoàn tất tra cứu danh mục (${itemNames}). Toàn bộ thông số Canon v6 chi tiết đã được ghi nhận tại Từ điển Codex → Nâng cấp.]`;
  }

  /**
   * Builds the full God System announcement block (used internally for legacy formatting or testing,
   * NOT emitted into reader prose).
   */
  public static formatCatalogAnnouncement(
    entries: CanonV6CatalogEntry[],
    mode: 'shop_lookup' | 'shop_purchase' | 'upgrade' = 'shop_lookup'
  ): string | null {
    if (!Array.isArray(entries) || entries.length === 0) return null;

    const header = mode === 'shop_purchase'
      ? '[Thông báo Chủ Thần: Giao dịch & Cường hóa Thành Công — Hồ sơ Canon v6]'
      : (mode === 'upgrade'
        ? '[Thông báo Chủ Thần: Chi tiết Lộ trình Thăng cấp — Hồ sơ Canon v6]'
        : '[Thông báo Chủ Thần: Tra cứu Danh mục Hệ thống — Hồ sơ Canon v6]');

    const body = entries.map((e) => this.formatEntryAsCanonV6Text(e)).join('\n\n');
    return `${header}\n${body}`;
  }

  /**
   * Merges newly extracted catalog entries into persistent campaign.catalogEntries without duplicating identical items.
   */
  public static mergeCatalogEntries(
    existing: CanonV6CatalogEntry[] | undefined,
    incoming: CanonV6CatalogEntry[] | undefined
  ): CanonV6CatalogEntry[] {
    const base = Array.isArray(existing) ? [...existing] : [];
    const additions = Array.isArray(incoming) ? incoming : [];
    if (additions.length === 0) return base;

    const byKey = new Map<string, number>();
    base.forEach((entry, idx) => {
      const key = `${(entry.name || '').toLowerCase().trim()}::${(entry.rank || '').toLowerCase().trim()}`;
      byKey.set(key, idx);
    });

    for (const item of additions) {
      const key = `${(item.name || '').toLowerCase().trim()}::${(item.rank || '').toLowerCase().trim()}`;
      if (byKey.has(key)) {
        const idx = byKey.get(key)!;
        base[idx] = { ...base[idx], ...item };
      } else {
        byKey.set(key, base.length);
        base.push(item);
      }
    }

    return base;
  }
}
