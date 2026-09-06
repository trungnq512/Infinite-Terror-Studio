import fs from 'fs';
import path from 'path';
import { GoogleGenAI } from '@google/genai';
import { loadLegacyKnowledgeBase } from './legacy-rag-knowledge.service.js';
import { getFallbackKey } from './ai-provider-runner.service.js';
import { RagChunk } from '../../app/core/models/rag.models.js';

export class QuotaExceededError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'QuotaExceededError';
  }
}

function isQuotaExceededError(err: any): boolean {
  const errMsg = String(err?.message || '').toLowerCase();
  const errCode = String(err?.status || err?.code || '');
  return (
    errMsg.includes('429') ||
    errMsg.includes('resource_exhausted') ||
    errMsg.includes('quota') ||
    errMsg.includes('rate limit') ||
    errMsg.includes('too many requests') ||
    errCode.includes('429') ||
    errCode.toLowerCase().includes('resource_exhausted')
  );
}

export interface VectorChunk extends RagChunk {
  embedding: number[];
}

export class VectorDbService {
  private static vectorIndex: VectorChunk[] = [];
  private static isInitialized = false;

  private static cosineSimilarity(vecA: number[], vecB: number[]): number {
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

  public static extractGeminiKeys(providedKey: string): string[] {
    const raw = (providedKey || '').trim();
    const splitKeys = raw
      .split(/[,\;\n\r]+/)
      .map((k) => k.replace(/[\r\n\t]/g, '').trim())
      .filter((k) => k.length > 0);

    const fallbackRaw = (getFallbackKey('google') || '').trim();
    const fallbackKeys = fallbackRaw
      .split(/[,\;\n\r]+/)
      .map((k) => k.replace(/[\r\n\t]/g, '').trim())
      .filter((k) => k.length > 0);

    const allKeys = [...splitKeys, ...fallbackKeys];
    const validKeys = allKeys.filter(
      (k) => k.startsWith('AIza') || k.startsWith('AQ.') || k.length >= 20
    );

    return Array.from(new Set(validKeys));
  }

  public static async initializeIndex(apiKey: string): Promise<void> {
    if (this.isInitialized && this.vectorIndex.length > 0) return;

    const indexPath = path.resolve(process.cwd(), 'docs', 'vector-index.json');
    const chunks = loadLegacyKnowledgeBase();

    if (fs.existsSync(indexPath)) {
      try {
        const cached = JSON.parse(fs.readFileSync(indexPath, 'utf-8'));
        if (Array.isArray(cached) && cached.length > 0) {
          this.vectorIndex = cached;
          this.isInitialized = true;
          console.log(`[VectorDbService] Loaded ${this.vectorIndex.length} vectors from cache.`);
          return;
        }
      } catch (e) {
        console.warn('[VectorDbService] Cache invalid, regenerating...', e);
      }
    }

    const geminiKeys = this.extractGeminiKeys(apiKey);
    if (geminiKeys.length === 0) {
      console.warn('[VectorDbService] Không tìm thấy API key Google Gemini hợp lệ. Bỏ qua khởi tạo vector embeddings.');
      this.isInitialized = true;
      return;
    }

    console.log(`[VectorDbService] Generating embeddings for ${chunks.length} chunks using ${geminiKeys.length} keys...`);
    this.vectorIndex = [];

    // Process in batches of 8 with rotating keys to distribute quota
    let keyIndex = 0;
    for (let i = 0; i < chunks.length; i += 8) {
      const batch = chunks.slice(i, i + 8);
      try {
        const batchResults = await Promise.all(
          batch.map(async (chunk, batchItemIdx) => {
            const currentKey = geminiKeys[(keyIndex + batchItemIdx) % geminiKeys.length];
            const ai = new GoogleGenAI({ apiKey: currentKey });
            const response = await ai.models.embedContent({
              model: 'gemini-embedding-2',
              contents: chunk.title + ' ' + chunk.text,
            });
            return {
              ...chunk,
              embedding: response.embeddings?.[0]?.values || [],
            } as VectorChunk;
          })
        );
        keyIndex = (keyIndex + batch.length) % geminiKeys.length;
        this.vectorIndex.push(...batchResults);
      } catch (err: any) {
        console.warn(`[VectorDbService] Embedding batch at offset ${i} failed: ${err.message}. Saving partial index and continuing.`);
        break;
      }
    }

    if (this.vectorIndex.length > 0) {
      try {
        fs.writeFileSync(indexPath, JSON.stringify(this.vectorIndex), 'utf-8');
        console.log(`[VectorDbService] Saved ${this.vectorIndex.length} vectors to ${indexPath}`);
      } catch (e) {
        console.error('[VectorDbService] Failed to save vector index:', e);
      }
    }

    this.isInitialized = true;
  }

  public static async search(query: string, apiKey: string, topK: number = 5): Promise<(VectorChunk & { score: number })[]> {
    try {
      await this.initializeIndex(apiKey);
    } catch (initErr: any) {
      console.warn(`[VectorDbService] initializeIndex error: ${initErr?.message}`);
    }

    if (!this.vectorIndex.length) {
      return [];
    }

    const geminiKeys = this.extractGeminiKeys(apiKey);
    if (!geminiKeys.length) {
      return [];
    }

    let queryEmbedding: number[] = [];
    for (let kIdx = 0; kIdx < geminiKeys.length; kIdx++) {
      const currentKey = geminiKeys[kIdx];
      try {
        const ai = new GoogleGenAI({ apiKey: currentKey });
        const response = await ai.models.embedContent({
          model: 'gemini-embedding-2',
          contents: query,
        });
        queryEmbedding = response.embeddings?.[0]?.values || [];
        if (queryEmbedding.length > 0) {
          break;
        }
      } catch (err: any) {
        console.warn(`[VectorDbService] Query embedding attempt with key ${kIdx + 1}/${geminiKeys.length} failed: ${err?.message}`);
      }
    }

    if (!queryEmbedding.length) return [];

    const scored = this.vectorIndex.map((chunk) => ({
      ...chunk,
      score: this.cosineSimilarity(queryEmbedding, chunk.embedding),
    }));

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, topK);
  }
}
