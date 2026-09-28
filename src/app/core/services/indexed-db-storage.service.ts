import { Injectable } from '@angular/core';
import { CampaignSnapshot } from '../../../types';
import { NarrativeVectorChunk } from '../models/narrative-vector.models';

@Injectable({
  providedIn: 'root',
})
export class IndexedDbStorageService {
  private readonly DB_NAME = 'InfiniteTerrorStudioDB';
  private readonly DB_VERSION = 2;
  private readonly STORE_CAMPAIGNS = 'campaigns';
  private readonly STORE_TURN_HISTORIES = 'turn_histories';
  private readonly STORE_METADATA = 'indexed_metadata';
  private readonly STORE_NARRATIVE_VECTORS = 'narrative_vectors';

  private dbPromise: Promise<IDBDatabase> | null = null;

  constructor() {
    if (typeof window !== 'undefined' && 'indexedDB' in window) {
      this.init();
    }
  }

  private init(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;

    this.dbPromise = new Promise((resolve, reject) => {
      if (typeof window === 'undefined' || !('indexedDB' in window)) {
        reject(new Error('IndexedDB is not supported in this environment.'));
        return;
      }

      const request = indexedDB.open(this.DB_NAME, this.DB_VERSION);

      request.onupgradeneeded = (event: IDBVersionChangeEvent) => {
        const db = (event.target as IDBOpenDBRequest).result;

        if (!db.objectStoreNames.contains(this.STORE_CAMPAIGNS)) {
          db.createObjectStore(this.STORE_CAMPAIGNS, { keyPath: 'id' });
        }

        if (!db.objectStoreNames.contains(this.STORE_TURN_HISTORIES)) {
          db.createObjectStore(this.STORE_TURN_HISTORIES, { keyPath: 'id' });
        }

        if (!db.objectStoreNames.contains(this.STORE_METADATA)) {
          db.createObjectStore(this.STORE_METADATA, { keyPath: 'key' });
        }

        if (!db.objectStoreNames.contains(this.STORE_NARRATIVE_VECTORS)) {
          const vectorStore = db.createObjectStore(this.STORE_NARRATIVE_VECTORS, { keyPath: 'id' });
          vectorStore.createIndex('by_campaign', 'campaignId', { unique: false });
          vectorStore.createIndex('by_type', 'type', { unique: false });
          vectorStore.createIndex('by_event_seq', 'eventSeq', { unique: false });
          vectorStore.createIndex('by_campaign_and_seq', ['campaignId', 'eventSeq'], { unique: false });
          vectorStore.createIndex('by_updated_at', 'updatedAt', { unique: false });
        }
      };

      request.onsuccess = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        resolve(db);
      };

      request.onerror = (event) => {
        console.error('[IndexedDbStorageService] Failed to open IndexedDB:', (event.target as IDBOpenDBRequest).error);
        reject((event.target as IDBOpenDBRequest).error);
      };
    });

    return this.dbPromise;
  }

  async getAllCampaigns(): Promise<CampaignSnapshot[]> {
    try {
      const db = await this.init();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(this.STORE_CAMPAIGNS, 'readonly');
        const store = tx.objectStore(this.STORE_CAMPAIGNS);
        const req = store.getAll();

        req.onsuccess = () => {
          const list = (req.result || []) as CampaignSnapshot[];
          resolve(list);
        };
        req.onerror = () => reject(req.error);
      });
    } catch (err) {
      console.warn('[IndexedDbStorageService] Error reading all campaigns from IndexedDB:', err);
      return [];
    }
  }

  async getCampaign(id: string): Promise<CampaignSnapshot | null> {
    if (!id) return null;
    try {
      const db = await this.init();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(this.STORE_CAMPAIGNS, 'readonly');
        const store = tx.objectStore(this.STORE_CAMPAIGNS);
        const req = store.get(id);

        req.onsuccess = () => {
          resolve((req.result as CampaignSnapshot) || null);
        };
        req.onerror = () => reject(req.error);
      });
    } catch (err) {
      console.warn(`[IndexedDbStorageService] Error getting campaign ${id}:`, err);
      return null;
    }
  }

  async saveCampaign(campaign: CampaignSnapshot): Promise<void> {
    if (!campaign || !campaign.id) return;
    try {
      const db = await this.init();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(this.STORE_CAMPAIGNS, 'readwrite');
        const store = tx.objectStore(this.STORE_CAMPAIGNS);
        const req = store.put(campaign);

        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } catch (err) {
      console.error(`[IndexedDbStorageService] Error saving campaign ${campaign.id}:`, err);
    }
  }

  async deleteCampaign(id: string): Promise<void> {
    if (!id) return;
    try {
      const db = await this.init();
      const stores = [this.STORE_CAMPAIGNS, this.STORE_TURN_HISTORIES];
      if (db.objectStoreNames.contains(this.STORE_NARRATIVE_VECTORS)) {
        stores.push(this.STORE_NARRATIVE_VECTORS);
      }

      return new Promise((resolve, reject) => {
        const tx = db.transaction(stores, 'readwrite');
        tx.objectStore(this.STORE_CAMPAIGNS).delete(id);
        tx.objectStore(this.STORE_TURN_HISTORIES).delete(id);

        if (db.objectStoreNames.contains(this.STORE_NARRATIVE_VECTORS)) {
          const vectorStore = tx.objectStore(this.STORE_NARRATIVE_VECTORS);
          const index = vectorStore.index('by_campaign');
          const range = IDBKeyRange.only(id);
          const req = index.openCursor(range);
          req.onsuccess = (e) => {
            const cursor = (e.target as IDBRequest<IDBCursorWithValue>).result;
            if (cursor) {
              cursor.delete();
              cursor.continue();
            }
          };
        }

        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch (err) {
      console.error(`[IndexedDbStorageService] Error deleting campaign ${id}:`, err);
    }
  }

  async getTurnHistory(campaignId: string): Promise<CampaignSnapshot[]> {
    if (!campaignId) return [];
    try {
      const db = await this.init();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(this.STORE_TURN_HISTORIES, 'readonly');
        const store = tx.objectStore(this.STORE_TURN_HISTORIES);
        const req = store.get(campaignId);

        req.onsuccess = () => {
          const res = req.result;
          resolve(Array.isArray(res?.history) ? res.history : []);
        };
        req.onerror = () => reject(req.error);
      });
    } catch (err) {
      console.warn(`[IndexedDbStorageService] Error reading turn history for ${campaignId}:`, err);
      return [];
    }
  }

  async saveTurnHistory(campaignId: string, history: CampaignSnapshot[]): Promise<void> {
    if (!campaignId) return;
    try {
      const db = await this.init();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(this.STORE_TURN_HISTORIES, 'readwrite');
        const store = tx.objectStore(this.STORE_TURN_HISTORIES);
        const req = store.put({ id: campaignId, history, updatedAt: new Date().toISOString() });

        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } catch (err) {
      console.error(`[IndexedDbStorageService] Error saving turn history for ${campaignId}:`, err);
    }
  }

  // --- NARRATIVE VECTOR STORAGE METHODS ---

  async saveNarrativeVectorChunk(chunk: NarrativeVectorChunk): Promise<void> {
    if (!chunk || !chunk.id || !chunk.campaignId) return;
    try {
      const db = await this.init();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(this.STORE_NARRATIVE_VECTORS, 'readwrite');
        const store = tx.objectStore(this.STORE_NARRATIVE_VECTORS);
        const req = store.put(chunk);

        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } catch (err) {
      console.error(`[IndexedDbStorageService] Error saving narrative vector chunk ${chunk.id}:`, err);
    }
  }

  async saveNarrativeVectorChunksBatch(chunks: NarrativeVectorChunk[]): Promise<void> {
    if (!Array.isArray(chunks) || chunks.length === 0) return;
    try {
      const db = await this.init();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(this.STORE_NARRATIVE_VECTORS, 'readwrite');
        const store = tx.objectStore(this.STORE_NARRATIVE_VECTORS);

        for (const chunk of chunks) {
          if (chunk && chunk.id && chunk.campaignId) {
            store.put(chunk);
          }
        }

        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch (err) {
      console.error('[IndexedDbStorageService] Error saving vector batch:', err);
    }
  }

  async getNarrativeVectorChunks(campaignId: string): Promise<NarrativeVectorChunk[]> {
    if (!campaignId) return [];
    try {
      const db = await this.init();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(this.STORE_NARRATIVE_VECTORS, 'readonly');
        const store = tx.objectStore(this.STORE_NARRATIVE_VECTORS);
        const index = store.index('by_campaign');
        const req = index.getAll(IDBKeyRange.only(campaignId));

        req.onsuccess = () => {
          const list = (req.result || []) as NarrativeVectorChunk[];
          resolve(list);
        };
        req.onerror = () => reject(req.error);
      });
    } catch (err) {
      console.warn(`[IndexedDbStorageService] Error reading vector chunks for ${campaignId}:`, err);
      return [];
    }
  }

  async getAllNarrativeVectorChunks(): Promise<NarrativeVectorChunk[]> {
    try {
      const db = await this.init();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(this.STORE_NARRATIVE_VECTORS, 'readonly');
        const store = tx.objectStore(this.STORE_NARRATIVE_VECTORS);
        const req = store.getAll();

        req.onsuccess = () => {
          const list = (req.result || []) as NarrativeVectorChunk[];
          resolve(list);
        };
        req.onerror = () => reject(req.error);
      });
    } catch (err) {
      console.warn('[IndexedDbStorageService] Error reading all vector chunks:', err);
      return [];
    }
  }

  async deleteNarrativeVectorChunks(campaignId: string): Promise<void> {
    if (!campaignId) return;
    try {
      const db = await this.init();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(this.STORE_NARRATIVE_VECTORS, 'readwrite');
        const store = tx.objectStore(this.STORE_NARRATIVE_VECTORS);
        const index = store.index('by_campaign');
        const req = index.openCursor(IDBKeyRange.only(campaignId));

        req.onsuccess = (e) => {
          const cursor = (e.target as IDBRequest<IDBCursorWithValue>).result;
          if (cursor) {
            cursor.delete();
            cursor.continue();
          }
        };

        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch (err) {
      console.error(`[IndexedDbStorageService] Error deleting vector chunks for ${campaignId}:`, err);
    }
  }

  async deleteNarrativeVectorChunk(id: string): Promise<void> {
    if (!id) return;
    try {
      const db = await this.init();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(this.STORE_NARRATIVE_VECTORS, 'readwrite');
        const store = tx.objectStore(this.STORE_NARRATIVE_VECTORS);
        const req = store.delete(id);

        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } catch (err) {
      console.error(`[IndexedDbStorageService] Error deleting vector chunk ${id}:`, err);
    }
  }

  /**
   * Migrate existing campaign data from localStorage into IndexedDB on first load.
   */
  async migrateFromLocalStorage(): Promise<void> {
    if (typeof localStorage === 'undefined') return;

    const MIGRATION_KEY = 'it.idb_migration_completed.v2';
    if (localStorage.getItem(MIGRATION_KEY) === 'true') {
      return;
    }

    try {
      const STORAGE_PREFIX = 'it.story-rag.v1.campaign.';
      const TURN_HISTORY_PREFIX = 'it.turn-history.v1.campaign.';

      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key) continue;

        if (key.startsWith(STORAGE_PREFIX)) {
          const id = key.substring(STORAGE_PREFIX.length);
          const raw = localStorage.getItem(key);
          if (raw && id) {
            try {
              const parsed = JSON.parse(raw);
              if (parsed && typeof parsed === 'object') {
                parsed.id = parsed.id || id;
                await this.saveCampaign(parsed);
              }
            } catch {}
          }
        } else if (key.startsWith(TURN_HISTORY_PREFIX)) {
          const id = key.substring(TURN_HISTORY_PREFIX.length);
          const raw = localStorage.getItem(key);
          if (raw && id) {
            try {
              const parsed = JSON.parse(raw);
              if (Array.isArray(parsed)) {
                await this.saveTurnHistory(id, parsed);
              }
            } catch {}
          }
        }
      }

      // Clean up legacy bloated local vector storage key from localStorage to reclaim space
      try {
        localStorage.removeItem('infinite_terror_local_vectors');
      } catch {}

      localStorage.setItem(MIGRATION_KEY, 'true');
      console.log('[IndexedDbStorageService] Successfully migrated localStorage campaign data to IndexedDB.');
    } catch (err) {
      console.warn('[IndexedDbStorageService] Error during localStorage migration:', err);
    }
  }
}
