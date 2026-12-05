import { Injectable, signal } from '@angular/core';

export interface CodexEntryProgression {
  turnSeq?: number;
  timestamp?: string;
  note: string;
}

export interface CodexEntryModel {
  id: string;
  name: string;
  kind: 'lore' | 'npc' | 'item' | 'quest' | 'location' | 'god_system' | 'skill' | 'status' | 'foundation' | 'upgrade' | string;
  category?: string;
  description: string;
  updatedDescription?: string;
  progressionHistory?: CodexEntryProgression[] | string[];
  tags?: string[];
  aliases?: string[];
  isQuestItem?: boolean;
  significance?: string;
  confidence?: number;
  sourceType?: string;
  metadata?: Record<string, any>;
}

export interface DiscoveredStats {
  total: number;
  lore: number;
  npc: number;
  items: number;
  quests: number;
  questItems: number;
  upgrade: number;
}

@Injectable({
  providedIn: 'root'
})
export class CodexDictionaryService {
  // Primary in-memory cached storage for lazy loading and fast access
  private readonly entryMap = new Map<string, CodexEntryModel>();

  // Inverted search index: token -> Set<entryId>
  private readonly searchIndex = new Map<string, Set<string>>();

  // Cached stats for instantaneous UI binding
  private readonly cachedStats = signal<DiscoveredStats>({
    total: 0,
    lore: 0,
    npc: 0,
    items: 0,
    quests: 0,
    questItems: 0,
    upgrade: 0
  });

  // Signal holding the active entry list version counter
  private readonly indexVersion = signal<number>(0);

  /**
   * Lazily loads, updates, and indexes codex entries.
   * Avoids re-processing unchanged entries.
   */
  public loadAndIndexEntries(rawEntries: any[]): void {
    if (!Array.isArray(rawEntries)) return;

    let modified = false;

    for (const raw of rawEntries) {
      if (!raw || !raw.name) continue;

      const id = raw.id || `codex-${raw.name.toLowerCase().trim().replace(/\s+/g, '-')}`;
      const isQuestItem = Boolean(
        raw.isQuestItem ||
        (raw.kind === 'item' && (
          (raw.tags && (raw.tags.includes('quest_item') || raw.tags.includes('quest-item') || raw.tags.includes('nhiệm vụ') || raw.tags.includes('quest'))) ||
          (raw.description && (raw.description.toLowerCase().includes('nhiệm vụ') || raw.description.toLowerCase().includes('quest') || raw.description.toLowerCase().includes('đạo cụ')))
        ))
      );

      const normalized: CodexEntryModel = {
        id,
        name: raw.name,
        kind: raw.kind || 'lore',
        category: raw.category || raw.kind || 'Lore',
        description: raw.description || 'Chưa có thông tin chi tiết.',
        updatedDescription: raw.updatedDescription || raw.latestUpdate || undefined,
        progressionHistory: this.normalizeProgression(raw.progressionHistory || raw.updates),
        tags: Array.isArray(raw.tags) ? raw.tags : [],
        aliases: Array.isArray(raw.aliases) ? raw.aliases : [],
        isQuestItem,
        significance: raw.significance || raw.importance || undefined,
        confidence: typeof raw.confidence === 'number' ? raw.confidence : 0.95,
        sourceType: raw.sourceType || 'codex',
        metadata: raw.metadata || {}
      };

      const existing = this.entryMap.get(id);
      if (!existing || JSON.stringify(existing) !== JSON.stringify(normalized)) {
        this.entryMap.set(id, normalized);
        this.indexSingleEntry(normalized);
        modified = true;
      }
    }

    if (modified || this.entryMap.size !== this.cachedStats().total) {
      this.recalculateStats();
      this.indexVersion.update(v => v + 1);
    }
  }

  /**
   * Fast search lookup leveraging inverted search index.
   * Returns matching items filtered by category.
   */
  public searchEntries(query: string, category: string = 'all'): CodexEntryModel[] {
    const cleanQuery = (query || '').toLowerCase().trim();
    const allEntries = Array.from(this.entryMap.values());

    let matches: CodexEntryModel[] = [];

    if (!cleanQuery) {
      matches = allEntries;
    } else {
      const queryTokens = this.tokenize(cleanQuery);
      if (queryTokens.length === 0) {
        matches = allEntries;
      } else {
        // Collect candidate entry IDs via token set intersection
        let candidateIds: Set<string> | null = null;

        for (const token of queryTokens) {
          const matchingIdsForToken = new Set<string>();
          
          // Match token exact or prefix
          for (const [indexToken, entryIds] of this.searchIndex.entries()) {
            if (indexToken.includes(token)) {
              for (const eid of entryIds) {
                matchingIdsForToken.add(eid);
              }
            }
          }

          if (candidateIds === null) {
            candidateIds = matchingIdsForToken;
          } else {
            // Intersection
            const nextCandidates = new Set<string>();
            for (const id of candidateIds) {
              if (matchingIdsForToken.has(id)) {
                nextCandidates.add(id);
              }
            }
            candidateIds = nextCandidates;
          }
        }

        if (candidateIds && candidateIds.size > 0) {
          matches = Array.from(candidateIds)
            .map(id => this.entryMap.get(id)!)
            .filter(Boolean);
        } else {
          matches = [];
        }
      }
    }

    // Apply category filter
    if (category === 'all') {
      return matches;
    }

    return matches.filter(e => {
      if (category === 'lore') {
        return e.kind === 'lore' || e.kind === 'location' || e.kind === 'god_system';
      }
      if (category === 'npc') {
        return e.kind === 'npc';
      }
      if (category === 'item') {
        return e.kind === 'item';
      }
      if (category === 'quest') {
        return e.kind === 'quest' || e.isQuestItem;
      }
      if (category === 'skill') {
        return e.kind === 'skill';
      }
      if (category === 'status') {
        return e.kind === 'status' || e.kind === 'buff_temporary';
      }
      if (category === 'foundation') {
        return e.kind === 'foundation';
      }
      if (category === 'upgrade') {
        return e.kind === 'upgrade' || e.kind?.startsWith('upgrade') || (e.tags || []).some(t => String(t).toLowerCase() === 'upgrade') || e.category === 'Upgrade';
      }
      return e.kind === category;
    });
  }

  /**
   * Get direct entry by ID
   */
  public getEntryById(id: string): CodexEntryModel | undefined {
    return this.entryMap.get(id);
  }

  /**
   * Returns active category stats
   */
  public getDiscoveredStats(): DiscoveredStats {
    return this.cachedStats();
  }

  /**
   * Clear cache if switching campaign
   */
  public clearCache(): void {
    this.entryMap.clear();
    this.searchIndex.clear();
    this.cachedStats.set({
      total: 0,
      lore: 0,
      npc: 0,
      items: 0,
      quests: 0,
      questItems: 0,
      upgrade: 0,
    });
    this.indexVersion.update(v => v + 1);
  }

  // --- PRIVATE HELPER METHODS ---

  private indexSingleEntry(entry: CodexEntryModel): void {
    const textToTokenize = [
      entry.name,
      entry.description,
      entry.updatedDescription || '',
      ...(entry.tags || []),
      ...(entry.aliases || []),
      entry.kind,
      entry.significance || '',
      entry.category || ''
    ].join(' ');

    const tokens = this.tokenize(textToTokenize);

    for (const token of tokens) {
      if (!this.searchIndex.has(token)) {
        this.searchIndex.set(token, new Set<string>());
      }
      this.searchIndex.get(token)!.add(entry.id);
    }
  }

  private tokenize(text: string): string[] {
    return text
      .toLowerCase()
      .replace(/[^\w\sàáảãạâầấẩẫậăằắẳẵặèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/g, ' ')
      .split(/\s+/)
      .filter(t => t.length >= 2);
  }

  private normalizeProgression(raw: any): CodexEntryProgression[] {
    if (!raw) return [];
    if (Array.isArray(raw)) {
      return raw.map(item => {
        if (typeof item === 'string') {
          return { note: item };
        }
        return {
          turnSeq: item.turnSeq || item.turn,
          timestamp: item.timestamp || item.time,
          note: item.note || item.content || item.description || ''
        };
      }).filter(i => i.note.trim().length > 0);
    }
    if (typeof raw === 'string') {
      return [{ note: raw }];
    }
    return [];
  }

  private recalculateStats(): void {
    const all = Array.from(this.entryMap.values());
    const lore = all.filter(e => e.kind === 'lore' || e.kind === 'location' || e.kind === 'god_system').length;
    const npc = all.filter(e => e.kind === 'npc').length;
    const items = all.filter(e => e.kind === 'item').length;
    const quests = all.filter(e => e.kind === 'quest').length;
    const questItems = all.filter(e => e.isQuestItem).length;
    const upgrade = all.filter(e => e.kind === 'upgrade' || e.kind?.startsWith('upgrade') || (e.tags || []).some(t => String(t).toLowerCase() === 'upgrade') || e.category === 'Upgrade').length;

    this.cachedStats.set({
      total: all.length,
      lore,
      npc,
      items,
      quests,
      questItems,
      upgrade
    });
  }
}
