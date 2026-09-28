/**
 * Lossless Entity Mapper Utility
 * 
 * Provides deterministic canonical ID generation, bidirectional lookup indexing,
 * and lossless entity reconciliation for all game models (Missions, NPCs, Items,
 * Skills, Statuses, Lore, and Tactical Objects).
 */

export interface IdentifiedEntity {
  id?: string;
  name?: string;
  title?: string;
  npcId?: string;
  kind?: string;
  [key: string]: any;
}

export class LosslessEntityMapper {
  /**
   * Generates a deterministic canonical ID from kind and name/title.
   * e.g., ('item', 'Dao găm M9') => 'item_dao_gam_m9'
   * e.g., ('mission', 'Sống sót qua 24 giờ') => 'mission_song_sot_qua_24_gio'
   */
  public static generateCanonicalId(kind: string, rawName: string, indexOrSuffix?: string | number): string {
    const cleanKind = (kind || 'entity').toLowerCase().replace(/[^a-z0-9_]/g, '_');
    const slug = this.slugify(rawName || 'unknown');
    const suffix = indexOrSuffix !== undefined ? `_${indexOrSuffix}` : '';
    return `${cleanKind}_${slug}${suffix}`;
  }

  /**
   * Slugifies Vietnamese or accented text into an alphanumeric kebab/snake token.
   */
  public static slugify(text: string): string {
    if (!text) return 'unnamed';
    return String(text)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'd')
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'entity';
  }

  /**
   * Resolves the primary unique ID of any entity safely.
   */
  public static getEntityId(entity: IdentifiedEntity | null | undefined, fallbackKind = 'entity'): string {
    if (!entity) return '';
    if (entity.id && typeof entity.id === 'string' && entity.id.trim().length > 0) {
      return entity.id.trim();
    }
    if (entity.npcId && typeof entity.npcId === 'string' && entity.npcId.trim().length > 0) {
      return entity.npcId.trim();
    }
    if (entity.entityId && typeof entity.entityId === 'string' && entity.entityId.trim().length > 0) {
      return entity.entityId.trim();
    }
    const name = entity.name || entity.title || entity.npcName || 'unnamed';
    const kind = entity.kind || fallbackKind;
    return this.generateCanonicalId(kind, name);
  }

  /**
   * Builds an O(1) lookup Map by ID, including aliases and normalized keys for lossless matching.
   */
  public static buildEntityMap<T extends IdentifiedEntity>(entities: T[]): Map<string, T> {
    const map = new Map<string, T>();
    if (!Array.isArray(entities)) return map;

    for (const entity of entities) {
      if (!entity) continue;
      const primaryId = this.getEntityId(entity);
      if (primaryId) {
        map.set(primaryId, entity);
        map.set(primaryId.toLowerCase(), entity);
      }

      const name = entity.name || entity.title || entity.npcName;
      if (name) {
        map.set(`name:${name.toLowerCase().trim()}`, entity);
        const slugKey = this.slugify(name);
        map.set(`slug:${slugKey}`, entity);
      }

      if (Array.isArray(entity.aliases)) {
        for (const alias of entity.aliases) {
          if (typeof alias === 'string' && alias.trim()) {
            map.set(`alias:${alias.toLowerCase().trim()}`, entity);
          }
        }
      }
    }
    return map;
  }

  /**
   * Reconciles an entity list losslessly against additions, updates, and removals based on deterministic ID.
   */
  public static reconcileList<T extends IdentifiedEntity>(
    existingList: T[],
    deltas: {
      add?: Partial<T>[];
      update?: Partial<T>[];
      remove?: (string | Partial<T>)[];
    },
    defaultKind = 'entity'
  ): T[] {
    const existing = Array.isArray(existingList) ? [...existingList] : [];
    const resultMap = new Map<string, T>();

    // 1. Index existing items
    for (const item of existing) {
      const id = this.getEntityId(item, defaultKind);
      if (id) {
        resultMap.set(id, { ...item, id });
      }
    }

    // 2. Process removals
    if (Array.isArray(deltas.remove)) {
      for (const removeTarget of deltas.remove) {
        if (!removeTarget) continue;
        const targetId = typeof removeTarget === 'string'
          ? (removeTarget.includes('_') ? removeTarget.trim() : this.generateCanonicalId(defaultKind, removeTarget))
          : this.getEntityId(removeTarget, defaultKind);

        resultMap.delete(targetId);

        // Also check if removeTarget is a raw name
        if (typeof removeTarget === 'string') {
          const targetNameLower = removeTarget.toLowerCase().trim();
          for (const [key, item] of resultMap.entries()) {
            const itemNameLower = (item.name || item.title || item.npcName || '').toLowerCase().trim();
            if (itemNameLower === targetNameLower || key === targetNameLower) {
              resultMap.delete(key);
            }
          }
        }
      }
    }

    // 3. Process updates (lossless merge)
    if (Array.isArray(deltas.update)) {
      for (const updateItem of deltas.update) {
        if (!updateItem) continue;
        const updateId = this.getEntityId(updateItem, defaultKind);
        let matchedKey: string | null = null;

        if (resultMap.has(updateId)) {
          matchedKey = updateId;
        } else {
          const updateName = String(updateItem.name || updateItem.title || updateItem.npcName || '').toLowerCase().trim();
          for (const [key, item] of resultMap.entries()) {
            const itemName = String(item.name || item.title || item.npcName || '').toLowerCase().trim();
            if (updateName && itemName === updateName) {
              matchedKey = key;
              break;
            }
          }
        }

        if (matchedKey) {
          const current = resultMap.get(matchedKey)!;
          resultMap.set(matchedKey, {
            ...current,
            ...updateItem,
            id: current.id || updateId,
          } as T);
        } else {
          // If not found in update, treat as add
          resultMap.set(updateId, {
            ...updateItem,
            id: updateId,
          } as T);
        }
      }
    }

    // 4. Process additions
    if (Array.isArray(deltas.add)) {
      for (const addItem of deltas.add) {
        if (!addItem) continue;
        const addId = this.getEntityId(addItem, defaultKind);
        let existingKey: string | null = null;

        // Check if this item upgrades from / replaces an existing entity
        const upgradesFromId = (addItem as any).upgradesFrom || (addItem as any).replacesId || (addItem as any).replacesSkillId || (addItem as any).replacesStatusId;
        let upgradedPreviousEntity: T | null = null;

        if (upgradesFromId && resultMap.has(upgradesFromId)) {
          upgradedPreviousEntity = resultMap.get(upgradesFromId)!;
          resultMap.delete(upgradesFromId);
        }

        if (resultMap.has(addId)) {
          existingKey = addId;
        } else {
          const addName = String(addItem.name || addItem.title || addItem.npcName || '').toLowerCase().trim();
          for (const [key, item] of resultMap.entries()) {
            const itemName = String(item.name || item.title || item.npcName || '').toLowerCase().trim();
            if (addName && itemName === addName) {
              existingKey = key;
              break;
            }
          }
        }

        if (existingKey) {
          const current = resultMap.get(existingKey)!;
          // Merge preserving existing fields and combine stack counts if present
          const currentStacks = Number((current as any).stackCount || (current as any).stacks) || 1;
          const newStacks = Number((addItem as any).stackCount || (addItem as any).stacks) || 1;
          const mergedStacks = (addItem as any).stackCount !== undefined ? (addItem as any).stackCount : (currentStacks > 1 ? currentStacks : newStacks);

          resultMap.set(existingKey, {
            ...current,
            ...addItem,
            id: current.id || addId,
            stackCount: mergedStacks,
          } as T);
        } else {
          const newEntity: any = {
            ...addItem,
            id: addId,
          };

          // Attach progression history if replacing a previous tier
          if (upgradedPreviousEntity) {
            const prevHistory = Array.isArray((upgradedPreviousEntity as any).progressionHistory)
              ? [...(upgradedPreviousEntity as any).progressionHistory]
              : [];
            
            if (!prevHistory.some(p => p.id === upgradedPreviousEntity!.id)) {
              prevHistory.push({
                id: upgradedPreviousEntity.id,
                name: upgradedPreviousEntity.name || upgradedPreviousEntity.title,
                level: (upgradedPreviousEntity as any).level,
                stage: (upgradedPreviousEntity as any).stage,
                description: (upgradedPreviousEntity as any).description,
              });
            }
            newEntity.progressionHistory = prevHistory;
          }

          resultMap.set(addId, newEntity as T);
        }
      }
    }

    return Array.from(resultMap.values());
  }
}
