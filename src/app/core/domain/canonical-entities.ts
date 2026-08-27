import { 
  BaseRegistryEntity, 
  ItemRegistryEntity, 
  StatusRegistryEntity, 
  NpcRegistryEntity, 
  TeammateRegistryEntity, 
  WorldRegistryEntity,
  SkillRegistryEntity
} from './entity-registry.models.js';

/**
 * ============================================================================
 * INFINITE TERROR SYSTEM GUIDE: HOW TO REGISTER CANONICAL ENTITIES
 * ============================================================================
 * 
 * To ensure consistent game simulation across the client and AI models, 
 * you can register custom entities into the ledger registry.
 * 
 * ----------------------------------------------------------------------------
 * 1. REGISTRY DATA ARCHITECTURE
 * ----------------------------------------------------------------------------
 * Every entity in the Infinite Terror simulation must adhere to the models
 * defined in 'entity-registry.models.ts'. The supported entity kinds are:
 * - 'status'      : Dynamic player buffs, debuffs, or injuries (e.g. bleeding, clear mind).
 * - 'item'        : Useable weapons, items, consumables (e.g. survival knife, herbs).
 * - 'item_fragment': Salvaged parts from broken items used for crafting.
 * - 'npc'         : Key characters, bosses, or environmental actors in the film.
 * - 'teammate'    : Squad members/comrades in the Asian team.
 * - 'world'       : Whole movies, continuous scenarios, or primary timelines.
 * - 'skill'       : Passive or active abilities the player possesses (e.g. firearms basic, gene lock).
 * 
 * ----------------------------------------------------------------------------
 * 2. STRUCTURAL CONSTRAINTS & PATTERNS
 * ----------------------------------------------------------------------------
 * - 'id'          : Must be a lowercase snake_case unique string with a namespace 
 *                   prefix representing its kind and unique identifier.
 *                   Format: [kind]_[identifier]_[version] 
 *                   Examples: 'status_adrenaline_01', 'item_beretta_m92fs_01'
 * - 'aliases'     : String array of common names/synonyms used in the narrative text 
 *                   for fuzzy matching.
 * - 'description' : Precise, literary Vietnamese prose describing physical form, utility, 
 *                   or gameplay consequences.
 * 
 * ----------------------------------------------------------------------------
 * 3. CODE EXAMPLE: REGISTERING ENTITIES DYNAMICALLY
 * ----------------------------------------------------------------------------
 * To register an entity programmatically, inject 'EntityRegistryService' and 
 * invoke the '.registerEntity(entity: BaseRegistryEntity)' method.
 * 
 * @example
 * ```typescript
 * import { inject } from '@angular/core';
 * import { EntityRegistryService } from './entity-registry.service';
 * 
 * const registry = inject(EntityRegistryService);
 * 
 * // 1. Register a Status (Buff/Debuff)
 * registry.registerEntity({
 *   id: 'status_clear_mind_01',
 *   kind: 'status',
 *   name: 'Tĩnh Tâm / Clear Mind',
 *   aliases: ['Clear Mind', 'Tĩnh Tâm'],
 *   description: 'Tăng khả năng kháng tinh thần, giảm sát thương hoảng loạn.',
 *   category: 'buff',
 *   defaultDurationTurns: 5
 * } as StatusRegistryEntity);
 * 
 * // 2. Register a Weapon/Item
 * registry.registerEntity({
 *   id: 'item_survival_knife_01',
 *   kind: 'item',
 *   name: 'Dao Găm Sinh Tồn M9',
 *   aliases: ['Dao M9', 'Dao găm'],
 *   description: 'Dao sinh tồn bằng hợp kim titan cực kỳ sắc bén.',
 *   durability: 100,
 *   maxDurability: 100,
 *   canFragment: true,
 *   fragmentResultIds: ['item_frag_knife_blade_01']
 * } as ItemRegistryEntity);
 * ```
 */

export const CANONICAL_ENTITIES: BaseRegistryEntity[] = [
  {
    id: 'status_clear_mind_01',
    kind: 'status',
    name: 'Tĩnh Tâm / Clear Mind',
    aliases: ['Clear Mind', 'Tĩnh Tâm'],
    description: 'Tăng khả năng kháng tinh thần, giảm sát thương hoảng loạn.',
    category: 'buff',
    defaultDurationTurns: 5
  } as StatusRegistryEntity,
  {
    id: 'item_survival_knife_01',
    kind: 'item',
    name: 'Dao Găm Sinh Tồn M9',
    aliases: ['Dao M9', 'Dao găm'],
    description: 'Dao sinh tồn bằng hợp kim titan cực kỳ sắc bén.',
    durability: 100,
    maxDurability: 100,
    canFragment: true,
    fragmentResultIds: ['item_frag_knife_blade_01']
  } as ItemRegistryEntity,
  {
    id: 'item_frag_knife_blade_01',
    kind: 'item_fragment',
    name: 'Mảnh vỡ lưỡi dao găm',
    description: 'Mảnh vỡ lưỡi thép từ Dao Găm Sinh Tồn M9.'
  } as ItemRegistryEntity
];
