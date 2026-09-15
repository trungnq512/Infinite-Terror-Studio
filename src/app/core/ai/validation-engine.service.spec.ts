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

  it('should classify player action as VALID on client-side and delegate semantic evaluation to AI', () => {
    const result = service.validateUserAction('đóng vai cựu binh và quan sát', {} as CampaignSnapshot);
    expect(result.severity).toBe('VALID');
    expect(result.isValid).toBe(true);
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
