// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { CampaignSnapshot } from '../../types.js';
import { ModularRulesEngine } from './modular-rules.engine.js';
import { RollingArcPlanner } from './rolling-arc-planner.js';
import { HierarchicalArcCompressor } from './hierarchical-arc-compressor.js';
import { NarrativeArbiterService } from './narrative-arbiter.service.js';
import { NarrativeValidatorService } from './narrative-validator.service.js';
import { projectStoryState } from './story-state.schemas.js';
import { NarrativeDirectorService, ContextSelectorService } from './narrative-director.service.js';
import { ResolvedTurnPacket } from '../services/prompt-builder.service.js';

const baseCampaign: CampaignSnapshot = {
  id: 'test-camp-1',
  name: 'Tiêu Diệp',
  status: 'active',
  eventSeq: 6,
  isHellMode: false,
  sidebar: {
    eventSeq: 6,
    sceneContext: { locationLabel: 'Toa tàu Resident Evil', timeLabel: 'Ngày 1 - 08:30', updatedEventSeq: 6 },
    character: {
      name: 'Tiêu Diệp',
      stamina: { current: 80, max: 100 },
      badStatuses: [],
    },
    attributes: {} as any,
    assets: {
      rewardPoints: 1000,
      sidePlotDetails: { F: 0, D: 1, C: 0, B: 0, A: 0, S: 0, SS: 0, SSS: 0 },
      lastUpdatedEventSeq: 6,
    },
    skillsSummary: { knownCount: 1 },
    statusSummary: { activeIssueCount: 0 },
    inventorySummary: { carriedCount: 2 },
    codexSummary: { entryCount: 3 },
  },
  narratives: [
    { eventSeq: 1, playerAction: 'Bắt đầu', narrative: 'Tiêu Diệp tỉnh dậy trên toa tàu điện ngầm ngổn ngang.', createdAt: '2026-01-01', openSceneRef: 'scene-1' },
    { eventSeq: 2, playerAction: 'Tìm lối thoát', narrative: 'Lính đánh thuê One ra lệnh kiểm tra lối thoát hiểm.', createdAt: '2026-01-01', openSceneRef: 'scene-2' },
    { eventSeq: 3, playerAction: 'Tiến về phía trước', narrative: 'Đoàn tàu dừng bánh tại ga ngầm The Hive.', createdAt: '2026-01-01', openSceneRef: 'scene-3' },
    { eventSeq: 4, playerAction: 'Quan sát cửa', narrative: 'Kaplan tìm cách hack bảng mã cửa thép điện tử.', createdAt: '2026-01-01', openSceneRef: 'scene-4' },
    { eventSeq: 5, playerAction: 'Chuẩn bị vũ khí', narrative: 'Tiêu Diệp nắm chặt súng ngắn Desert Eagle.', createdAt: '2026-01-01', openSceneRef: 'scene-5' },
    { eventSeq: 6, playerAction: 'Cảnh giác phía sau', narrative: 'Tiếng thở dốc rợn người vọng lại từ bóng tối.', createdAt: '2026-01-01', openSceneRef: 'scene-6' },
  ],
  missions: [
    { id: 'm-main', title: 'Thoát khỏi The Hive', description: 'Sống sót và trốn thoát', goal: 'Đến cửa ga', reward: '1000', status: 'active', isMainMission: true },
  ],
  codexEntries: [
    { id: 'item-deagle', name: 'Desert Eagle', kind: 'item', description: 'Súng lục hạng nặng 7 viên.', tags: ['weapon'] },
    { id: 'item-knife', name: 'Dao găm đặc nhiệm', kind: 'item', description: 'Dao găm cận chiến.', tags: ['weapon'] },
  ],
  npcs: [
    { npcId: 'squad_1', npcName: 'Trương Kiệt', npcType: 'squad_teammate', status: 'active', trust: 55, affection: 40, description: 'Cựu binh dày dạn', skills: [] },
    { npcId: 'world_1', npcName: 'One', npcType: 'native_npc', status: 'active', affection: 50, trust: 50, description: 'Đội trưởng lính đánh thuê', skills: [] },
  ],
};

describe('ModularRulesEngine', () => {
  it('loads rules from markdown files without hardcoded fallbacks', () => {
    const engine = ModularRulesEngine.getInstance();
    const rules = engine.getRules();
    expect(rules.length).toBeGreaterThan(0);
    // Should have parsed rule titles, contents, and source files
    expect(rules[0].title).toBeDefined();
    expect(rules[0].content).toBeDefined();
    expect(rules[0].sourceFile).toBeDefined();
  });

  it('filters rules specifically for Hell mode and acts', () => {
    const engine = ModularRulesEngine.getInstance();
    const hellRules = engine.getRules({ isHellMode: true });
    expect(hellRules.length).toBeGreaterThan(0);
    const hellPrompt = engine.formatRulesForPrompt(hellRules);
    expect(hellPrompt).toContain('[HỆ THỐNG QUY TẮC NGUYÊN TẮC (MODULAR RULES ENGINE)]:');
  });
});

describe('RollingArcPlanner', () => {
  it('calculates standard 3-act progression in Normal mode', () => {
    const planner = new RollingArcPlanner();
    const act1Campaign = { ...baseCampaign, eventSeq: 3 };
    const plan = planner.plan(act1Campaign);
    expect(plan.compass.isEarlyClimaxTriggered).toBe(false);
    expect(plan.compass.currentAct).toBe('act_1_incursion');
    expect(plan.vision.immediateBeat).toBeDefined();
    expect(plan.vision.nextAnticipatedCrisis).toBeDefined();
    expect(plan.vision.foreshadowingSeeds.length).toBeGreaterThan(0);
  });

  it('enforces early climax in Hell mode (cao trào đẩy lên sớm)', () => {
    const planner = new RollingArcPlanner();
    const hellCampaign: CampaignSnapshot = {
      ...baseCampaign,
      isHellMode: true,
      eventSeq: 7, // Early turns in Hell mode
    };
    const plan = planner.plan(hellCampaign);
    expect(plan.compass.isEarlyClimaxTriggered).toBe(true);
    expect(plan.compass.currentAct).toBe('act_3_climax');
    expect(plan.compass.actLabel).toContain('Giai đoạn 3: Cao trào Sinh Tử Sớm (Hell Climax)');
    expect(plan.vision.immediateBeat.urgency).toBe('critical');
  });
});

describe('HierarchicalArcCompressor', () => {
  it('compresses historical turns into macro, arc, and recent event layers', () => {
    const compressor = new HierarchicalArcCompressor();
    const context = compressor.compress(
      baseCampaign.narratives || [],
      baseCampaign.eventSeq,
      baseCampaign.missions || [],
      baseCampaign.codexEntries || []
    );

    expect(context.campaignMacro).toBeDefined();
    expect(context.recentTurns.length).toBeLessThanOrEqual(4);
    const formatted = compressor.formatForPrompt(context);
    expect(formatted).toContain('BỐI CẢNH TỔNG QUAN');
    expect(formatted).toContain('DIỄN BIẾN MỚI NHẤT');
  });
});

describe('NarrativeArbiterService & NarrativeValidatorService', () => {
  const packet: ResolvedTurnPacket = {
    turnKind: 'action',
    playerAction: 'Tôi xông lên chém quái vật',
    styleMode: 'serious',
    contentMode: 'non_18_plus',
    observableScene: {
      worldName: 'The Hive',
      location: 'Hành lang',
      timeLabel: '08:35',
      visibleContext: 'Một con Licker đang bám trên trần.',
      isHellMode: false,
    },
    knowledgeBoundary: { playerKnows: [], playerDoesNotKnow: [] },
    approvedFacts: ['Licker đang chuẩn bị nhảy xuống.'],
    visibleEntities: [
      {
        entityId: 'world_1',
        descriptor: 'One (Chỉ huy)',
        visibleStatus: 'active',
        relation: 'film_native',
        relationshipTone: { stage: 'Trung lập', stageLevel: 2, trust: 50, respect: 50, resentment: 0 },
      },
    ],
    officialRosterProjection: [],
    operationalGroups: [],
    sceneAssociations: [],
    stopPoint: 'Dừng khi giải quyết xong.',
    targetWordRange: { min: 250, max: 600 },
    approvedStatePatch: {
      staminaChange: 0,
      rewardPointsChange: 0,
      sidePlotChange: {},
      mentalState: null,
      bodyState: null,
      newStatuses: [],
      badStatuses: [{ label: 'Gãy chân phải' }],
      removedStatusNames: [],
      removedItems: [],
      missionUpdates: [],
      newMissions: [],
      discoveredCodex: [],
    },
    approvedGodSystemAnnouncement: null,
    relevantCodexEntries: [],
  };

  it('detects physical injury contradiction when character has broken leg but runs gracefully', () => {
    const arbiter = new NarrativeArbiterService();
    const badProse = `Tiêu Diệp nhảy vọt qua xà nhà, lao như bay về phía trước bằng hai chân thoăn thoắt, lộn nhào nhẹ nhàng tiếp đất mà không hề hấn gì. One gật đầu: "Bạn muốn đi đâu tiếp theo?"`;
    const result = arbiter.arbitrate(badProse, packet);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.code === 'ARB-PHYSICAL-CONTRADICTION')).toBe(true);
  });

  it('detects inventory hallucination when character pulls out rocket launcher without possessing it', () => {
    const arbiter = new NarrativeArbiterService();
    const hallucinationProse = `Tiêu Diệp rút khẩu Bazooka súng phóng tên lửa chống tăng từ thắt lưng ra và ngắm bắn vào con quái vật. Tiếng nổ vang trời.`;
    const result = arbiter.arbitrate(hallucinationProse, packet);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.code === 'ARB-INVENTORY-HALLUCINATION')).toBe(true);
  });

  it('detects God System secrecy leaks when NPC discusses reward points', () => {
    const arbiter = new NarrativeArbiterService();
    const leakProse = `One nhìn Tiêu Diệp và mỉm cười: "Anh vừa nhận được 1000 điểm thưởng từ Chủ Thần đấy à? Hãy dùng nó nâng cấp đi."`;
    const result = arbiter.arbitrate(leakProse, packet);
    expect(result.valid).toBe(false);
    expect(result.issues.some((i) => i.code === 'ARB-GOD-SYSTEM-LEAK')).toBe(true);
  });

  it('integrates cleanly into NarrativeValidatorService', () => {
    const validator = new NarrativeValidatorService();
    const state = projectStoryState(baseCampaign);
    const director = new NarrativeDirectorService();
    const contract = director.buildContract(state, {
      schemaVersion: 1,
      campaignId: baseCampaign.id,
      expectedEventSeq: 6,
      actionText: 'Kiểm tra súng',
      idempotencyKey: 'test-turn',
    }, {
      schemaVersion: 1,
      campaignId: baseCampaign.id,
      baseEventSeq: 6,
      queryPlan: { route: 'combat', actionText: 'Kiểm tra súng', referencedEntities: [], protectedPredicates: [] },
      authoritative: { scene: { locationLabel: 'The Hive', timeLabel: '08:30' }, inventory: [], skills: [], activeMissions: [], visibleNpcs: [] },
      episodicEvidence: [],
      exclusions: [],
    });
    const pack = new ContextSelectorService().select(state, contract, {
      schemaVersion: 1,
      campaignId: baseCampaign.id,
      baseEventSeq: 6,
      queryPlan: { route: 'combat', actionText: 'Kiểm tra súng', referencedEntities: [], protectedPredicates: [] },
      authoritative: { scene: { locationLabel: 'The Hive', timeLabel: '08:30' }, inventory: [], skills: [], activeMissions: [], visibleNpcs: [] },
      episodicEvidence: [],
      exclusions: [],
    });

    // Valid prose with proper length and no violations
    const validProse = `Tiêu Diệp nâng khẩu Desert Eagle lên kiểm tra ổ đạn, từng viên đạn 50 Action Express sáng bóng lạnh lẽo dưới ánh đèn huỳnh quang chập chờn của toa tàu. Trương Kiệt ngồi tựa lưng vào vách kim loại, điếu thuốc trên môi đỏ rực trong bóng tối mờ mịt. Gã cựu binh khẽ liếc mắt nhìn tân binh, giọng khàn đặc đầy cảnh giác: "Đừng có run tay. Một khi bước qua cánh cửa thép kia, không ai cứu được cậu đâu." 
Ở phía trước, One cùng đội lính đánh thuê Umbrella đã hoàn tất việc đặt chốt kích nổ trên bảng điều khiển. Tiếng rít chói tai của kim loại vang lên khi cánh cổng nặng nề từ từ hé mở, phả ra luồng không khí ẩm mốc tanh nồng của khu thí nghiệm ngầm bỏ hoang hàng chục năm trời.`;

    const validationResult = validator.validateNarrative(validProse, pack, packet);
    expect(validationResult.valid).toBe(true);
  });
});
