import { Injectable, signal } from '@angular/core';
import { RagChunk, ScoredRagChunk } from '../models/rag.models';

export interface LocalVectorChunk extends RagChunk {
  embedding: number[];
}

@Injectable({
  providedIn: 'root',
})
export class EmbeddingIndexCoordinatorService {
  private worker: Worker | null = null;
  private pendingRequests = new Map<string, { resolve: (val: any) => void; reject: (err: any) => void }>();
  private requestCounter = 0;

  // Cached vector index
  private vectorIndex: Map<string, LocalVectorChunk> = new Map();
  
  // Status signals for UI transparency
  public workerStatus = signal<'uninitialized' | 'loading' | 'ready' | 'error'>('uninitialized');
  public indexProgress = signal<{ current: number; total: number }>({ current: 0, total: 0 });
  public isIndexing = signal<boolean>(false);

  constructor() {
    this.loadCache();
    this.initWorker();
  }

  private initWorker() {
    if (typeof window === 'undefined') return;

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
            console.error('[EmbeddingIndexCoordinator] Worker initialization error:', error);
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
            req.reject(new Error(error));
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
    } catch (err) {
      console.error('[EmbeddingIndexCoordinator] Failed to spawn Web Worker:', err);
      this.workerStatus.set('error');
    }
  }

  private loadCache() {
    if (typeof window === 'undefined') return;
    try {
      const cached = localStorage.getItem('infinite_terror_local_vectors');
      if (cached) {
        const list: LocalVectorChunk[] = JSON.parse(cached);
        for (const item of list) {
          this.vectorIndex.set(item.id, item);
        }
        console.log(`[EmbeddingIndexCoordinator] Loaded ${this.vectorIndex.size} local vector embeddings from cache.`);
      }
    } catch (err) {
      console.warn('[EmbeddingIndexCoordinator] Error loading local vector cache:', err);
    }
  }

  private saveCache() {
    if (typeof window === 'undefined') return;
    try {
      const list = Array.from(this.vectorIndex.values());
      localStorage.setItem('infinite_terror_local_vectors', JSON.stringify(list));
    } catch (err) {
      console.error('[EmbeddingIndexCoordinator] Error writing local vector cache:', err);
    }
  }

  /**
   * Generates a single embedding using the background Web Worker.
   */
  public async getLocalEmbedding(text: string): Promise<number[]> {
    if (!this.worker) {
      throw new Error('Embedding Web Worker is not available in this environment.');
    }

    const requestId = `req_${++this.requestCounter}`;
    return new Promise<number[]>((resolve, reject) => {
      this.pendingRequests.set(requestId, { resolve, reject });
      this.worker!.postMessage({
        type: 'embed',
        text,
        id: requestId,
      });
    });
  }

  /**
   * Submits a full list of chunks to the background index queue.
   * Compares with cache to only embed new, modified, or missing items (resumable, deduplicated, incremental).
   */
  public async coordinateIncrementalIndexing(chunks: RagChunk[]): Promise<void> {
    if (this.isIndexing()) return;
    this.isIndexing.set(true);

    const pendingChunks = chunks.filter((c) => {
      const cached = this.vectorIndex.get(c.id);
      // Re-embed if missing or text changed
      return !cached || cached.text !== c.text || cached.title !== c.title;
    });

    if (pendingChunks.length === 0) {
      this.isIndexing.set(false);
      return;
    }

    console.log(`[EmbeddingIndexCoordinator] Starting incremental indexing for ${pendingChunks.length} chunks.`);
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
          // Save incrementally after each successful embedding
          this.saveCache();
        } catch (err) {
          console.error(`[EmbeddingIndexCoordinator] Failed to embed chunk ${chunk.id}:`, err);
        }

        this.indexProgress.set({ current: i + 1, total: pendingChunks.length });
      }
    } finally {
      this.isIndexing.set(false);
    }
  }

  private cosineSimilarity(vecA: number[], vecB: number[]): number {
    let dotProduct = 0;
    let normA = 0;
    let normB = 0;
    for (let i = 0; i < vecA.length; i++) {
      dotProduct += vecA[i] * vecB[i];
      normA += vecA[i] * vecA[i];
      normB += vecB[i] * vecB[i];
    }
    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB) || 1);
  }

  /**
   * Performs client-side semantic local vector search.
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
