import { CampaignSnapshot } from '../../types.js';
import { BoundedLruCache } from '../utils/lru-cache.util.js';

interface CampaignRecord {
  snapshot: CampaignSnapshot;
  completedIdempotencyKeys: Set<string>;
}

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/**
 * Process-local canonical repository for the migration boundary.
 * Uses a BoundedLruCache to keep server process memory strictly bounded.
 */
export class CampaignStateRepository {
  private readonly records = new BoundedLruCache<string, CampaignRecord>(50, 2 * 60 * 60 * 1000);

  loadOrHydrate(snapshot: CampaignSnapshot): CampaignSnapshot {
    const existing = this.records.get(snapshot.id);
    if (existing) return clone(existing.snapshot);

    const canonical = clone(snapshot);
    this.records.set(snapshot.id, { snapshot: canonical, completedIdempotencyKeys: new Set() });
    return clone(canonical);
  }

  isDuplicate(campaignId: string, idempotencyKey: string): boolean {
    return this.records.get(campaignId)?.completedIdempotencyKeys.has(idempotencyKey) ?? false;
  }

  commit(snapshot: CampaignSnapshot, idempotencyKey: string): void {
    let record = this.records.get(snapshot.id);
    if (!record) {
      record = {
        snapshot: clone(snapshot),
        completedIdempotencyKeys: new Set<string>(),
      };
    } else {
      record.snapshot = clone(snapshot);
    }

    record.completedIdempotencyKeys.add(idempotencyKey);
    // Keep idempotency keys bounded to 100 recent keys
    if (record.completedIdempotencyKeys.size > 100) {
      const oldestKey = record.completedIdempotencyKeys.values().next().value;
      if (oldestKey !== undefined) {
        record.completedIdempotencyKeys.delete(oldestKey);
      }
    }

    this.records.set(snapshot.id, record);
  }

  overwrite(snapshot: CampaignSnapshot): void {
    const canonical = clone(snapshot);
    const existing = this.records.get(snapshot.id);
    const keys = existing ? existing.completedIdempotencyKeys : new Set<string>();
    this.records.set(snapshot.id, { snapshot: canonical, completedIdempotencyKeys: keys });
  }

  clear(): void {
    this.records.clear();
  }
}
