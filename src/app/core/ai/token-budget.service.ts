import { Injectable } from '@angular/core';
import { ScoredRagChunk } from '../models/rag.models';
import { StructuredMemoryRecord } from '../models/story-memory.models';
import { NarrativeEntry } from '../../../types';
import { AuthoritativeStateSnapshot, SectionTokenCount, TokenReport } from '../models/story-context.models';

export interface ModelTokenBudgetConfig {
  maxInputBudget: number;
  maxOutputTokens: number;
  systemFixedTokens: number;
}

@Injectable({
  providedIn: 'root',
})
export class TokenBudgetService {
  private readonly defaultBudgetMap: Record<string, ModelTokenBudgetConfig> = {
    'gemini-3.8-flash': { maxInputBudget: 6000, maxOutputTokens: 1500, systemFixedTokens: 450 },
    'gemini-3.1-flash-lite': { maxInputBudget: 6000, maxOutputTokens: 1500, systemFixedTokens: 450 },
    'gemini-4-argon': { maxInputBudget: 8000, maxOutputTokens: 2000, systemFixedTokens: 500 },
    'gemini-2.5-flash': { maxInputBudget: 6000, maxOutputTokens: 1500, systemFixedTokens: 450 },
    'gemini-2.0-flash': { maxInputBudget: 6000, maxOutputTokens: 1500, systemFixedTokens: 450 },
    'gemini-1.5-flash': { maxInputBudget: 5000, maxOutputTokens: 1200, systemFixedTokens: 450 },
    'gemini-2.5-pro': { maxInputBudget: 8000, maxOutputTokens: 2000, systemFixedTokens: 500 },
    'gpt-4o-mini': { maxInputBudget: 6000, maxOutputTokens: 1500, systemFixedTokens: 450 },
    'gpt-4o': { maxInputBudget: 8000, maxOutputTokens: 2000, systemFixedTokens: 500 },
  };

  private readonly fallbackBudget: ModelTokenBudgetConfig = {
    maxInputBudget: 5000,
    maxOutputTokens: 1200,
    systemFixedTokens: 450,
  };

  /**
   * Fast, reliable local token estimation.
   * Handles English words (~4 chars/token) and Vietnamese diacritics / unicode (~2 chars/token).
   */
  estimateTokens(text: string | null | undefined): number {
    if (!text || typeof text !== 'string') return 0;
    const len = text.length;
    if (len === 0) return 0;

    // Count non-ASCII characters (e.g. Vietnamese accents, emoji, special symbols)
    let nonAsciiCount = 0;
    for (let i = 0; i < len; i++) {
      if (text.charCodeAt(i) > 127) {
        nonAsciiCount++;
      }
    }

    const asciiCount = len - nonAsciiCount;
    // Ascii: ~3.8 chars per token, Non-Ascii: ~1.8 chars per token
    const estimated = Math.ceil(asciiCount / 3.8 + nonAsciiCount / 1.8);
    return Math.max(1, estimated);
  }

  getModelBudget(modelId?: string): ModelTokenBudgetConfig {
    if (!modelId) return this.fallbackBudget;
    const cleanId = modelId.toLowerCase();
    for (const [key, config] of Object.entries(this.defaultBudgetMap)) {
      if (cleanId.includes(key)) {
        return config;
      }
    }
    return this.fallbackBudget;
  }

  getBudgetProfile(modelId?: string): ModelTokenBudgetConfig {
    return this.getModelBudget(modelId);
  }

  /**
   * Trims text to an approximate maximum token limit and appends ellipsis.
   */
  trimToTokenLimit(text: string, limitTokens: number): string {
    if (!text) return '';
    if (this.estimateTokens(text) <= limitTokens) return text;

    let low = 0;
    let high = text.length;
    let best = '';

    while (low <= high) {
      const mid = Math.floor((low + high) / 2);
      const sub = text.slice(0, mid) + '...';
      if (this.estimateTokens(sub) <= limitTokens) {
        best = sub;
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }

    return best || text.slice(0, Math.max(1, limitTokens * 2)) + '...';
  }

  /**
   * Generates a budget report given estimated counts for sections.
   */
  generateBudgetReport(
    modelId: string,
    sectionEstimates: {
      system?: number;
      state?: number;
      lore?: number;
      memory?: number;
      recentTurns?: number;
      playerAction?: number;
    }
  ): TokenReport {
    const config = this.getModelBudget(modelId);
    const systemTokens = sectionEstimates.system ?? config.systemFixedTokens;
    const actionTokens = sectionEstimates.playerAction ?? 50;
    const allocations = this.calculateAllocations(config.maxInputBudget, systemTokens, actionTokens);

    const sections: SectionTokenCount[] = [
      { name: 'system', estimatedTokens: systemTokens, budgetTokens: config.systemFixedTokens },
      { name: 'state', estimatedTokens: sectionEstimates.state ?? 0, budgetTokens: allocations.stateBudget },
      { name: 'lore', estimatedTokens: sectionEstimates.lore ?? 0, budgetTokens: allocations.loreBudget },
      { name: 'memory', estimatedTokens: sectionEstimates.memory ?? 0, budgetTokens: allocations.memoryBudget },
      { name: 'recent_turns', estimatedTokens: sectionEstimates.recentTurns ?? 0, budgetTokens: allocations.recentTurnsBudget },
      { name: 'player_action', estimatedTokens: actionTokens, budgetTokens: 200 },
    ];

    const estimatedTotalTokens = sections.reduce((sum, s) => sum + s.estimatedTokens, 0);

    return {
      estimatedTotalTokens,
      maxInputBudget: config.maxInputBudget,
      maxOutputTokens: config.maxOutputTokens,
      sections,
      trimmedItems: [],
    };
  }

  /**
   * Calculates sub-budgets according to the policy:
   * System Prompt: fixed
   * State Snapshot: 15%
   * Retrieved Lore: 45%
   * Memory Summaries: 20%
   * Recent Turns: 20%
   */
  calculateAllocations(
    maxInputBudget: number,
    systemTokens: number,
    playerActionTokens: number
  ): {
    stateBudget: number;
    loreBudget: number;
    memoryBudget: number;
    recentTurnsBudget: number;
  } {
    const remainingPool = Math.max(500, maxInputBudget - systemTokens - playerActionTokens);

    return {
      stateBudget: Math.max(100, Math.floor(remainingPool * 0.15)),
      loreBudget: Math.max(250, Math.floor(remainingPool * 0.45)),
      memoryBudget: Math.max(150, Math.floor(remainingPool * 0.20)),
      recentTurnsBudget: Math.max(150, Math.floor(remainingPool * 0.20)),
    };
  }

  /**
   * Trims lore chunks deterministically based on budget and priority.
   * Hard rules and higher score chunks are kept first.
   */
  trimLoreChunks(
    scoredChunks: ScoredRagChunk[],
    loreBudget: number
  ): { included: ScoredRagChunk[]; excluded: ScoredRagChunk[]; usedTokens: number } {
    const included: ScoredRagChunk[] = [];
    const excluded: ScoredRagChunk[] = [];
    let currentTokens = 0;

    // Hard rules first, then highest score
    const sorted = [...scoredChunks].sort((a, b) => {
      if (a.chunk.isHardRule && !b.chunk.isHardRule) return -1;
      if (!a.chunk.isHardRule && b.chunk.isHardRule) return 1;
      return b.score - a.score;
    });

    for (const item of sorted) {
      const chunkTokens = item.chunk.tokenEstimate || this.estimateTokens(item.chunk.text);
      if (currentTokens + chunkTokens <= loreBudget) {
        included.push({ ...item, included: true });
        currentTokens += chunkTokens;
      } else {
        excluded.push({
          ...item,
          included: false,
          exclusionReason: `Vượt hạn mức ngân sách Lore (${currentTokens + chunkTokens} > ${loreBudget} tokens)`,
        });
      }
    }

    return { included, excluded, usedTokens: currentTokens };
  }

  /**
   * Trims recent turns keeping the newest turns first (up to max turns window, down to 1 minimum).
   */
  trimRecentTurns(
    turns: NarrativeEntry[],
    turnsBudget: number,
    maxTurnWindow = 3
  ): { included: NarrativeEntry[]; usedTokens: number; trimmedCount: number } {
    const candidateTurns = turns.slice(-maxTurnWindow);
    const included: NarrativeEntry[] = [];
    let currentTokens = 0;

    // Iterate from newest to oldest
    for (let i = candidateTurns.length - 1; i >= 0; i--) {
      const turn = candidateTurns[i];
      const turnText = `[Lượt ${turn.eventSeq}]\nHành động: ${turn.playerAction}\nDiễn biến: ${turn.narrative}`;
      const tTokens = this.estimateTokens(turnText);

      if (currentTokens + tTokens <= turnsBudget || included.length === 0) {
        included.unshift(turn);
        currentTokens += tTokens;
      } else {
        break;
      }
    }

    const trimmedCount = turns.length - included.length;
    return { included, usedTokens: currentTokens, trimmedCount };
  }

  /**
   * Trims memory records keeping highest relevance and confirmed certainty first.
   */
  trimMemories(
    memories: StructuredMemoryRecord[],
    memoryBudget: number
  ): { included: StructuredMemoryRecord[]; usedTokens: number; excluded: StructuredMemoryRecord[] } {
    const included: StructuredMemoryRecord[] = [];
    const excluded: StructuredMemoryRecord[] = [];
    let currentTokens = 0;

    const sorted = [...memories].sort((a, b) => {
      // Confirmed facts first, then relevance score
      const aWeight = a.certainty === 'confirmed' ? 2 : a.certainty === 'rumor_uncertain' ? 1 : 0;
      const bWeight = b.certainty === 'confirmed' ? 2 : b.certainty === 'rumor_uncertain' ? 1 : 0;
      if (aWeight !== bWeight) return bWeight - aWeight;
      return (b.relevanceScore || 0) - (a.relevanceScore || 0);
    });

    for (const mem of sorted) {
      const memTokens = mem.tokenEstimate || this.estimateTokens(mem.content);
      if (currentTokens + memTokens <= memoryBudget) {
        included.push(mem);
        currentTokens += memTokens;
      } else {
        excluded.push(mem);
      }
    }

    return { included, usedTokens: currentTokens, excluded };
  }

  /**
   * Trims optional state snapshot fields if state exceeds its budget.
   * NEVER trims player name, fatigue, or active main mission.
   */
  trimStateSnapshot(
    snapshot: AuthoritativeStateSnapshot,
    stateBudget: number
  ): { trimmedJson: string; usedTokens: number; trimmedFields: string[] } {
    let candidate = { ...snapshot };
    let jsonStr = JSON.stringify(candidate);
    let tokens = this.estimateTokens(jsonStr);
    const trimmedFields: string[] = [];

    if (tokens <= stateBudget) {
      return { trimmedJson: jsonStr, usedTokens: tokens, trimmedFields };
    }

    // Step 1: Trim unresolved consequences if non-empty
    if (candidate.unresolvedConsequences && candidate.unresolvedConsequences.length > 0) {
      candidate = { ...candidate, unresolvedConsequences: undefined };
      trimmedFields.push('unresolvedConsequences');
      jsonStr = JSON.stringify(candidate);
      tokens = this.estimateTokens(jsonStr);
      if (tokens <= stateBudget) return { trimmedJson: jsonStr, usedTokens: tokens, trimmedFields };
    }

    // Step 2: Trim inventory descriptions, keeping just names
    if (candidate.carriedInventory && candidate.carriedInventory.length > 0) {
      candidate = {
        ...candidate,
        carriedInventory: candidate.carriedInventory.map((item) => ({ name: item.name })),
      };
      trimmedFields.push('inventoryDescriptions');
      jsonStr = JSON.stringify(candidate);
      tokens = this.estimateTokens(jsonStr);
      if (tokens <= stateBudget) return { trimmedJson: jsonStr, usedTokens: tokens, trimmedFields };
    }

    return { trimmedJson: jsonStr, usedTokens: tokens, trimmedFields };
  }
}
