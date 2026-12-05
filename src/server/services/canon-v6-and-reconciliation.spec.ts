import { describe, it, expect } from 'vitest';
import { CanonCatalogExtractorService } from './canon-catalog-extractor.service.js';
import { ScenarioJsonProcessorService } from './scenario-json-processor.service.js';
import { MissionUtil } from '../../app/core/models/mission.js';
import { SkillStatusHierarchyUtil } from '../../app/core/utils/skill-status-hierarchy.util.js';

describe('Canon v6 Extractor, Mission Reconciliation & Self-Created Skills', () => {
  it('extracts full Canon v6 schema fields, clamps utilityRating, and formats System-derived Derivation Ledger', () => {
    const rawSim = {
      catalogEntries: [
        {
          id: 'cat_vampire_d',
          name: 'Huyết Thống Ma Cà Rồng (Tử Tước)',
          sourceContinuity: 'World of Darkness / Chủ Thần phân giải',
          category: 'Huyết thống / Tố chất cơ thể',
          rank: 'D',
          rankFloor: 'D (Giữ bất tử bán phần và khống chế huyết khí sơ cấp)',
          rewardPointsCost: 2000,
          sidePlotRequirement: '1 Chi tiết phụ tuyến cấp D',
          utilityRating: 135, // should clamp to 100
          progressionPath: 'Huyết Thống Nam Tước -> Tử Tước -> Bá Tước',
          affectedAttributes: '+15 Sức mạnh Cơ bắp, +15 Sức sống Tế bào, +10 Phản xạ Thần kinh',
          publicFunction: 'Tăng cường thể chất vượt trội trong bóng tối và tái tạo mô thương tổn bằng huyết năng.',
          energyAndOperationRequirements: 'Tiêu hao Huyết năng; nhạy cảm với ánh sáng mặt trời mạnh.',
          interactionNotes: 'Xung đột nhẹ với Thánh Quang thuần túy; cộng hưởng với Nội công âm nhu.',
          isSystemDerived: true,
          derivationLedger: {
            source: 'Vampire Lore tổng hợp',
            keptCanon: 'Tốc độ hồi phục, hút máu, tăng tố chất ban đêm',
            omittedCanon: 'Lời nguyền gia tộc cực đoan gây mất kiểm soát hoàn toàn',
            convergenceTier: 'Rank D',
            incompatibilities: 'Kỵ hỏa công cao nhiệt và ánh sáng tử ngoại cường độ cao',
          },
          inquiryType: 'shop_purchase',
        },
      ],
    };

    const entries = CanonCatalogExtractorService.extractFromSimulationJson(rawSim, 4);
    expect(entries).toHaveLength(1);
    expect(entries[0].utilityRating).toBe(100);
    expect(entries[0].isSystemDerived).toBe(true);
    expect(entries[0].derivationLedger?.keptCanon).toContain('Tốc độ hồi phục');

    const text = CanonCatalogExtractorService.formatCatalogAnnouncement(entries, 'shop_purchase');
    expect(text).toContain('• Tên: Huyết Thống Ma Cà Rồng (Tử Tước)');
    expect(text).toContain('• Nguồn / Continuity: World of Darkness / Chủ Thần phân giải');
    expect(text).toContain('• Rank: D');
    expect(text).toContain('• Rank Floor:');
    expect(text).toContain('• Phụ tuyến yêu cầu: 1 Chi tiết phụ tuyến cấp D');
    expect(text).toContain('• Đánh giá đa dụng: 100/100');
    expect(text).toContain('• Tố chất tác động: +15 Sức mạnh Cơ bắp');
    expect(text).toContain('• System-derived / Derivation Ledger:');
  });

  it('collapses 3 duplicate Main Mission cards into strictly 1 card while merging progress history', () => {
    const duplicatedMissions = [
      {
        id: 'm-1',
        title: 'Nhiệm vụ chính: Sinh tồn tại The Hive',
        goal: 'Thoát khỏi The Hive trước khi hết giờ',
        isMain: true,
        isMainMission: true,
        status: 'in_progress',
        progressPercentage: 15,
        reward: '1.000 điểm thưởng',
        worldName: 'Resident Evil 1',
        history: [
          {
            turnSeq: 1,
            actionSummary: 'Tỉnh dậy trên tàu hỏa',
            impactDescription: 'Tiểu đội bắt đầu tiếp cận The Hive.',
            impactType: 'positive',
            progressChange: 15,
            progressPercentage: 15,
            status: 'active',
          },
        ],
      },
      {
        id: 'mission-main-2',
        title: 'Nhiệm vụ chính: Sống sót tại The Hive',
        goal: 'Sống sót tại The Hive',
        isMain: true,
        status: 'active',
        progressPercentage: 35,
        reward: '1.000 điểm thưởng',
        worldName: 'Resident Evil 1',
        history: [
          {
            turnSeq: 2,
            actionSummary: 'Mở cửa phòng máy B2',
            impactDescription: 'Đã phá được khóa cửa khu B2, mở đường tới buồng Red Queen.',
            impactType: 'positive',
            progressChange: 20,
            progressPercentage: 35,
            status: 'active',
          },
        ],
      },
      {
        id: 'mission-main-3',
        title: 'Nhiệm vụ chính: Vượt qua khủng hoảng Umbrella',
        goal: 'Sống sót',
        isMainMission: true,
        status: 'active',
        progressPercentage: 25,
        reward: '1.000 điểm thưởng',
        worldName: 'Resident Evil 1',
      },
      {
        id: 'side-kaplan',
        title: 'Hỗ trợ Kaplan sửa cầu chì',
        goal: 'Bảo vệ Kaplan trong lúc mở khóa hành lang',
        reward: '500 điểm thưởng; 1 Chi tiết phụ tuyến cấp D',
        status: 'active',
      },
    ];

    const reconciled = MissionUtil.reconcileMissions(duplicatedMissions, 'Resident Evil 1');
    const mainMissions = reconciled.filter((m) => m.isMain || m.isMainMission);
    const sideMissions = reconciled.filter((m) => !m.isMain && !m.isMainMission);

    expect(mainMissions).toHaveLength(1);
    expect(sideMissions).toHaveLength(1);
    expect(mainMissions[0].progressPercentage).toBe(35);
    expect(mainMissions[0].history).toHaveLength(2);
    expect(mainMissions[0].latestProgressSummary).toContain('phá được khóa cửa khu B2');
  });

  it('keeps self-created skills invented from purchased abilities as independent top-level skill cards', () => {
    const rawSkills = [
      {
        id: 'skill_vampire_bloodline',
        name: 'Huyết Năng Ma Cà Rồng',
        kind: 'skill',
        originType: 'shop_purchase',
        activationType: 'passive',
        description: '[Bị động] Năng lực cốt lõi mua từ Cửa hàng Chủ Thần.',
      },
      {
        id: 'skill_blood_arrow',
        name: 'Huyết Tiễn Sơ Cấp',
        kind: 'skill',
        originType: 'self_created',
        isSelfCreated: true,
        parentSkillId: 'skill_vampire_bloodline',
        derivedFromAbility: {
          id: 'skill_vampire_bloodline',
          name: 'Huyết Năng Ma Cà Rồng',
        },
        activationType: 'active',
        description: '[Chủ động] Tự sáng tạo chiêu thức nén máu thành mũi tên xuyên phá.',
      },
    ];

    const processed = SkillStatusHierarchyUtil.processSkills(rawSkills);
    expect(processed).toHaveLength(2);
    const selfCreated = processed.find((s) => s.id === 'skill_blood_arrow');
    expect(selfCreated).toBeDefined();
    expect(selfCreated?.originType).toBe('self_created');
    expect(selfCreated?.isSelfCreated).toBe(true);
    expect(selfCreated?.derivedFromAbility?.name).toBe('Huyết Năng Ma Cà Rồng');
    expect(processed[0].children).toHaveLength(0);
  });

  it('preserves detailed mission progression updates and self-created skill attribution in ScenarioJsonProcessorService', () => {
    const normalized = ScenarioJsonProcessorService.normalizeSimulationResult({
      eventSummary: 'Người chơi kích hoạt thang máy khẩn cấp và sáng tạo chiêu Huyết Ảnh Bộ.',
      actionConsequences: 'Lối thoát hiểm B1 đã mở, đồng thời nắm vững kỹ thuật dồn huyết năng xuống chân.',
      missionDelta: {
        update: [
          {
            id: 'm-1',
            status: 'active',
            progressPercentage: 45,
            progressChange: 20,
            actionSummary: 'Khởi động thang máy B1',
            impactDescription: 'Hệ thống thang máy hoạt động giúp tiểu đội tiến sát cửa thoát hiểm.',
            impactType: 'positive',
          },
        ],
        add: [],
      },
      codexDelta: {
        add: [
          {
            name: 'Huyết Ảnh Bộ',
            kind: 'skill',
            originType: 'self_created',
            isSelfCreated: true,
            derivedFromAbilityName: 'Huyết Năng Ma Cà Rồng',
            activationType: 'active',
            description: '[Chủ động] Kỹ thuật bộc phát tốc độ tức thời bằng huyết năng.',
          },
        ],
      },
    });

    expect(normalized.missionDelta.update[0].progressChange).toBe(20);
    expect(normalized.missionDelta.update[0].actionSummary).toBe('Khởi động thang máy B1');
    expect(normalized.missionDelta.update[0].impactDescription).toContain('thang máy hoạt động');
    expect(normalized.missionDelta.update[0].impactType).toBe('positive');
    expect(normalized.codexDelta.add[0].originType).toBe('self_created');
    expect(normalized.codexDelta.add[0].derivedFromAbilityName).toBe('Huyết Năng Ma Cà Rồng');
  });
});
