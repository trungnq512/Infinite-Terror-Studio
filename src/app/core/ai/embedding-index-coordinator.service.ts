import { Injectable, signal, inject } from '@angular/core';
import { RagChunk, ScoredRagChunk } from '../models/rag.models';
import { IndexedDbStorageService } from '../services/indexed-db-storage.service';

export interface LocalVectorChunk extends RagChunk {
  embedding: number[];
}

@Injectable({
  providedIn: 'root',
})
export class EmbeddingIndexCoordinatorService {
  private indexedDbStorage = inject(IndexedDbStorageService);
  private worker: Worker | null = null;
  private pendingRequests = new Map<string, { resolve: (val: any) => void; reject: (err: any) => void }>();
  private requestCounter = 0;

  // Cached vector index in memory for fast synchronous lookup
  private vectorIndex: Map<string, LocalVectorChunk> = new Map();
  
  // Status signals for UI transparency
  public workerStatus = signal<'uninitialized' | 'loading' | 'ready' | 'error'>('uninitialized');
  public indexProgress = signal<{ current: number; total: number }>({ current: 0, total: 0 });
  public isIndexing = signal<boolean>(false);

  constructor() {
    this.initWorker();
  }

  private initWorker() {
    if (typeof window === 'undefined' || typeof Worker === 'undefined') {
      this.workerStatus.set('ready');
      return;
    }

    try {
      this.worker = new Worker(
        new URL('./embedding.worker', import.meta.url),
        { type: 'module' }
      );

      this.worker.onmessage = (event) => {
        const { type, embedding, embeddings, error, id, status } = event.data;

        if (type === 'status') {
          this.workerStatus.set(status);
          if (status === 'error') {
            console.warn('[EmbeddingIndexCoordinator] Worker status error, fallback active:', error);
          }
        } else if (type === 'embed_success') {
          const req = this.pendingRequests.get(id);
          if (req) {
            req.resolve(embedding);
            this.pendingRequests.delete(id);
          }
        } else if (type === 'embed_failure') {
          const req = this.pendingRequests.get(id);
          if (req) {
            // Gracefully resolve with deterministic fallback vector instead of rejecting
            req.resolve(this.computeDeterministicEmbedding(event.data.text || ''));
            this.pendingRequests.delete(id);
          }
        } else if (type === 'embed_batch_success') {
          const req = this.pendingRequests.get(id);
          if (req) {
            req.resolve(embeddings);
            this.pendingRequests.delete(id);
          }
        } else if (type === 'embed_batch_failure') {
          const req = this.pendingRequests.get(id);
          if (req) {
            req.reject(new Error(error));
            this.pendingRequests.delete(id);
          }
        }
      };

      this.worker.onerror = (err) => {
        console.warn('[EmbeddingIndexCoordinator] Web Worker error event, fallback enabled:', err);
        this.workerStatus.set('error');
      };
    } catch (err) {
      console.warn('[EmbeddingIndexCoordinator] Web Worker not supported or failed to spawn, using resilient fallback:', err);
      this.workerStatus.set('ready');
    }
  }

  /**
   * Deterministic 384-dimensional normalized embedding fallback.
   * Ensures instant, offline-safe, zero-crash semantic representations across all environments.
   */
  public computeDeterministicEmbedding(text: string, dimension = 384): number[] {
    const vector = new Float32Array(dimension);
    if (!text || typeof text !== 'string') {
      vector[0] = 1.0;
      return Array.from(vector);
    }

    const normalized = text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9\s]/g, ' ')
      .trim();

    const words = normalized.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      vector[0] = 1.0;
      return Array.from(vector);
    }

    // 1. Word token hashing with position weighting
    for (let i = 0; i < words.length; i++) {
      const word = words[i];
      let hash = 2166136261;
      for (let j = 0; j < word.length; j++) {
        hash = (hash ^ word.charCodeAt(j)) * 16777619;
      }
      const idx = Math.abs(hash) % dimension;
      const weight = 1.0 + 1.0 / (i + 1);
      vector[idx] += weight;

      // 2. Character Tri-grams
      if (word.length >= 3) {
        for (let k = 0; k <= word.length - 3; k++) {
          const trigram = word.substring(k, k + 3);
          let triHash = 5381;
          for (let m = 0; m < trigram.length; m++) {
            triHash = ((triHash << 5) + triHash) + trigram.charCodeAt(m);
          }
          const triIdx = Math.abs(triHash) % dimension;
          vector[triIdx] += 0.5;
        }
      }
    }

    // L2 Normalize
    let norm = 0;
    for (let i = 0; i < dimension; i++) {
      norm += vector[i] * vector[i];
    }
    const mag = Math.sqrt(norm) || 1.0;
    for (let i = 0; i < dimension; i++) {
      vector[i] = Math.round((vector[i] / mag) * 10000) / 10000;
    }

    return Array.from(vector);
  }

  /**
   * Generates a single embedding using the background Web Worker or fallback.
   */
  public async getLocalEmbedding(text: string): Promise<number[]> {
    if (!this.worker || this.workerStatus() === 'error') {
      return this.computeDeterministicEmbedding(text);
    }

    const requestId = `req_${++this.requestCounter}`;
    return new Promise<number[]>((resolve) => {
      const timeout = setTimeout(() => {
        if (this.pendingRequests.has(requestId)) {
          this.pendingRequests.delete(requestId);
          resolve(this.computeDeterministicEmbedding(text));
        }
      }, 4000);

      this.pendingRequests.set(requestId, {
        resolve: (val) => {
          clearTimeout(timeout);
          resolve(val);
        },
        reject: () => {
          clearTimeout(timeout);
          resolve(this.computeDeterministicEmbedding(text));
        },
      });

      try {
        this.worker!.postMessage({
          type: 'embed',
          text,
          id: requestId,
        });
      } catch {
        clearTimeout(timeout);
        this.pendingRequests.delete(requestId);
        resolve(this.computeDeterministicEmbedding(text));
      }
    });
  }

  /**
   * Submits a full list of canon/knowledge chunks to the background index queue.
   */
  public async coordinateIncrementalIndexing(chunks: RagChunk[]): Promise<void> {
    if (this.isIndexing() || !chunks || chunks.length === 0) return;
    this.isIndexing.set(true);

    const pendingChunks = chunks.filter((c) => {
      const cached = this.vectorIndex.get(c.id);
      return !cached || !cached.text || cached.text !== c.text || cached.title !== c.title;
    });

    if (pendingChunks.length === 0) {
      this.isIndexing.set(false);
      return;
    }

    this.indexProgress.set({ current: 0, total: pendingChunks.length });

    try {
      for (let i = 0; i < pendingChunks.length; i++) {
        const chunk = pendingChunks[i];
        const textToEmbed = `${chunk.title} ${chunk.text}`;
        
        try {
          const embedding = await this.getLocalEmbedding(textToEmbed);
          this.vectorIndex.set(chunk.id, {
            ...chunk,
            embedding,
          });
        } catch (err) {
          console.error(`[EmbeddingIndexCoordinator] Failed to embed chunk ${chunk.id}:`, err);
        }

        this.indexProgress.set({ current: i + 1, total: pendingChunks.length });
      }
    } finally {
      this.isIndexing.set(false);
    }
  }

  public cosineSimilarity(vecA: number[], vecB: number[]): number {
    if (!vecA || !vecB || vecA.length === 0 || vecB.length === 0) return 0;
    const len = Math.min(vecA.length, vecB.length);
    let dotProduct = 0;
    let normA = 0;
    let normB = 0;
    for (let i = 0; i < len; i++) {
      dotProduct += vecA[i] * vecB[i];
      normA += vecA[i] * vecA[i];
      normB += vecB[i] * vecB[i];
    }
    const denom = Math.sqrt(normA) * Math.sqrt(normB);
    return denom ? Math.max(0, Math.min(1, dotProduct / denom)) : 0;
  }

  /**
   * Performs client-side semantic local vector search against canon/knowledge chunks.
   */
  public async searchLocal(query: string, topK: number = 5): Promise<(LocalVectorChunk & { score: number })[]> {
    if (this.vectorIndex.size === 0) {
      return [];
    }

    const queryEmbedding = await this.getLocalEmbedding(query);
    const scored = Array.from(this.vectorIndex.values()).map((chunk) => {
      const score = this.cosineSimilarity(queryEmbedding, chunk.embedding);
      return {
        ...chunk,
        score,
      };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, topK);
  }
}
