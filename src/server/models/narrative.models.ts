export interface ObservableSceneModel {
  worldName: string;
  location: string;
  timeLabel: string;
  visibleContext: string;
  isHellMode: boolean;
}

export interface KnowledgeBoundaryModel {
  playerKnows: string[];
  playerDoesNotKnow: string[];
}

export interface VisibleEntityModel {
  entityId: string;
  descriptor: string;
  visibleStatus: string;
  relation: 'teammate' | 'unknown_person' | 'film_native';
}

export interface OfficialRosterProjectionModel {
  entityId: string;
  membership: string;
  playerVisibleLabel: string;
}

export interface ApprovedStatePatchModel {
  fatigueChange: number;
  rewardPointsChange: number;
  sidePlotChange: Record<string, number>;
  mentalState: { label: string; description?: string } | null;
  bodyState: { label: string; description?: string } | null;
  newStatuses: Array<{ name: string; label?: string; description?: string; severity?: string }>;
  removedStatusNames: string[];
  removedItems: string[];
  missionUpdates: Array<{
    id: string;
    status: 'active' | 'completed' | 'failed';
    progressPercentage?: number;
    actionSummary?: string;
    impactDescription?: string;
    impactType?: 'positive' | 'negative' | 'neutral';
  }>;
  newMissions: Array<any>;
  discoveredCodex: Array<any>;
}

export interface RelevantCodexEntryModel {
  name: string;
  kind: string;
  description: string;
}

export interface ResolvedTurnPacketModel {
  turnKind: 'action' | 'opening' | 'inquiry';
  playerAction: string;
  styleMode: 'serious' | 'flexible';
  contentMode: 'non_18_plus' | '18_plus';
  observableScene: ObservableSceneModel;
  knowledgeBoundary: KnowledgeBoundaryModel;
  approvedFacts: string[];
  visibleEntities: VisibleEntityModel[];
  officialRosterProjection: OfficialRosterProjectionModel[];
  operationalGroups?: any[];
  sceneAssociations?: any[];
  stopPoint: string;
  targetWordRange: { min: number; max: number };
  approvedStatePatch: ApprovedStatePatchModel;
  approvedGodSystemAnnouncement?: string | null;
  approvedCatalogEntries?: CanonV6CatalogEntry[];
  relevantCodexEntries?: RelevantCodexEntryModel[];
}

import { NarrativeSanitizerUtil } from '../../app/core/utils/narrative-sanitizer.util.js';
import { GodSystemNotificationService } from '../../app/core/services/god-system-notification.service.js';
import { CanonCatalogExtractorService } from '../services/canon-catalog-extractor.service.js';
import { CanonV6CatalogEntry } from '../../types.js';

export interface NarrativeWriterResponseModel {
  narrative: string;
  godSystemAnnouncement?: string | null;
  lordGodAnnouncement?: string | null;
  catalogEntries?: CanonV6CatalogEntry[];
}

export class NarrativeModelParser {
  /**
   * Sanitizes and cleanses narrative prose and system announcements from meta leaks.
   * Strips out any [HELL MODE ACTIVE], [NORMAL MODE ACTIVE], or simulation prompt remnants.
   */
  public static sanitizeProse(text: string): string {
    if (!text || typeof text !== 'string') return '';
    return NarrativeSanitizerUtil.sanitizeProse(text);
  }

  /**
   * Parses raw LLM JSON response from Pass 2 Narrative Writer into NarrativeWriterResponseModel.
   */
  public static parse(raw: any): NarrativeWriterResponseModel {
    if (typeof raw === 'string') {
      const trimmed = raw.trim();
      if (trimmed.startsWith('{')) {
        try {
          const parsed = JSON.parse(trimmed);
          return this.parse(parsed);
        } catch {
          // fallback
        }
      }
      return GodSystemNotificationService.attachToPayload({
        narrative: this.sanitizeProse(trimmed),
        catalogEntries: [],
      }, null);
    }

    if (!raw || typeof raw !== 'object') {
      return GodSystemNotificationService.attachToPayload({
        narrative: this.sanitizeProse(String(raw || '')),
        catalogEntries: [],
      }, null);
    }

    let rawNarrative = raw.narrative || raw.story || raw.prose || '';
    if (typeof rawNarrative === 'object' && rawNarrative !== null) {
      rawNarrative = rawNarrative.narrative || rawNarrative.story || rawNarrative.prose || JSON.stringify(rawNarrative);
    }
    const cleanAnnouncement = GodSystemNotificationService.normalize(raw);
    const catalogEntries = CanonCatalogExtractorService.extractFromSimulationJson(raw);

    return GodSystemNotificationService.attachToPayload({
      narrative: this.sanitizeProse(String(rawNarrative)),
      catalogEntries,
    }, cleanAnnouncement);
  }
}
