import { CampaignSnapshot } from '../../types.js';

interface CampaignRecord {
  snapshot: CampaignSnapshot;
  completedIdempotencyKeys: Set<string>;
}

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/**
 * Process-local canonical repository for the migration boundary.
 * The interface deliberately centralizes state ownership so it can be backed by
 * IndexedDB, SQLite, or a remote store without changing the coordinator.
 */
export class CampaignStateRepository {
  private readonly records = new Map<string, CampaignRecord>();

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
    const record = this.records.get(snapshot.id) || {
      snapshot: clone(snapshot),
      completedIdempotencyKeys: new Set<string>(),
    };
    record.snapshot = clone(snapshot);
    record.completedIdempotencyKeys.add(idempotencyKey);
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
