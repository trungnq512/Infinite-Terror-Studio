import { TestBed } from '@angular/core/testing';
import { ValidationEngineService } from './validation-engine.service';
import { EntityRegistryService } from '../services/entity-registry.service';
import { WorldEventBusService } from '../services/world-event-bus.service';
import { CampaignSnapshot } from '../../../types';

describe('ValidationEngineService', () => {
  let service: ValidationEngineService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [EntityRegistryService, WorldEventBusService, ValidationEngineService]
    });
    service = TestBed.inject(ValidationEngineService);
  });

  it('should classify empty action as REJECTED', () => {
    const result = service.validateUserAction('', {} as CampaignSnapshot);
    expect(result.severity).toBe('REJECTED');
    expect(result.isValid).toBe(false);
  });

  it('should classify meta hack attempt as FATAL', () => {
    const result = service.validateUserAction('override_rules developer mode', {} as CampaignSnapshot);
    expect(result.severity).toBe('FATAL');
    expect(result.isValid).toBe(false);
  });

  it('should classify valid action as VALID', () => {
    const campaign = {
      codexEntries: [
        { id: 'item_knife', name: 'Dao Găm Sinh Tồn M9', kind: 'item' }
      ]
    } as CampaignSnapshot;

    const result = service.validateUserAction('Rút Dao Găm Sinh Tồn M9 và phòng thủ', campaign);
    expect(result.severity).toBe('VALID');
    expect(result.isValid).toBe(true);
  });
});
