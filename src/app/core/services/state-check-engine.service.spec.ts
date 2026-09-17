import { TestBed } from '@angular/core/testing';
import { StateCheckEngineService, AttributeStats } from './state-check-engine.service';
import { EntityRegistryService } from './entity-registry.service';
import { ActiveStatusInstance } from '../domain/entity-registry.models';
import { SidebarSnapshot } from '../../../types';

describe('StateCheckEngineService', () => {
  let service: StateCheckEngineService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [EntityRegistryService, StateCheckEngineService]
    });
    service = TestBed.inject(StateCheckEngineService);
  });

  it('should initialize character stamina at 100% capacity', () => {
    const mockSidebar = {
      eventSeq: 1,
      sceneContext: { timeLabel: '00:00', locationLabel: 'Lab', updatedEventSeq: 1 },
      character: { name: 'Player One', stamina: { current: 30, max: 100 } },
      attributes: {} as any,
      assets: {} as any,
      skillsSummary: { knownCount: 0 },
      statusSummary: { activeIssueCount: 0 },
      inventorySummary: { carriedCount: 0 },
      codexSummary: { entryCount: 0 }
    } as SidebarSnapshot;

    const initialized = service.initializeCharacterStamina(mockSidebar);
    expect(initialized.character.stamina?.current).toBe(140);
    expect(initialized.character.stamina?.max).toBe(140);
    expect(initialized.character.stamina?.current).toBe(initialized.character.stamina?.max);
  });

  it('should auto-expire active statuses when eventSeq reaches expiresAtSeq', () => {
    const activeStatuses: ActiveStatusInstance[] = [
      {
        statusId: 'status_bleeding_01',
        name: 'Chảy máu',
        category: 'debuff',
        appliedAtSeq: 1,
        expiresAtSeq: 5,
        durationRemainingTurns: 4
      },
      {
        statusId: 'status_clear_mind_01',
        name: 'Tĩnh tâm',
        category: 'buff',
        appliedAtSeq: 1,
        expiresAtSeq: 10,
        durationRemainingTurns: 9
      }
    ];

    const result = service.checkTurnStatusExpirations(activeStatuses, 5);
    expect(result.expired.length).toBe(1);
    expect(result.expired[0].statusId).toBe('status_bleeding_01');
    expect(result.active.length).toBe(1);
    expect(result.active[0].statusId).toBe('status_clear_mind_01');
  });

  it('should clear Clear Mind and apply Dizzy status if Mind Control strikes with insufficient mentalForce', () => {
    const activeStatuses: ActiveStatusInstance[] = [
      {
        statusId: 'status_clear_mind_01',
        name: 'Tĩnh Tâm / Clear Mind',
        category: 'buff',
        appliedAtSeq: 1,
        expiresAtSeq: 10
      }
    ];

    const insufficientStats: AttributeStats = {
      intelligence: 80,
      mentalForce: 90, // < 120 required
      neuralReflex: 80,
      muscleStrength: 80,
      cellVitality: 80,
      immunity: 80
    };

    const resolution = service.processStatusConflict(
      'status_mind_control_01',
      activeStatuses,
      insufficientStats,
      2
    );

    expect(resolution.removedStatuses.some((s) => s.statusId === 'status_clear_mind_01')).toBe(true);
    expect(resolution.appliedStatuses.some((s) => s.statusId === 'status_dizzy_01')).toBe(true);
    expect(resolution.conflictLog.join('\n')).toContain('bị phá vỡ hoàn toàn');
  });

  it('should retain Clear Mind if player has sufficient mentalForce to resist Mind Control', () => {
    const activeStatuses: ActiveStatusInstance[] = [
      {
        statusId: 'status_clear_mind_01',
        name: 'Tĩnh Tâm / Clear Mind',
        category: 'buff',
        appliedAtSeq: 1,
        expiresAtSeq: 10
      }
    ];

    const highStats: AttributeStats = {
      intelligence: 130,
      mentalForce: 150, // >= 120 required
      neuralReflex: 100,
      muscleStrength: 100,
      cellVitality: 100,
      immunity: 100
    };

    const resolution = service.processStatusConflict(
      'status_mind_control_01',
      activeStatuses,
      highStats,
      2
    );

    expect(resolution.updatedStatuses.some((s) => s.statusId === 'status_clear_mind_01')).toBe(true);
    expect(resolution.appliedStatuses.length).toBe(0);
    expect(resolution.conflictLog.join('\n')).toContain('cản phá thành công');
  });
});

