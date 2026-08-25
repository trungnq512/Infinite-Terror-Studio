import { Component, input, output, signal, computed, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CampaignSnapshot } from '../../../../../types';
import { EntityRecognitionLinkingService, EntityAuditSummary } from '../../../../core/services/entity-recognition-linking.service';
import { HostPreferencesService } from '../../../../core/services/host-preferences.service';
import { HostApiService } from '../../../../core/services/host-api.service';
import { EntityExtractionReport, EntityExtractionAuditItem, CanonicalEntity, ExtractedEntityRaw } from '../../../../core/utils/fuzzy-matcher.util';

@Component({
  selector: 'app-entity-debugger',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './entity-debugger.component.html'
})
export class EntityDebuggerComponent implements OnInit {
  readonly campaign = input<CampaignSnapshot | null>(null);
  readonly initialReport = input<EntityExtractionReport | null>(null);

  private entityLinking = inject(EntityRecognitionLinkingService);
  private hostApi = inject(HostApiService);
  private prefs = inject(HostPreferencesService);

  readonly activeTab = signal<'audit_log' | 'simulator' | 'ledger_health'>('audit_log');
  readonly selectedExtractionId = signal<string>('');
  readonly decisionFilter = signal<'all' | 'accepted_new' | 'merged' | 'ignored_low_confidence'>('all');
  readonly copyStatus = signal<string | null>(null);

  searchQuery = '';
  simText = '';
  simThreshold = 0.85;
  readonly isSimulating = signal<boolean>(false);
  readonly simReport = signal<EntityExtractionReport | null>(null);

  readonly threshold = computed(() => {
    const rep = this.selectedReport();
    return rep?.minConfidenceThreshold ?? this.entityLinking.MIN_CONFIDENCE_THRESHOLD;
  });

  readonly reports = computed<EntityExtractionReport[]>(() => {
    const camp = this.campaign();
    if (!camp?.id) return [];
    const history = this.entityLinking.getExtractionHistory(camp.id);
    const active = this.entityLinking.activeExtractionReport();
    if (active && !history.some(h => h.extractionId === active.extractionId)) {
      return [active, ...history];
    }
    return history;
  });

  readonly selectedReport = computed<EntityExtractionReport | null>(() => {
    const all = this.reports();
    const id = this.selectedExtractionId();
    if (id) {
      const found = all.find(r => r.extractionId === id);
      if (found) return found;
    }
    return all.length > 0 ? all[0] : null;
  });

  readonly auditSummary = computed<EntityAuditSummary>(() => {
    const camp = this.campaign();
    return this.entityLinking.auditCampaignLedger(camp as CampaignSnapshot);
  });

  readonly allItemsCount = computed(() => this.selectedReport()?.items?.length || 0);
  readonly acceptedCount = computed(() => (this.selectedReport()?.items || []).filter(i => i.decision === 'accepted_new').length);
  readonly mergedCount = computed(() => (this.selectedReport()?.items || []).filter(i => i.decision === 'merged').length);
  readonly ignoredCount = computed(() => (this.selectedReport()?.items || []).filter(i => i.decision === 'ignored_low_confidence' || i.decision === 'ignored_invalid').length);

  readonly filteredItems = computed<EntityExtractionAuditItem[]>(() => {
    const report = this.selectedReport();
    if (!report || !report.items) return [];

    let items = [...report.items];
    const filter = this.decisionFilter();
    if (filter !== 'all') {
      if (filter === 'ignored_low_confidence') {
        items = items.filter(i => i.decision === 'ignored_low_confidence' || i.decision === 'ignored_invalid');
      } else {
        items = items.filter(i => i.decision === filter);
      }
    }

    const q = this.searchQuery.trim().toLowerCase();
    if (q) {
      items = items.filter(i =>
        i.name.toLowerCase().includes(q) ||
        (i.aliases || []).some(a => a.toLowerCase().includes(q)) ||
        (i.description || '').toLowerCase().includes(q) ||
        (i.rejectionReason || '').toLowerCase().includes(q) ||
        (i.matchReason || '').toLowerCase().includes(q) ||
        (i.kind || '').toLowerCase().includes(q)
      );
    }

    return items;
  });

  ngOnInit() {
    const all = this.reports();
    if (all.length > 0) {
      this.selectedExtractionId.set(all[0].extractionId);
    }
  }

  onSelectReport(id: string) {
    this.selectedExtractionId.set(id);
  }

  loadRecentTurnProse() {
    const camp = this.campaign();
    if (!camp?.narratives || camp.narratives.length === 0) return;
    const latest = camp.narratives[camp.narratives.length - 1];
    this.simText = latest.narrative || '';
  }

  async runExtractionSimulation() {
    const text = this.simText.trim();
    if (!text) return;
    const camp = this.campaign();
    const profile = this.prefs.getActiveProfile();
    const apiKey = profile?.apiKey?.trim();

    this.isSimulating.set(true);

    try {
      const existingEntries = (camp?.codexEntries || []).map(e => ({
        id: e.id,
        name: e.name,
        aliases: (e as any).aliases || [],
        kind: e.kind,
        description: e.description,
      }));

      if (apiKey) {
        const res = await this.hostApi.extractEntities(
          text,
          existingEntries,
          apiKey,
          profile?.modelId,
          camp?.eventSeq || 1
        );

        if (res?.extractionReport) {
          // Re-evaluate items with user-selected simThreshold if different
          const items: EntityExtractionAuditItem[] = (res.extractionReport.items || []).map((item: any) => {
            const conf = item.confidence ?? 0.9;
            const isPassing = conf >= this.simThreshold;
            let decision = item.decision;
            let rejectionReason = item.rejectionReason;

            if (!isPassing && decision === 'accepted_new') {
              decision = 'ignored_low_confidence';
              rejectionReason = `Điểm tin cậy (${(conf * 100).toFixed(0)}%) dưới ngưỡng thử nghiệm (${(this.simThreshold * 100).toFixed(0)}%).`;
            }

            return {
              ...item,
              confidence: conf,
              decision,
              rejectionReason,
              thresholdUsed: this.simThreshold,
            };
          });

          this.simReport.set({
            ...res.extractionReport,
            minConfidenceThreshold: this.simThreshold,
            items,
          });
        }
      } else {
        // Fallback local heuristic extraction
        const localCandidates = this.extractLocalHeuristics(text);
        const evalResult = this.entityLinking.evaluateCandidateEntities(
          existingEntries as any,
          localCandidates,
          this.simThreshold,
          camp?.eventSeq || 1
        );
        this.simReport.set(evalResult.report);
      }
    } catch (err: any) {
      console.warn('Simulation extraction failed, using heuristic fallback:', err?.message);
      const existingEntries = (camp?.codexEntries || []) as any;
      const localCandidates = this.extractLocalHeuristics(text);
      const evalResult = this.entityLinking.evaluateCandidateEntities(
        existingEntries,
        localCandidates,
        this.simThreshold,
        camp?.eventSeq || 1
      );
      this.simReport.set(evalResult.report);
    } finally {
      this.isSimulating.set(false);
    }
  }

  onSimThresholdChange() {
    const current = this.simReport();
    if (!current) return;
    const items: EntityExtractionAuditItem[] = current.items.map(item => {
      const conf = item.confidence;
      if (conf < this.simThreshold) {
        return {
          ...item,
          decision: 'ignored_low_confidence',
          rejectionReason: `Điểm tin cậy (${(conf * 100).toFixed(0)}%) dưới ngưỡng thử nghiệm (${(this.simThreshold * 100).toFixed(0)}%).`,
          thresholdUsed: this.simThreshold,
        };
      } else {
        return {
          ...item,
          decision: item.matchedEntityId ? 'merged' : 'accepted_new',
          rejectionReason: undefined,
          thresholdUsed: this.simThreshold,
        };
      }
    });

    this.simReport.set({
      ...current,
      minConfidenceThreshold: this.simThreshold,
      items,
      ignoredCount: items.filter(i => i.decision === 'ignored_low_confidence').length,
      acceptedCount: items.filter(i => i.decision === 'accepted_new').length,
    });
  }

  private extractLocalHeuristics(text: string): ExtractedEntityRaw[] {
    const candidates: ExtractedEntityRaw[] = [];
    const properNouns = text.match(/[A-ZÀÁẢÃẠĂẮẰẲẴẶÂẤẦẨẪẬĐÈÉẺẼẸÊẾỀỂỄỆÌÍỈĨỊÒÓỎÕỌÔỐỒỔỖỘƠỚỜỞỠỢÙÚỦŨỤƯỨỪỬỮỰỲÝỶỸỴ][a-zàáảãạăắằẳẵặâấầẩẫậđèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵ0-9_]+(\s+[A-ZÀÁẢÃẠĂẮẰẲẴẶÂẤẦẨẪẬĐÈÉẺẼẸÊẾỀỂỄỆÌÍỈĨỊÒÓỎÕỌÔỐỒỔỖỘƠỚỜỞỠỢÙÚỦŨỤƯỨỪỬỮỰỲÝỶỸỴ][a-zàáảãạăắằẳẵặâấầẩẫậđèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵ0-9_]+)*/g) || [];

    const uniqueNouns = Array.from(new Set(properNouns)).filter(n => n.length > 3);

    for (const name of uniqueNouns.slice(0, 8)) {
      // Deterministic pseudo score based on length and position
      const pseudoConfidence = Math.min(0.98, Math.max(0.60, (name.length * 0.08) + 0.35));
      candidates.push({
        name,
        type: name.includes('Đao') || name.includes('Kiếm') || name.includes('Súng') || name.includes('Huyết') ? 'item' : 'npc',
        description: `Thực thể phát hiện từ đoạn văn: "${name}"`,
        confidence_score: Math.round(pseudoConfidence * 100) / 100,
        significance: 'Phát hiện tự động qua phân tích cú pháp.',
      });
    }

    return candidates;
  }

  async copyReportJson() {
    const rep = this.selectedReport();
    if (!rep) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(rep, null, 2));
      this.copyStatus.set('✅ Đã sao chép!');
      setTimeout(() => this.copyStatus.set(null), 3000);
    } catch {
      this.copyStatus.set('❌ Lỗi');
      setTimeout(() => this.copyStatus.set(null), 3000);
    }
  }

  getCardStyle(item: EntityExtractionAuditItem): string {
    if (item.decision === 'ignored_low_confidence' || item.decision === 'ignored_invalid') {
      return 'bg-rose-950/20 border-rose-900/40 hover:border-rose-700/60';
    }
    if (item.decision === 'merged') {
      return 'bg-cyan-950/20 border-cyan-900/40 hover:border-cyan-700/60';
    }
    return 'bg-[var(--surface)] border-[var(--border)] hover:border-[var(--accent)]';
  }

  getKindBadge(kind: string): string {
    switch (kind) {
      case 'npc':
        return 'bg-blue-500/20 text-blue-300 border border-blue-500/30';
      case 'item':
        return 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30';
      case 'location':
        return 'bg-amber-500/20 text-amber-300 border border-amber-500/30';
      case 'quest':
        return 'bg-purple-500/20 text-purple-300 border border-purple-500/30';
      case 'skill':
        return 'bg-yellow-500/20 text-yellow-300 border border-yellow-500/30';
      case 'status':
        return 'bg-rose-500/20 text-rose-300 border border-rose-500/30';
      default:
        return 'bg-slate-500/20 text-slate-300 border border-slate-500/30';
    }
  }

  getDecisionBadge(decision: string): string {
    switch (decision) {
      case 'accepted_new':
        return 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30';
      case 'merged':
        return 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30';
      case 'ignored_low_confidence':
        return 'bg-rose-500/20 text-rose-300 border border-rose-500/30';
      case 'ignored_invalid':
        return 'bg-zinc-500/20 text-zinc-300 border border-zinc-500/30';
      default:
        return 'bg-slate-500/20 text-slate-300';
    }
  }

  getDecisionLabel(decision: string): string {
    switch (decision) {
      case 'accepted_new':
        return '✅ Chấp nhận (Mới)';
      case 'merged':
        return '🔗 Hợp nhất (Deduplicated)';
      case 'ignored_low_confidence':
        return '🚫 Bị loại (< Ngưỡng)';
      case 'ignored_invalid':
        return '⚠️ Không hợp lệ';
      default:
        return decision;
    }
  }

  getConfidenceColor(confidence: number): string {
    if (confidence >= 0.85) return 'text-emerald-400';
    if (confidence >= 0.70) return 'text-amber-400';
    return 'text-rose-400';
  }

  getConfidenceBarColor(confidence: number): string {
    if (confidence >= 0.85) return 'bg-emerald-500';
    if (confidence >= 0.70) return 'bg-amber-500';
    return 'bg-rose-500';
  }

  objectKeys(obj: Record<string, any> = {}): string[] {
    return Object.keys(obj);
  }
}
