import { Injectable, signal } from '@angular/core';
import { CampaignSnapshot, CodexEntry } from '../../../types';
import { FuzzyMatcherUtil, CanonicalEntity, ExtractedEntityRaw, EntityExtractionAuditItem, EntityExtractionReport } from '../utils/fuzzy-matcher.util';

export type EntityKind = 'npc' | 'item' | 'location' | 'skill' | 'quest' | 'lore' | 'god_system' | 'status';

export interface GraphNode {
  id: string;
  name: string;
  aliases?: string[];
  kind: EntityKind;
  description: string;
  tags: string[];
  weight: number;
  confidence: number;
  significance?: string;
  isQuestItem?: boolean;
  status?: string;
  metadata?: Record<string, any>;
}

export interface GraphEdge {
  source: string;
  target: string;
  relationship: string;
  strength: number;
  type: string;
  confidence?: number;
}

export interface EntityGraph {
  campaignId: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
  lastProcessedSeq: number;
  updatedAt: string;
}

export interface EntityAuditSummary {
  campaignId: string;
  totalTracked: number;
  highConfidenceCount: number;
  borderlineCount: number;
  lowConfidenceCount: number;
  averageConfidence: number;
  byKind: Record<string, number>;
  latestReports: EntityExtractionReport[];
}

@Injectable({
  providedIn: 'root',
})
export class EntityRecognitionLinkingService {
  private readonly GRAPH_PREFIX = 'it.entity-graph.v1.campaign.';
  private readonly AUDIT_PREFIX = 'it.entity-audit.v1.campaign.';
  public readonly MIN_CONFIDENCE_THRESHOLD = 0.85;

  // Signal for real-time debug tracking
  readonly activeExtractionReport = signal<EntityExtractionReport | null>(null);

  /**
   * Records an extraction audit report from server Pass 2 execution or live simulation.
   */
  saveExtractionReport(campaignId: string, report: EntityExtractionReport): void {
    if (!campaignId || campaignId === 'undefined' || campaignId === 'null' || !report) return;
    this.activeExtractionReport.set(report);
    try {
      const existing = this.getExtractionHistory(campaignId);
      // Keep last 30 turn reports
      const updated = [report, ...existing.filter(r => r.extractionId !== report.extractionId)].slice(0, 30);
      localStorage.setItem(this.AUDIT_PREFIX + campaignId, JSON.stringify(updated));
    } catch {
      // ignore
    }
  }

  private safeParseJson<T>(raw: string | null): T | null {
    if (!raw || typeof raw !== 'string') return null;
    const trimmed = raw.trim();
    if (!trimmed || trimmed === 'undefined' || trimmed === 'null') return null;
    try {
      return JSON.parse(trimmed) as T;
    } catch {
      return null;
    }
  }

  /**
   * Retrieves all logged extraction reports for the campaign.
   */
  getExtractionHistory(campaignId: string): EntityExtractionReport[] {
    if (!campaignId || campaignId === 'undefined' || campaignId === 'null') return [];
    const raw = localStorage.getItem(this.AUDIT_PREFIX + campaignId);
    const parsed = this.safeParseJson<EntityExtractionReport[]>(raw);
    return Array.isArray(parsed) ? parsed : [];
  }

  /**
   * Retrieves the most recent extraction report for a campaign.
   */
  getLatestExtractionReport(campaignId: string): EntityExtractionReport | null {
    const history = this.getExtractionHistory(campaignId);
    return history.length > 0 ? history[0] : null;
  }

  /**
   * Clears the extraction audit history for a campaign.
   */
  clearExtractionHistory(campaignId: string): void {
    if (!campaignId) return;
    try {
      localStorage.removeItem(this.AUDIT_PREFIX + campaignId);
      this.activeExtractionReport.set(null);
    } catch {
      // ignore
    }
  }

  /**
   * Runs an offline / what-if extraction evaluation on candidate raw entities with custom confidence threshold.
   */
  evaluateCandidateEntities(
    existingLedger: CanonicalEntity[],
    candidates: ExtractedEntityRaw[],
    minConfidence: number = 0.85,
    eventSeq: number = 1
  ): {
    updatedLedger: CanonicalEntity[];
    mergedCount: number;
    newlyAddedCount: number;
    filteredOutCount: number;
    auditItems: EntityExtractionAuditItem[];
    report: EntityExtractionReport;
  } {
    const result = FuzzyMatcherUtil.mergeIntoLedger(existingLedger, candidates, minConfidence, eventSeq);
    const totalConfidence = candidates.reduce((sum, item) => sum + (item.confidence_score ?? item.confidence ?? 0.9), 0);
    const avgConfidence = candidates.length > 0 ? totalConfidence / candidates.length : 0;

    const report: EntityExtractionReport = {
      extractionId: `sim-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      eventSeq,
      timestamp: new Date().toISOString(),
      narrativeSnippet: 'Mô phỏng kiểm tra cục bộ (Local What-If Simulation)',
      minConfidenceThreshold: minConfidence,
      rawCount: candidates.length,
      acceptedCount: result.newlyAddedCount,
      mergedCount: result.mergedCount,
      ignoredCount: result.filteredOutCount,
      averageConfidence: Math.round(avgConfidence * 100) / 100,
      items: result.auditItems,
    };

    return {
      ...result,
      report,
    };
  }

  /**
   * Audits the health of all currently tracked entities in the campaign.
   */
  auditCampaignLedger(campaign: CampaignSnapshot): EntityAuditSummary {
    const codex = campaign?.codexEntries || [];
    const history = campaign?.id ? this.getExtractionHistory(campaign.id) : [];

    let totalConfidence = 0;
    let highConfidenceCount = 0;
    let borderlineCount = 0;
    let lowConfidenceCount = 0;
    const byKind: Record<string, number> = {};

    for (const e of codex) {
      const conf = (e as any).confidence ?? 0.95;
      totalConfidence += conf;
      if (conf >= 0.85) {
        highConfidenceCount++;
      } else if (conf >= 0.70) {
        borderlineCount++;
      } else {
        lowConfidenceCount++;
      }

      const k = e.kind || 'lore';
      byKind[k] = (byKind[k] || 0) + 1;
    }

    const avg = codex.length > 0 ? totalConfidence / codex.length : 1.0;

    return {
      campaignId: campaign?.id || 'default',
      totalTracked: codex.length,
      highConfidenceCount,
      borderlineCount,
      lowConfidenceCount,
      averageConfidence: Math.round(avg * 100) / 100,
      byKind,
      latestReports: history,
    };
  }

  /**
   * Processes narrative history and codex entries to automatically extract entities and relationships,
   * building a structured graph database accessible for the D3 visualization and story memory engine.
   * Runs completely in the background without exposing raw graph debug UI to end users.
   */
  processCampaignGraph(campaign: CampaignSnapshot): EntityGraph {
    if (!campaign || !campaign.id) {
      return { campaignId: 'default', nodes: [], edges: [], lastProcessedSeq: 0, updatedAt: new Date().toISOString() };
    }

    const narratives = campaign.narratives || [];
    const codex = campaign.codexEntries || [];
    const missions = campaign.missions || [];

    // 1. Build Canonical Ledger from Codex & Missions & Character
    const initialLedger: CanonicalEntity[] = [];

    // Add Character / Protagonist if available
    if (campaign.sidebar?.character) {
      const char = campaign.sidebar.character as any;
      const charId = `char-${char.name.toLowerCase().replace(/\s+/g, '-')}`;
      initialLedger.push({
        id: charId,
        name: char.name,
        aliases: [char.publicIdentity || 'Người chơi', 'Nhân vật chính'].filter(Boolean),
        kind: 'npc',
        description: `Nhân vật chính: ${char.title || char.publicIdentity || 'Người chơi'}. Cảnh giới: ${char.realm || 'Phàm nhân'}.`,
        tags: ['protagonist', char.realm || 'phàm-nhân', 'nhân-vật-chính'],
        weight: 10,
        confidence: 1.0,
        significance: 'Nhân vật chính diện điều khiển bởi người chơi.',
        isQuestItem: false,
      });
    }

    // Add existing Codex Entries into Ledger (preserving their IDs)
    for (const e of codex) {
      const isQuestItem = Boolean((e as any).isQuestItem || (e.tags && (e.tags.includes('quest-item') || e.tags.includes('nhiệm-vụ'))));
      const entryTags = e.tags || [e.kind || 'lore'];
      if (isQuestItem && !entryTags.includes('quest-item')) {
        entryTags.push('quest-item');
      }

      initialLedger.push({
        id: e.id || `codex-${e.name.toLowerCase().replace(/\s+/g, '-')}`,
        name: e.name,
        aliases: (e as any).aliases || [],
        kind: e.kind || 'lore',
        description: e.description || '',
        status: (e as any).status || 'discovered',
        significance: (e as any).significance || '',
        isQuestItem,
        confidence: (e as any).confidence ?? 0.95,
        tags: entryTags,
        weight: isQuestItem || e.kind === 'npc' || e.kind === 'item' ? 5 : 3,
        sourceEventSeq: (e as any).sourceEventSeq,
      });
    }

    const ledger = [...initialLedger];

    // Add Missions as Quest nodes if not present
    for (const m of missions) {
      const qId = `quest-${m.id}`;
      const existingQuest = ledger.find(l => l.id === qId || FuzzyMatcherUtil.normalize(l.name) === FuzzyMatcherUtil.normalize(m.title));
      if (!existingQuest) {
        ledger.push({
          id: qId,
          name: m.title,
          aliases: [],
          kind: 'quest',
          description: `${m.goal} (Trạng thái: ${m.status})`,
          tags: [(m as any).difficulty || 'normal', m.status, 'nhiệm-vụ'],
          weight: 5,
          confidence: 1.0,
          significance: `Mục tiêu sinh tồn: Thưởng ${m.reward || 'Điểm thưởng'}`,
          isQuestItem: false,
        });
      }
    }

    // 2. Perform Narrative Frequency Scanning & Occurrence Weighting
    const textCorpus = narratives.map(n => `${n.playerAction}\n${n.narrative}`).join('\n\n').toLowerCase();
    
    for (const entity of ledger) {
      const normName = FuzzyMatcherUtil.normalize(entity.name);
      if (normName.length > 2) {
        const count = (textCorpus.match(new RegExp(normName, 'g')) || []).length;
        if (count > 0) {
          entity.weight += Math.min(8, count);
        }
      }
    }

    // 3. Build Nodes for D3
    const nodes: GraphNode[] = ledger.map(l => ({
      id: l.id,
      name: l.name,
      aliases: l.aliases,
      kind: (l.kind as EntityKind) || 'lore',
      description: l.description,
      tags: l.tags,
      weight: l.weight,
      confidence: l.confidence,
      significance: l.significance,
      isQuestItem: l.isQuestItem,
      status: l.status,
      metadata: l.metadata,
    }));

    // 4. Build Edges (Relationships) with Typed Association & Strength
    const edges: GraphEdge[] = [];
    const edgeSet = new Set<string>();

    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i];
        const b = nodes[j];

        let strength = 0;
        let relationship = 'liên kết';
        let edgeType = 'association';

        // Check shared tags
        const commonTags = a.tags.filter(t => b.tags.includes(t) && t !== 'lore' && t !== 'item' && t !== 'npc');
        if (commonTags.length > 0) {
          strength += commonTags.length * 1.5;
          relationship = `Chung chủ đề: #${commonTags[0]}`;
          edgeType = 'tag_shared';
        }

        // Check if description of A mentions B or vice versa
        const aDesc = FuzzyMatcherUtil.normalize(a.description || '');
        const bDesc = FuzzyMatcherUtil.normalize(b.description || '');
        const normAName = FuzzyMatcherUtil.normalize(a.name);
        const normBName = FuzzyMatcherUtil.normalize(b.name);

        if (aDesc.includes(normBName)) {
          strength += 3.5;
          relationship = `${a.name} liên đới ${b.name}`;
          edgeType = 'cross_reference';
        } else if (bDesc.includes(normAName)) {
          strength += 3.5;
          relationship = `${b.name} liên đới ${a.name}`;
          edgeType = 'cross_reference';
        }

        // Check co-occurrence across narrative turns
        const coOccurrenceCount = narratives.filter(n => {
          const text = FuzzyMatcherUtil.normalize(n.narrative + ' ' + n.playerAction);
          return text.includes(normAName) && text.includes(normBName);
        }).length;

        if (coOccurrenceCount > 0) {
          strength += coOccurrenceCount * 2.0;
          relationship = `Đồng xuất hiện (${coOccurrenceCount} lượt)`;
          edgeType = 'narrative_co_occurrence';
        }

        // Protagonist linkage to owned items or active quests
        if (a.tags.includes('protagonist') && (b.kind === 'item' || b.kind === 'quest' || b.isQuestItem)) {
          strength += 2.0;
          relationship = b.kind === 'quest' ? 'Nhận nhiệm vụ' : 'Sở hữu / Mang theo';
          edgeType = 'protagonist_bond';
        } else if (b.tags.includes('protagonist') && (a.kind === 'item' || a.kind === 'quest' || a.isQuestItem)) {
          strength += 2.0;
          relationship = a.kind === 'quest' ? 'Nhận nhiệm vụ' : 'Sở hữu / Mang theo';
          edgeType = 'protagonist_bond';
        }

        if (strength > 0) {
          const key = [a.id, b.id].sort().join('--');
          if (!edgeSet.has(key)) {
            edgeSet.add(key);
            edges.push({
              source: a.id,
              target: b.id,
              relationship,
              strength: Math.min(10, Math.round(strength * 10) / 10),
              type: edgeType,
              confidence: 0.95,
            });
          }
        }
      }
    }

    const graph: EntityGraph = {
      campaignId: campaign.id,
      nodes,
      edges,
      lastProcessedSeq: campaign.eventSeq || 0,
      updatedAt: new Date().toISOString(),
    };

    this.saveGraph(graph);
    return graph;
  }

  getGraph(campaignId: string): EntityGraph {
    const fallback: EntityGraph = {
      campaignId: campaignId || 'default',
      nodes: [],
      edges: [],
      lastProcessedSeq: 0,
      updatedAt: new Date().toISOString(),
    };
    if (!campaignId || campaignId === 'undefined' || campaignId === 'null') return fallback;

    const raw = localStorage.getItem(this.GRAPH_PREFIX + campaignId);
    const parsed = this.safeParseJson<any>(raw);
    if (parsed && typeof parsed === 'object') {
      return {
        ...fallback,
        ...parsed,
        nodes: Array.isArray(parsed.nodes) ? parsed.nodes : [],
        edges: Array.isArray(parsed.edges) ? parsed.edges : [],
      };
    }
    return fallback;
  }

  private saveGraph(graph: EntityGraph): void {
    if (!graph || !graph.campaignId || graph.campaignId === 'undefined' || graph.campaignId === 'null') return;
    try {
      localStorage.setItem(this.GRAPH_PREFIX + graph.campaignId, JSON.stringify(graph));
    } catch {
      // ignore
    }
  }
}
