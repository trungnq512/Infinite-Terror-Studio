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

  private static getGeminiKeyForEmbedding(providedKey: string): string {
    const trimmed = (providedKey || '').trim();
    if (trimmed && (trimmed.startsWith('AIza') || trimmed.startsWith('AQ.') || trimmed.length > 20)) return trimmed;
    const fallback = (getFallbackKey('google') || '').trim();
    if (fallback && (fallback.startsWith('AIza') || fallback.startsWith('AQ.') || fallback.length > 20)) return fallback;
    return trimmed;
  }

  public static async initializeIndex(apiKey: string): Promise<void> {
    if (this.isInitialized) return;

    const indexPath = path.resolve(process.cwd(), 'docs', 'vector-index.json');
    const chunks = loadLegacyKnowledgeBase();

    if (fs.existsSync(indexPath)) {
      try {
        const cached = JSON.parse(fs.readFileSync(indexPath, 'utf-8'));
        if (cached.length === chunks.length) {
          this.vectorIndex = cached;
          this.isInitialized = true;
          console.log(`[VectorDbService] Loaded ${this.vectorIndex.length} vectors from cache.`);
          return;
        }
      } catch (e) {
        console.warn('[VectorDbService] Cache invalid, regenerating...', e);
      }
    }

    console.log(`[VectorDbService] Generating embeddings for ${chunks.length} chunks...`);
    const geminiKey = this.getGeminiKeyForEmbedding(apiKey);
    if (!geminiKey || (!geminiKey.startsWith('AIza') && !geminiKey.startsWith('AQ.') && geminiKey.length < 20)) {
      throw new Error('Vui lòng cung cấp Google Gemini API Key hợp lệ (bắt đầu bằng AIza hoặc AQ.) để sử dụng hệ thống Vector RAG.');
    }
    const ai = new GoogleGenAI({ apiKey: geminiKey });
    this.vectorIndex = [];

    // Process in batches of 10 to avoid rate limits
    for (let i = 0; i < chunks.length; i += 10) {
      const batch = chunks.slice(i, i + 10);
      try {
        const batchResults = await Promise.all(
          batch.map(async (chunk) => {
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
        this.vectorIndex.push(...batchResults);
      } catch (err: any) {
         console.error(`[VectorDbService] Embedding batch failed: ${err.message}.`);
         if (isQuotaExceededError(err)) {
           throw new QuotaExceededError(`Gemini embedding quota exceeded or rate limited: ${err.message}`);
         }
         throw new Error(`Lỗi tạo vector embedding: ${err.message}`);
      }
    }

    try {
      fs.writeFileSync(indexPath, JSON.stringify(this.vectorIndex), 'utf-8');
      console.log(`[VectorDbService] Saved vector index to ${indexPath}`);
    } catch (e) {
      console.error('[VectorDbService] Failed to save vector index:', e);
    }
    
    this.isInitialized = true;
  }

  public static async search(query: string, apiKey: string, topK: number = 5): Promise<(VectorChunk & { score: number })[]> {
    await this.initializeIndex(apiKey);

    let queryEmbedding: number[] = [];
    try {
      const geminiKey = this.getGeminiKeyForEmbedding(apiKey);
      if (!geminiKey || (!geminiKey.startsWith('AIza') && !geminiKey.startsWith('AQ.') && geminiKey.length < 20)) {
        throw new Error('Vui lòng cung cấp Google Gemini API Key hợp lệ (bắt đầu bằng AIza hoặc AQ.) để sử dụng hệ thống Vector RAG.');
      }
      const ai = new GoogleGenAI({ apiKey: geminiKey });
      const response = await ai.models.embedContent({
        model: 'gemini-embedding-2',
        contents: query,
      });
      queryEmbedding = response.embeddings?.[0]?.values || [];
    } catch (err: any) {
      console.error(`[VectorDbService] Failed to embed query: ${err.message}`);
      if (isQuotaExceededError(err)) {
        throw new QuotaExceededError(`Gemini embedding quota exceeded or rate limited for query search: ${err.message}`);
      }
      throw new Error(`Lỗi tạo vector embedding cho query: ${err.message}`);
    }

    if (!queryEmbedding.length) return [];

    const scored = this.vectorIndex.map(chunk => ({
      ...chunk,
      score: this.cosineSimilarity(queryEmbedding, chunk.embedding)
    }));

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, topK);
  }
}
