import { TestBed } from '@angular/core/testing';
import { EntityRegistryService } from './entity-registry.service';
import { ActiveItemInstance, NpcRegistryEntity } from '../domain/entity-registry.models';

describe('EntityRegistryService', () => {
  let service: EntityRegistryService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [EntityRegistryService]
    });
    service = TestBed.inject(EntityRegistryService);
  });

  it('should be created and contain canonical default entities', () => {
    expect(service).toBeTruthy();
    const clearMind = service.getEntityById('status_clear_mind_01');
    expect(clearMind).toBeDefined();
    expect(clearMind?.name).toContain('Tĩnh Tâm');
  });

  it('should register and retrieve new entities by primary key [kind]_[slug]', () => {
    service.registerEntity({
      id: 'npc_alien_queen_01',
      kind: 'npc',
      name: 'Alien Queen',
      description: 'Mẫu thể Xenomorph chúa',
      isBoss: true
    } as NpcRegistryEntity);

    const retrieved = service.getEntityById('npc_alien_queen_01');
    expect(retrieved).toBeDefined();
    expect(retrieved?.name).toBe('Alien Queen');
  });

  it('should salvage items with durability 0 into item fragments', () => {
    const knifeInstance: ActiveItemInstance = {
      itemId: 'item_survival_knife_01',
      name: 'Dao Găm Sinh Tồn M9',
      kind: 'item',
      durability: 0,
      maxDurability: 100,
      isBroken: true,
      canSalvageFragments: true
    };

    const result = service.salvageItem(knifeInstance, true);
    expect(result.action).toBe('CONVERTED_TO_FRAGMENTS');
    expect(result.spawnedFragments.length).toBeGreaterThan(0);
    expect(result.spawnedFragments[0].kind).toBe('item_fragment');
  });

  it('should purge item if salvage is disabled or not fragmented', () => {
    const itemInstance: ActiveItemInstance = {
      itemId: 'item_generic_spray_01',
      name: 'Bình xịt y tế',
      kind: 'item',
      durability: 0,
      maxDurability: 50,
      isBroken: true,
      canSalvageFragments: false
    };

    const result = service.salvageItem(itemInstance, false);
    expect(result.action).toBe('PURGED');
    expect(result.spawnedFragments.length).toBe(0);
  });
});

