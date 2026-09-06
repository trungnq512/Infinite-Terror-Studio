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
  missionUpdates: Array<{ id: string; status: 'active' | 'completed' | 'failed' }>;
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
  relevantCodexEntries?: RelevantCodexEntryModel[];
}

export interface NarrativeWriterResponseModel {
  narrative: string;
  godSystemAnnouncement?: string | null;
}

export class NarrativeModelParser {
  /**
   * Sanitizes and cleanses narrative prose and system announcements from meta leaks.
   * Strips out any [HELL MODE ACTIVE], [NORMAL MODE ACTIVE], or simulation prompt remnants.
   */
  public static sanitizeProse(text: string): string {
    if (!text || typeof text !== 'string') return '';
    let cleaned = text;

    // Remove any meta labels leaking from simulation prompts
    cleaned = cleaned.replace(/\[HELL\s*MODE\s*ACTIVE\][^\n]*\n?/gi, '');
    cleaned = cleaned.replace(/\[NORMAL\s*MODE\s*ACTIVE\][^\n]*\n?/gi, '');
    cleaned = cleaned.replace(/\[HELL\s*MODE\]/gi, '');
    cleaned = cleaned.replace(/\[CHẾ\s*ĐỘ\s*ĐỊA\s*NGỤC\]/gi, '');
    cleaned = cleaned.replace(/CHẾ\s*ĐỘ\s*ĐỊA\s*NGỤC\s*BẬT:?/gi, '');

    // Ensure no ending question
    cleaned = cleaned.trim();
    return cleaned;
  }

  /**
   * Parses raw LLM JSON response from Pass 2 Narrative Writer into NarrativeWriterResponseModel.
   */
  public static parse(raw: any): NarrativeWriterResponseModel {
    if (!raw || typeof raw !== 'object') {
      return {
        narrative: this.sanitizeProse(String(raw || '')),
        godSystemAnnouncement: null,
      };
    }

    const rawNarrative = String(raw.narrative || raw.story || raw.prose || '').trim();
    const rawAnnouncement = raw.godSystemAnnouncement || raw.lordGodAnnouncement || null;

    return {
      narrative: this.sanitizeProse(rawNarrative),
      godSystemAnnouncement: rawAnnouncement && typeof rawAnnouncement === 'string' && rawAnnouncement.trim().length > 0
        ? this.sanitizeProse(rawAnnouncement.trim())
        : null,
    };
  }
}
