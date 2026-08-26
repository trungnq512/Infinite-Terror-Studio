/**
 * Server-Side Fuzzy Matcher & Canonical Deduplication Utility
 * Computes Levenshtein distance, Token Jaccard similarity, and alias matching.
 */

export interface CanonicalEntity {
  id: string;
  name: string;
  aliases: string[];
  kind: string;
  description: string;
  status?: string;
  significance?: string;
  isQuestItem?: boolean;
  confidence: number;
  tags: string[];
  weight: number;
  metadata?: Record<string, any>;
  sourceEventSeq?: number;
}

export interface ExtractedEntityRaw {
  name: string;
  aliases?: string[];
  type?: string;
  kind?: string;
  description?: string;
  status?: string;
  significance?: string;
  isQuestItem?: boolean;
  confidence_score?: number;
  confidence?: number;
  tags?: string[];
}

export interface EntityExtractionAuditItem {
  id?: string;
  name: string;
  aliases: string[];
  kind: string;
  description: string;
  status?: string;
  significance?: string;
  isQuestItem?: boolean;
  confidence: number;
  tags: string[];
  decision: 'accepted_new' | 'merged' | 'ignored_low_confidence' | 'ignored_invalid';
  rejectionReason?: string;
  matchReason?: string;
  matchedEntityId?: string;
  matchedEntityName?: string;
  similarityScore?: number;
  thresholdUsed: number;
  sourceEventSeq?: number;
  extractedAt?: string;
}

export interface EntityExtractionReport {
  extractionId: string;
  eventSeq: number;
  timestamp: string;
  narrativeSnippet?: string;
  minConfidenceThreshold: number;
  rawCount: number;
  acceptedCount: number;
  mergedCount: number;
  ignoredCount: number;
  averageConfidence: number;
  items: EntityExtractionAuditItem[];
  rawRelationships?: Array<{
    sourceName: string;
    targetName: string;
    relationship: string;
    strength: number;
    confidence_score?: number;
  }>;
}

export class FuzzyMatcherUtil {
  public static normalize(str: string): string {
    if (!str) return '';
    return str
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^\w\s-]/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  public static levenshteinDistance(a: string, b: string): number {
    const normA = this.normalize(a);
    const normB = this.normalize(b);

    if (normA === normB) return 0;
    if (normA.length === 0) return normB.length;
    if (normB.length === 0) return normA.length;

    const matrix: number[][] = [];
    for (let i = 0; i <= normB.length; i++) matrix[i] = [i];
    for (let j = 0; j <= normA.length; j++) matrix[0][j] = j;

    for (let i = 1; i <= normB.length; i++) {
      for (let j = 1; j <= normA.length; j++) {
        if (normB.charAt(i - 1) === normA.charAt(j - 1)) {
          matrix[i][j] = matrix[i - 1][j - 1];
        } else {
          matrix[i][j] = Math.min(
            matrix[i - 1][j - 1] + 1,
            matrix[i][j - 1] + 1,
            matrix[i - 1][j] + 1
          );
        }
      }
    }

    return matrix[normB.length][normA.length];
  }

  public static stringSimilarity(a: string, b: string): number {
    const normA = this.normalize(a);
    const normB = this.normalize(b);
    if (!normA && !normB) return 1.0;
    if (!normA || !normB) return 0.0;
    if (normA === normB) return 1.0;

    const distance = this.levenshteinDistance(normA, normB);
    const maxLen = Math.max(normA.length, normB.length);
    if (maxLen === 0) return 1.0;

    return 1 - distance / maxLen;
  }

  public static calculateSimilarity(a: string, b: string): number {
    return this.stringSimilarity(a, b);
  }

  public static tokenJaccardSimilarity(a: string, b: string): number {
    const tokensA = new Set(this.normalize(a).split(' ').filter(t => t.length > 1));
    const tokensB = new Set(this.normalize(b).split(' ').filter(t => t.length > 1));

    if (tokensA.size === 0 && tokensB.size === 0) return 1.0;
    if (tokensA.size === 0 || tokensB.size === 0) return 0.0;

    let intersectionCount = 0;
    for (const token of tokensA) {
      if (tokensB.has(token)) intersectionCount++;
    }

    const unionCount = new Set([...tokensA, ...tokensB]).size;
    return unionCount === 0 ? 0 : intersectionCount / unionCount;
  }

  public static matchEntities(
    candidateName: string,
    candidateAliases: string[],
    existing: CanonicalEntity
  ): { matched: boolean; score: number; matchReason: string } {
    const normCandidate = this.normalize(candidateName);
    const normExistingName = this.normalize(existing.name);

    if (normCandidate === normExistingName) {
      return { matched: true, score: 1.0, matchReason: 'exact_name' };
    }

    for (const alias of existing.aliases || []) {
      const normAlias = this.normalize(alias);
      if (normCandidate === normAlias) {
        return { matched: true, score: 1.0, matchReason: `alias_exact: ${alias}` };
      }
      if (this.stringSimilarity(normCandidate, normAlias) >= 0.85) {
        return { matched: true, score: 0.9, matchReason: `alias_fuzzy: ${alias}` };
      }
    }

    for (const candAlias of candidateAliases || []) {
      const normCandAlias = this.normalize(candAlias);
      if (normCandAlias === normExistingName) {
        return { matched: true, score: 1.0, matchReason: `cand_alias_exact: ${candAlias}` };
      }
      if (this.stringSimilarity(normCandAlias, normExistingName) >= 0.85) {
        return { matched: true, score: 0.88, matchReason: `cand_alias_fuzzy: ${candAlias}` };
      }
    }

    if (
      (normCandidate.length > 5 && normExistingName.includes(normCandidate)) ||
      (normExistingName.length > 5 && normCandidate.includes(normExistingName))
    ) {
      return { matched: true, score: 0.86, matchReason: 'substring_containment' };
    }

    const jaccard = this.tokenJaccardSimilarity(candidateName, existing.name);
    if (jaccard >= 0.6) {
      return { matched: true, score: jaccard, matchReason: `token_jaccard: ${jaccard.toFixed(2)}` };
    }

    const levSim = this.stringSimilarity(candidateName, existing.name);
    if (levSim >= 0.78) {
      return { matched: true, score: levSim, matchReason: `levenshtein_similarity: ${levSim.toFixed(2)}` };
    }

    return { matched: false, score: Math.max(jaccard, levSim), matchReason: 'no_match' };
  }

  public static findBestMatch(
    candidateName: string,
    ledger: CanonicalEntity[],
    minThreshold: number = 0.7
  ): { entity: CanonicalEntity; score: number } | null {
    let bestEntity: CanonicalEntity | null = null;
    let highestScore = 0;

    for (const entity of ledger) {
      const match = this.matchEntities(candidateName, [], entity);
      if (match.matched && match.score > highestScore && match.score >= minThreshold) {
        highestScore = match.score;
        bestEntity = entity;
      }
    }

    return bestEntity ? { entity: bestEntity, score: highestScore } : null;
  }

  public static mergeIntoLedger(
    existingLedger: CanonicalEntity[],
    newExtractions: ExtractedEntityRaw[],
    minConfidence: number = 0.85,
    currentEventSeq?: number
  ): {
    updatedLedger: CanonicalEntity[];
    mergedCount: number;
    newlyAddedCount: number;
    filteredOutCount: number;
    newCount: number;
    filteredCount: number;
    auditItems: EntityExtractionAuditItem[];
  } {
    const ledger = [...existingLedger];
    let mergedCount = 0;
    let newlyAddedCount = 0;
    let filteredOutCount = 0;
    const auditItems: EntityExtractionAuditItem[] = [];
    const timestamp = new Date().toISOString();

    for (const raw of newExtractions) {
      if (!raw || !raw.name || typeof raw.name !== 'string') {
        auditItems.push({
          name: raw?.name || 'Không xác định',
          aliases: [],
          kind: raw?.type || raw?.kind || 'lore',
          description: raw?.description || '',
          confidence: 0,
          tags: [],
          decision: 'ignored_invalid',
          rejectionReason: 'Tên thực thể không hợp lệ hoặc bị thiếu kiểu dữ liệu chuỗi.',
          thresholdUsed: minConfidence,
          sourceEventSeq: currentEventSeq,
          extractedAt: timestamp,
        });
        filteredOutCount++;
        continue;
      }

      const cleanName = raw.name.trim();
      if (!cleanName || cleanName.length < 2) {
        auditItems.push({
          name: cleanName || 'Tên rỗng',
          aliases: [],
          kind: raw.type || raw.kind || 'lore',
          description: raw.description || '',
          confidence: 0,
          tags: [],
          decision: 'ignored_invalid',
          rejectionReason: 'Tên thực thể quá ngắn (< 2 ký tự), bị loại bỏ để tránh tạo mục rác.',
          thresholdUsed: minConfidence,
          sourceEventSeq: currentEventSeq,
          extractedAt: timestamp,
        });
        filteredOutCount++;
        continue;
      }

      const confidence = raw.confidence_score ?? raw.confidence ?? 0.9;
      const aliases = Array.isArray(raw.aliases)
        ? raw.aliases.map(a => String(a).trim()).filter(a => a && a !== cleanName)
        : [];
      const kind = raw.type || raw.kind || 'lore';
      const description = (raw.description || '').trim();
      const significance = (raw.significance || '').trim();
      const isQuestItem = Boolean(raw.isQuestItem || (raw.tags && raw.tags.includes('quest-item')));
      const tags = Array.isArray(raw.tags) ? raw.tags.map(t => String(t).trim()) : [];
      if (isQuestItem && !tags.includes('quest-item')) {
        tags.push('quest-item');
      }

      if (confidence < minConfidence) {
        filteredOutCount++;
        auditItems.push({
          name: cleanName,
          aliases,
          kind,
          description,
          status: raw.status || 'filtered_low_confidence',
          significance,
          isQuestItem,
          confidence,
          tags: tags.length > 0 ? tags : [kind],
          decision: 'ignored_low_confidence',
          rejectionReason: `Điểm tin cậy (${(confidence * 100).toFixed(0)}% / ${confidence.toFixed(2)}) dưới ngưỡng tối thiểu (${(minConfidence * 100).toFixed(0)}% / ${minConfidence.toFixed(2)}). Engine coi đây là danh từ chung chung hoặc yếu tố mơ hồ không tạo nhánh tri thức.`,
          thresholdUsed: minConfidence,
          sourceEventSeq: currentEventSeq,
          extractedAt: timestamp,
        });
        continue;
      }

      let bestMatchIdx = -1;
      let highestScore = 0;
      let bestMatchReason = '';

      for (let i = 0; i < ledger.length; i++) {
        const result = this.matchEntities(cleanName, aliases, ledger[i]);
        if (result.matched && result.score > highestScore) {
          highestScore = result.score;
          bestMatchIdx = i;
          bestMatchReason = result.matchReason;
        }
      }

      if (bestMatchIdx >= 0) {
        const existing = ledger[bestMatchIdx];
        const mergedAliases = Array.from(
          new Set([...(existing.aliases || []), cleanName, ...aliases])
        ).filter(a => {
          if (!a || typeof a !== 'string') return false;
          if (!existing.name || typeof existing.name !== 'string') return true;
          return a.toLowerCase() !== existing.name.toLowerCase();
        });

        const mergedTags = Array.from(new Set([...(existing.tags || []), ...tags]));

        let mergedDesc = existing.description;
        if (description && (!existing.description || description.length > existing.description.length)) {
          mergedDesc = description;
        }

        ledger[bestMatchIdx] = {
          ...existing,
          aliases: mergedAliases,
          tags: mergedTags,
          description: mergedDesc,
          significance: significance || existing.significance,
          status: raw.status || existing.status,
          isQuestItem: existing.isQuestItem || isQuestItem,
          weight: (existing.weight || 1) + 1,
          confidence: Math.max(existing.confidence, confidence),
        };
        mergedCount++;

        auditItems.push({
          id: existing.id,
          name: cleanName,
          aliases: mergedAliases,
          kind: existing.kind,
          description: mergedDesc,
          status: raw.status || existing.status,
          significance: significance || existing.significance,
          isQuestItem: existing.isQuestItem || isQuestItem,
          confidence,
          tags: mergedTags,
          decision: 'merged',
          matchReason: `Trùng khớp với '${existing.name}' (${bestMatchReason}, độ tương đồng: ${(highestScore * 100).toFixed(0)}%). Đã cập nhật bí danh & mô tả.`,
          matchedEntityId: existing.id,
          matchedEntityName: existing.name,
          similarityScore: highestScore,
          thresholdUsed: minConfidence,
          sourceEventSeq: currentEventSeq,
          extractedAt: timestamp,
        });
      } else {
        const newId = `entity-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
        const newCanonical: CanonicalEntity = {
          id: newId,
          name: cleanName,
          aliases,
          kind,
          description,
          status: raw.status || 'discovered',
          significance,
          isQuestItem,
          confidence,
          tags: tags.length > 0 ? tags : [kind],
          weight: isQuestItem || kind === 'npc' || kind === 'item' ? 4 : 2,
          sourceEventSeq: currentEventSeq,
        };
        ledger.push(newCanonical);
        newlyAddedCount++;

        auditItems.push({
          id: newId,
          name: cleanName,
          aliases,
          kind,
          description,
          status: raw.status || 'discovered',
          significance,
          isQuestItem,
          confidence,
          tags: tags.length > 0 ? tags : [kind],
          decision: 'accepted_new',
          matchReason: 'Thực thể mới hoàn toàn (Vượt qua ngưỡng độ tin cậy và không trùng lặp trong kho lưu trữ).',
          thresholdUsed: minConfidence,
          sourceEventSeq: currentEventSeq,
          extractedAt: timestamp,
        });
      }
    }

    return {
      updatedLedger: ledger,
      mergedCount,
      newlyAddedCount,
      filteredOutCount,
      newCount: newlyAddedCount,
      filteredCount: filteredOutCount,
      auditItems,
    };
  }
}
