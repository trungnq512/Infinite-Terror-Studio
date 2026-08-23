import { Injectable } from '@angular/core';

export interface CacheEligibilityReport {
  isEligible: boolean;
  prefixHash: string;
  prefixLengthBytes: number;
  mode: 'implicit_standard' | 'explicit_paid_supported';
  notice: string;
}

export interface ExplicitCacheDescriptor {
  model: string;
  name?: string;
  contents: Array<{ role: string; parts: Array<{ text: string }> }>;
  ttl: string; // e.g. "300s"
}

@Injectable({
  providedIn: 'root',
})
export class GeminiContextCacheAdapter {
  private lastPrefixHash: string | null = null;

  /**
   * Fast, deterministic 32-bit FNV-1a hash for string comparison and cache key identification.
   */
  hashString(str: string): string {
    let hash = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      hash ^= str.charCodeAt(i);
      hash = (hash * 0x01000193) >>> 0;
    }
    return hash.toString(16).padStart(8, '0');
  }

  /**
   * Checks cache stability and eligibility.
   * Free-tier: Gemini automatically leverages implicit prefix caching when the system prompt and
   * prefix remain byte-for-byte identical between requests.
   */
  evaluateCacheEligibility(stablePrefix: string): CacheEligibilityReport {
    const cleanPrefix = stablePrefix || '';
    const hash = this.hashString(cleanPrefix);
    const bytes = new TextEncoder().encode(cleanPrefix).length;

    const isIdenticalToPrevious = this.lastPrefixHash === hash;
    this.lastPrefixHash = hash;

    return {
      isEligible: bytes >= 300,
      prefixHash: hash,
      prefixLengthBytes: bytes,
      mode: 'implicit_standard',
      notice: isIdenticalToPrevious
        ? 'Tiền tố hệ thống ổn định (100% byte-for-byte khớp lượt trước -> Tối ưu hóa Implicit Cache).'
        : 'Tiền tố hệ thống đã được khởi tạo/cập nhật phiên bản mới.',
    };
  }

  /**
   * Generates payload for explicit context caching (for future paid-tier / Gemini cachedContents API).
   */
  createExplicitCachePayload(modelId: string, stablePrefix: string, ttlSeconds = 600): ExplicitCacheDescriptor {
    return {
      model: modelId.startsWith('models/') ? modelId : `models/${modelId}`,
      contents: [
        {
          role: 'user',
          parts: [{ text: stablePrefix }],
        },
      ],
      ttl: `${ttlSeconds}s`,
    };
  }
}
