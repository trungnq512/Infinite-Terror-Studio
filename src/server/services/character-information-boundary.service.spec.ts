import { describe, it, expect } from 'vitest';
import { CharacterInformationBoundaryService } from './character-information-boundary.service.js';
import { CampaignSnapshot } from '../../types.js';

describe('CharacterInformationBoundaryService', () => {
  const mockCampaign: CampaignSnapshot = {
    id: 'camp_1',
    name: 'Resident Evil Test',
    status: 'active',
    eventSeq: 5,
    movieWorldBudget: {
      worldName: 'Resident Evil',
      maxTurns: 20,
      currentTurns: 5,
      allocatedActs: { act1MaxTurns: 6, act2MaxTurns: 12, act3MaxTurns: 20 },
      environmentalPressureProfile: {
        urgencyVector: 'Standard',
        collapseCondition: 'None',
      },
    },
    sidebar: {
      eventSeq: 5,
      sceneContext: {
        timeLabel: '00:15:00',
        locationLabel: 'Phòng thí nghiệm B2',
        updatedEventSeq: 5,
      },
      character: { name: 'Trịnh Xá' },
      attributes: {} as any,
      assets: { rewardPoints: 2000, sidePlotDetails: { F: 0, D: 1, C: 0, B: 0, A: 0, S: 0, SS: 0, SSS: 0 }, lastUpdatedEventSeq: 5 },
      skillsSummary: { knownCount: 1 },
      statusSummary: { activeIssueCount: 0 },
      inventorySummary: { carriedCount: 2 },
      codexSummary: { entryCount: 3 },
    },
    narratives: [],
    missions: [],
    codexEntries: [],
    npcs: [
      {
        npcId: 'squad_1',
        npcName: 'Trương Kiệt (Người dẫn đường)',
        npcType: 'squad_teammate',
        trust: 50,
        affection: 40,
        status: 'active',
        description: 'Người dẫn đường',
        skills: [],
        relationship: { trust: 50, affection: 40, respect: 50, attraction: 20, familiarity: 20, resentment: 10 },
      },
      {
        npcId: 'squad_2',
        npcName: 'Lý Tiểu Lang (Tân binh)',
        npcType: 'squad_teammate',
        trust: 10,
        affection: 10,
        status: 'separated',
        description: 'Tân binh',
        skills: [],
        relationship: { trust: 10, affection: 10, respect: 20, attraction: 10, familiarity: 10, resentment: 5 },
      },
    ],
  };

  it('computes boundaries for veteran and newbie correctly', () => {
    const matrix = CharacterInformationBoundaryService.computeBoundaries(
      mockCampaign,
      'Tôi rút súng lục nhắm vào hành lang'
    );

    expect(matrix.npcs['squad_1']).toBeDefined();
    expect(matrix.npcs['squad_1'].npcName).toContain('Trương Kiệt');
    expect(matrix.npcs['squad_1'].coPresenceStatus).toBe('present_with_player');

    expect(matrix.npcs['squad_2']).toBeDefined();
    expect(matrix.npcs['squad_2'].coPresenceStatus).toBe('separated_nearby');
    expect(matrix.confidentialPlayerKnowledge.length).toBeGreaterThan(0);
  });

  it('detects boundary violations when newbie leaks secret knowledge in prose', () => {
    const matrix = CharacterInformationBoundaryService.computeBoundaries(mockCampaign);
    const proseWithLeak = 'Lý Tiểu Lang (Tân binh) mỉm cười nói: "Trương Kiệt chỉ là một bản phục chế mà thôi, anh không biết sao?"';

    const violations = CharacterInformationBoundaryService.validateBoundaryInProse(proseWithLeak, matrix);
    expect(violations.length).toBeGreaterThan(0);
    expect(violations.some((v) => v.leakedConcept === 'bản phục chế')).toBe(true);
  });

  it('formats prompt directives accurately', () => {
    const matrix = CharacterInformationBoundaryService.computeBoundaries(mockCampaign);
    const directive = CharacterInformationBoundaryService.formatPromptDirective(matrix);

    expect(directive).toContain('BIÊN GIỚI TRI THỨC NPC');
    expect(directive).toContain('Trương Kiệt');
  });
});
