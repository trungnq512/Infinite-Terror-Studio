import { Injectable, signal, computed } from '@angular/core';
import {
  BaseRegistryEntity,
  ItemRegistryEntity,
  StatusRegistryEntity,
  NpcRegistryEntity,
  TeammateRegistryEntity,
  WorldRegistryEntity,
  CodexRegistryEntity,
  SkillRegistryEntity,
  EntityKind,
  ActiveItemInstance,
  ItemSalvageResult
} from '../domain/entity-registry.models';
import { CANONICAL_ENTITIES } from '../domain/canonical-entities';

@Injectable({
  providedIn: 'root'
})
export class EntityRegistryService {
  private readonly registry = signal<Map<string, BaseRegistryEntity>>(new Map());

  constructor() {
    this.seedDefaultCanonicalEntities();
  }

  /**
   * Register or update an entity in the primary key registry
   */
  public registerEntity(entity: BaseRegistryEntity): void {
    if (!entity.id || !entity.id.includes('_')) {
      // Ensure primary key format: [kind]_[slug]
      entity.id = `${entity.kind}_${entity.id || 'entity_' + Date.now()}`;
    }
    this.registry.update((map) => {
      const nextMap = new Map(map);
      nextMap.set(entity.id, entity);
      return nextMap;
    });
  }

  /**
   * Primary Key Lookup by ID
   */
  public getEntityById<T extends BaseRegistryEntity = BaseRegistryEntity>(id: string): T | undefined {
    return this.registry().get(id) as T | undefined;
  }

  /**
   * Convenience lookup for World entities
   */
  public getWorldById(worldId: string): WorldRegistryEntity | undefined {
    return this.getEntityById<WorldRegistryEntity>(worldId);
  }

  /**
   * Search or lookup entity by ID or name
   */
  public findEntityByIdOrName<T extends BaseRegistryEntity = BaseRegistryEntity>(query: string): T | undefined {
    if (!query) return undefined;
    const queryClean = query.toLowerCase().trim();
    
    // 1. Direct ID match
    const directMatch = this.registry().get(query);
    if (directMatch) return directMatch as T;

    // 2. Name or Alias match
    for (const entity of this.registry().values()) {
      if (entity.name.toLowerCase() === queryClean) return entity as T;
      if (entity.aliases?.some((alias) => alias.toLowerCase() === queryClean)) return entity as T;
    }
    return undefined;
  }

  /**
   * Register a dynamic entity discovered during narrative (CodexEntry)
   * Maps it to a canonical entity if not already present.
   */
  public registerDiscoveredEntity(entry: any): BaseRegistryEntity {
    // Check if already registered by stable ID or Name
    const existing = this.findEntityByIdOrName(entry.id) || this.findEntityByIdOrName(entry.name);
    if (existing) return existing;

    // Create a new registry entity
    const newEntity: BaseRegistryEntity = {
      id: entry.id || `${entry.kind || 'lore'}_${entry.name.toLowerCase().replace(/\s+/g, '_')}`,
      kind: (entry.kind as EntityKind) || 'lore',
      name: entry.name,
      aliases: entry.aliases || [],
      description: entry.description,
      tags: entry.tags || [],
    };

    this.registerEntity(newEntity);
    return newEntity;
  }

  /**
   * Get all entities of a specific kind
   */
  public getEntitiesByKind<T extends BaseRegistryEntity = BaseRegistryEntity>(kind: EntityKind): T[] {
    const results: T[] = [];
    for (const entity of this.registry().values()) {
      if (entity.kind === kind || (kind === 'item' && entity.kind === 'item_fragment')) {
        results.push(entity as T);
      }
    }
    return results;
  }

  /**
   * Item Salvage & Fragment Conversion
   * When an item reaches 0 durability or breaks:
   * - If user keeps broken parts or item supports fragmenting -> Converted into item_fragments
   * - Otherwise -> Purged
   */
  public salvageItem(activeItem: ActiveItemInstance, keepBrokenParts = true): ItemSalvageResult {
    const registered = this.getEntityById<ItemRegistryEntity>(activeItem.itemId);
    const canFragment = keepBrokenParts && (registered?.canFragment !== false);

    if (canFragment && registered?.fragmentResultIds?.length) {
      const spawnedFragments: ActiveItemInstance[] = [];

      for (const fragId of registered.fragmentResultIds) {
        const fragMeta = this.getEntityById<ItemRegistryEntity>(fragId);
        if (fragMeta) {
          spawnedFragments.push({
            itemId: fragMeta.id,
            name: fragMeta.name,
            kind: 'item_fragment',
            durability: fragMeta.durability ?? 30,
            maxDurability: fragMeta.maxDurability ?? 30,
            isBroken: false,
            canSalvageFragments: false
          });
        }
      }

      return {
        originalItemId: activeItem.itemId,
        action: 'CONVERTED_TO_FRAGMENTS',
        reason: `Vật phẩm '${activeItem.name}' bị nứt vỡ nhưng được giữ lại mảnh vỡ có thể tái chế/sử dụng.`,
        spawnedFragments
      };
    }

    // Default salvage for items with generic fragment generation
    if (keepBrokenParts) {
      const genericFragmentId = `item_frag_${activeItem.itemId.replace(/^item_/, '')}_scrap`;
      const genericFragmentName = `Mảnh vỡ ${activeItem.name}`;

      // Dynamically register if not exists
      if (!this.getEntityById(genericFragmentId)) {
        this.registerEntity({
          id: genericFragmentId,
          kind: 'item_fragment',
          name: genericFragmentName,
          description: `Mảnh vỡ còn sót lại từ ${activeItem.name}, có thể sử dụng làm nguyên liệu chế tạo hoặc công cụ tạm thời.`,
          utility: 'Vật liệu chế tạo / Công cụ thủ công'
        } as ItemRegistryEntity);
      }

      return {
        originalItemId: activeItem.itemId,
        action: 'CONVERTED_TO_FRAGMENTS',
        reason: `Vật phẩm '${activeItem.name}' bị hỏng nát và chuyển đổi thành mảnh vỡ linh kiện.`,
        spawnedFragments: [
          {
            itemId: genericFragmentId,
            name: genericFragmentName,
            kind: 'item_fragment',
            durability: 20,
            maxDurability: 20,
            isBroken: false,
            canSalvageFragments: false
          }
        ]
      };
    }

    return {
      originalItemId: activeItem.itemId,
      action: 'PURGED',
      reason: `Vật phẩm '${activeItem.name}' bị tiêu hủy hoàn toàn hoặc văng mất.`,
      spawnedFragments: []
    };
  }

  /**
   * Seed canonical entity registry defaults
   */
  private seedDefaultCanonicalEntities(): void {
    for (const entity of CANONICAL_ENTITIES) {
      this.registerEntity(entity);
    }
  }
}
