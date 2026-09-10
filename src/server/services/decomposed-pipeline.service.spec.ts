import { describe, it, expect } from 'vitest';
import { DecomposedPipelineService } from './decomposed-pipeline.service.js';
import { CampaignSnapshot } from '../../types.js';
import { ResolvedTurnPacket } from './prompt-builder.service.js';

describe('DecomposedPipelineService', () => {
  const mockCampaign: CampaignSnapshot = {
    id: 'camp_1',
    name: 'Resident Evil Test',
    status: 'active',
    eventSeq: 1,
    movieWorldBudget: {
      worldName: 'Resident Evil',
      maxTurns: 20,
      currentTurns: 1,
      allocatedActs: { act1MaxTurns: 6, act2MaxTurns: 12, act3MaxTurns: 20 },
      environmentalPressureProfile: {
        urgencyVector: 'Standard',
        collapseCondition: 'None',
      },
    },
    sidebar: {
      eventSeq: 1,
      sceneContext: {
        timeLabel: '00:01:00',
        locationLabel: 'Toa tàu Resident Evil',
        updatedEventSeq: 1,
      },
      character: { name: 'Trịnh Xá' },
      attributes: {} as any,
      assets: { rewardPoints: 1000, sidePlotDetails: { F: 0, D: 0, C: 0, B: 0, A: 0, S: 0, SS: 0, SSS: 0 }, lastUpdatedEventSeq: 1 },
      skillsSummary: { knownCount: 0 },
      statusSummary: { activeIssueCount: 0 },
      inventorySummary: { carriedCount: 0 },
      codexSummary: { entryCount: 1 },
    },
    narratives: [],
    missions: [],
    codexEntries: [],
    npcs: [
      {
        npcId: 'squad_1',
        npcName: 'Trương Kiệt',
        npcType: 'squad_teammate',
        trust: 50,
        affection: 50,
        status: 'active',
        description: 'Người dẫn đường',
        skills: [],
        relationship: { trust: 50, affection: 50, respect: 50, attraction: 20, familiarity: 20, resentment: 0 },
      },
    ],
  };

  it('executes simulation pass with decomposed stages properly', () => {
    const simResult = DecomposedPipelineService.executeSimulationPass({
      campaign: mockCampaign,
      actionText: 'Tôi nhìn quanh toa tàu và kiểm tra súng lục',
      nextEventSeq: 2,
      isHellMode: false,
      rawSimulationResult: {
        stateDelta: {
          sidebarDelta: {
            fatigueChange: -5,
          },
        },
      },
    });

    expect(simResult.radarScan.intentType).toBe('action');
    expect(simResult.plannerState.movieWorldBudget.currentTurns).toBe(2);
    expect(simResult.composerPlan.turnCost).toBe(1);
    expect(simResult.observerMatrix.npcs['squad_1']).toBeDefined();
    expect(simResult.normalizedScenario).toBeDefined();
  });

  it('executes narrative audit and revision correctly', () => {
    const packet: ResolvedTurnPacket = {
      turnKind: 'action',
      playerAction: 'Tôi nhìn quanh',
      styleMode: 'serious',
      contentMode: 'non_18_plus',
      observableScene: {},
      knowledgeBoundary: {},
      approvedFacts: [],
      visibleEntities: [],
      officialRosterProjection: [],
      operationalGroups: [],
      sceneAssociations: [],
      stopPoint: 'Dừng khi tình huống hiện rõ.',
      targetWordRange: { min: 500, max: 1000 },
      approvedStatePatch: {},
      approvedGodSystemAnnouncement: null,
    };

    const proseWithEndingQuestion = 'Toa tàu rung chuyển dữ dội. Liệu bạn có kịp bám vào thanh vịn?';
    const auditRes = DecomposedPipelineService.executeNarrativeAuditAndRevision(proseWithEndingQuestion, packet);

    expect(auditRes.auditReport.passed).toBe(true);
    expect(auditRes.wasRevised).toBe(true);
    expect(auditRes.prose.endsWith('.')).toBe(true);
  });
});
