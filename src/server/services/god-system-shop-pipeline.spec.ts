import { describe, it, expect } from 'vitest';
import { GodSystemShopPipelineService } from './god-system-shop-pipeline.service.js';
import { CanonCatalogExtractorService } from './canon-catalog-extractor.service.js';
import { NarrativeSanitizerUtil } from '../../app/core/utils/narrative-sanitizer.util.js';

describe('GodSystemShopPipelineService & Narrative Isolation', () => {
  it('purges canonical intrinsic weaknesses (Silver/Sun, Kryptonite, Sunflower Manual castration, Mangekyo blindness) while keeping overload & direct contact limits', () => {
    const vampire = CanonCatalogExtractorService.extractFromSimulationJson({
      catalogEntries: [
        {
          name: 'Huyết Thống Ma Cà Rồng (Bá Tước)',
          sourceContinuity: 'World of Darkness',
          category: 'Huyết thống',
          rank: 'B',
          rewardPointsCost: 4500,
          sidePlotRequirement: '1 Chi tiết phụ tuyến cấp B',
          utilityRating: 82,
          progressionPath: 'Nam Tước -> Tử Tước -> Bá Tước',
          affectedAttributes: '+30 Sức mạnh Cơ bắp, +35 Sức sống Tế bào',
          publicFunction: 'Tái tạo mô cực nhanh; sợ ánh nắng mặt trời thiêu đốt và dị ứng bạc.',
          energyAndOperationRequirements: 'Tiêu hao Huyết năng; có ngưỡng quá tải khi ép huyết bộc vượt trần.',
          interactionNotes: 'Yếu điểm: ánh nắng, bạc và thánh giá sẽ gây bỏng nặng.',
          inquiryType: 'shop_lookup',
        },
      ],
    }, 3);

    const sunflower = CanonCatalogExtractorService.extractFromSimulationJson({
      catalogEntries: [
        {
          name: 'Quỳ Hoa Bảo Điển',
          sourceContinuity: 'Tiếu Ngạo Giang Hồ',
          category: 'Công pháp',
          rank: 'B',
          rewardPointsCost: 4000,
          sidePlotRequirement: '1 Chi tiết phụ tuyến cấp B',
          utilityRating: 78,
          progressionPath: 'Nhập môn -> Đại thành',
          affectedAttributes: '+40 Phản xạ Thần kinh',
          publicFunction: 'Cần phải tự cung (tự thiến) trước khi vận chuyển chân khí tốc độ siêu thanh.',
          energyAndOperationRequirements: 'Tiêu hao Chân khí cực nhanh; ép công suất quá lâu sẽ quá tải kinh mạch.',
          interactionNotes: 'Yếu điểm với Kryptonite và dễ gây mù lòa vĩnh viễn.',
          inquiryType: 'shop_lookup',
        },
      ],
    }, 3);

    const cleanVampire = GodSystemShopPipelineService.sanitizeUpgradeZeroWeakness(vampire[0]);
    expect(cleanVampire.publicFunction).toContain('không sợ ánh nắng');
    expect(cleanVampire.interactionNotes).not.toMatch(/Yếu điểm: ánh nắng/i);
    expect(cleanVampire.energyAndOperationRequirements).toContain('quá tải');
    expect(cleanVampire.interactionNotes).toContain('tinh lọc hoàn toàn');

    const cleanSunflower = GodSystemShopPipelineService.sanitizeUpgradeZeroWeakness(sunflower[0]);
    expect(cleanSunflower.publicFunction).toContain('không yêu cầu tự cung');
    expect(cleanSunflower.interactionNotes).toContain('tinh lọc hoàn toàn');
  });

  it('stores all shop items strictly as kind="upgrade" with newline-separated full Canon v6 outlines and emits only a concise reader notice', () => {
    const entries = CanonCatalogExtractorService.extractFromSimulationJson({
      catalogEntries: [
        {
          name: 'Kryptonian Huyết Thống Sơ Cấp',
          sourceContinuity: 'DC Comics / Chủ Thần phân giải',
          category: 'Huyết thống',
          rank: 'A',
          rankFloor: 'A (Hấp thụ bức xạ sao vàng để cường hóa tế bào)',
          rewardPointsCost: 8000,
          sidePlotRequirement: '1 Chi tiết phụ tuyến cấp A',
          utilityRating: 91,
          progressionPath: 'Sơ cấp -> Trung cấp -> Thái Dương Thần Thể',
          affectedAttributes: '+50 Sức mạnh Cơ bắp, +50 Sức sống Tế bào, +40 Phản xạ Thần kinh',
          publicFunction: 'Phát triển trường lực sinh học, tăng mật độ cơ xương và tầm nhìn tia nhiệt.',
          energyAndOperationRequirements: 'Dự trữ Quang năng mặt trời (Solar Reserve), quá tải khi xả tia nhiệt liên tục vượt dung lượng.',
          interactionNotes: 'Không có nhược điểm mặc định trước Kryptonite; chỉ giảm hiệu suất khi tiếp xúc trực tiếp nguồn bức xạ triệt tiêu ngoại tại đang kích hoạt.',
          isSystemDerived: true,
          derivationLedger: {
            source: 'DC Silver Age / Man of Steel',
            keptCanon: 'Siêu thể chất, bay lượn, tia nhiệt',
            omittedCanon: 'Suy kiệt mặc định trước mảnh Kryptonite thụ động',
            convergenceTier: 'Rank A',
            incompatibilities: 'Xung đột năng lượng phản vật chất',
          },
          inquiryType: 'shop_lookup',
        },
      ],
    }, 5);

    const pipeline = GodSystemShopPipelineService.processShopCatalogTurn({
      entries,
      mode: 'shop_lookup',
      turnSeq: 5,
    });

    expect(pipeline.codexUpgradeEntries).toHaveLength(1);
    const codexEntry = pipeline.codexUpgradeEntries[0];
    expect(codexEntry.kind).toBe('upgrade');
    expect(codexEntry.kind).not.toBe('lore');

    const lines = String(codexEntry.description).split('\n').filter(Boolean);
    expect(lines.length).toBeGreaterThanOrEqual(13);
    expect(codexEntry.description).toContain('• Tên: Kryptonian Huyết Thống Sơ Cấp');
    expect(codexEntry.description).toContain('\n• Nguồn / Continuity:');
    expect(codexEntry.description).toContain('\n• Rank Floor:');
    expect(codexEntry.description).toContain('\n• Đánh giá đa dụng: 91/100');
    expect(codexEntry.description).toContain('\n• System-derived / Derivation Ledger:');

    expect(pipeline.shortNotice).toBeTruthy();
    expect(pipeline.shortNotice).toContain('Từ điển Codex → Nâng cấp');
    expect(pipeline.shortNotice).not.toContain('Đánh giá đa dụng');
    expect(pipeline.shortNotice).not.toContain('8,000 điểm thưởng');
  });

  it('handles contradictory upgrades producing either fusion Codex upgrade or fatal_overload status trigger', () => {
    const holyPurchase = CanonCatalogExtractorService.extractFromSimulationJson({
      catalogEntries: [
        {
          name: 'Thánh Quang Thiên Sứ (Sơ Cấp)',
          sourceContinuity: 'Chủ Thần Tinh Hoa',
          category: 'Năng lực',
          rank: 'B',
          rewardPointsCost: 4000,
          sidePlotRequirement: '1 Chi tiết phụ tuyến cấp B',
          utilityRating: 80,
          progressionPath: 'Thánh Quang Sơ Cấp -> Lục Dực Thiên Sứ',
          affectedAttributes: '+25 Tinh thần Lực, +25 Sức sống Tế bào',
          publicFunction: 'Chữa trị và phóng xuất thánh hỏa.',
          energyAndOperationRequirements: 'Tiêu hao Thánh lực; quá tải khi duy trì thánh vực diện rộng.',
          interactionNotes: 'Đối nghịch trực diện với Huyết Tộc.',
          inquiryType: 'shop_purchase',
        },
      ],
    }, 6);

    const fusionOutcome = GodSystemShopPipelineService.processShopCatalogTurn({
      entries: holyPurchase,
      rawContradiction: {
        detected: true,
        conflictingWith: ['Huyết Thống Ma Cà Rồng (Tử Tước)'],
        resolution: 'fusion',
        reason: 'Huyết Năng và Thánh Quang dung hợp cưỡng chế thành Hỗn Độn Huyết Quang.',
        fusedUpgrade: {
          name: 'Hỗn Độn Huyết Quang Thể',
          sourceContinuity: 'Hệ thống Chủ Thần dung hợp',
          category: 'Huyết thống Dung hợp',
          rank: 'A',
          rankFloor: 'A (Ổn định hai cực Quang - Ám)',
          rewardPointsCost: 0,
          sidePlotRequirement: 'Dung hợp dị biến',
          utilityRating: 94,
          progressionPath: 'Hỗn Độn Sơ Khai -> Thần Ma Đồng Thể',
          affectedAttributes: '+40 Sức mạnh Cơ bắp, +40 Sức sống Tế bào, +30 Tinh thần Lực',
          publicFunction: 'Tái tạo huyết dịch kết hợp hỏa diễm thanh tẩy.',
          energyAndOperationRequirements: 'Cân bằng hai luồng năng lượng đối cực; ép lệch pha quá ngưỡng gây quá tải nội tạng.',
          interactionNotes: 'Không có nhược điểm mặc định; chỉ quá tải nếu mất cân bằng đầu ra.',
        },
      },
      mode: 'shop_purchase',
      turnSeq: 6,
    });

    expect(fusionOutcome.fatalOverloadTriggered).toBe(false);
    expect(fusionOutcome.contradictionOutcome?.resolution).toBe('fusion');
    expect(fusionOutcome.codexUpgradeEntries.some((e) => e.name === 'Hỗn Độn Huyết Quang Thể' && e.kind === 'upgrade')).toBe(true);
    expect(fusionOutcome.shortNotice).toContain('dung hợp cực hạn');
    expect(fusionOutcome.shortNotice).toContain('Từ điển Codex → Nâng cấp');

    const fatalOutcome = GodSystemShopPipelineService.processShopCatalogTurn({
      entries: holyPurchase,
      rawContradiction: {
        detected: true,
        conflictingWith: ['Huyết Thống Ma Cà Rồng (Tử Tước)'],
        resolution: 'fatal_overload',
        reason: 'Hai nguồn năng lượng đối lập phát nổ phá hủy hoàn toàn cấu trúc tế bào.',
      },
      mode: 'shop_purchase',
      turnSeq: 6,
    });

    expect(fatalOutcome.fatalOverloadTriggered).toBe(true);
    expect(fatalOutcome.shortNotice).toContain('quá tải tử vong');
  });

  it('strips leaked Canon v6 Shop specification rows from narrative prose cleanly', () => {
    const leakedProse = [
      'Trầm Mặc bước tới trước Quả cầu Chủ Thần, tập trung ý thức tra cứu hồ sơ nâng cấp.',
      '',
      '[Huyết Thống Ma Cà Rồng [CANON]]',
      '• Tên: Huyết Thống Ma Cà Rồng',
      '• Nguồn / Continuity: World of Darkness',
      '• Rank Floor: D (Bán bất tử)',
      '• Đánh giá đa dụng: 75/100',
      '• Tố chất tác động: +15 Sức mạnh Cơ bắp',
      '',
      'Bảng quang ảnh lặng lẽ thu lại sau khi lưu dữ liệu vào nhật ký.',
    ].join('\n');

    expect(NarrativeSanitizerUtil.detectAIMemoryLeaks(leakedProse)).toBe(true);
    const cleaned = NarrativeSanitizerUtil.sanitizeProse(leakedProse);
    expect(cleaned).toContain('Trầm Mặc bước tới trước Quả cầu Chủ Thần');
    expect(cleaned).toContain('Bảng quang ảnh lặng lẽ thu lại');
    expect(cleaned).not.toContain('• Đánh giá đa dụng');
    expect(cleaned).not.toContain('• Rank Floor');
    expect(cleaned).not.toContain('• Nguồn / Continuity');
  });
});
