import { CampaignSnapshot } from '../../types.js';
import { CampaignStateRepository } from './campaign-state.repository.js';
import {
  EntityReferenceV1,
  NarrativeRetrievalBundleV1,
  SchemaFailure,
  TurnRequestV1,
  TurnRoute,
  isCampaignSnapshot,
  parseTurnRequestV1,
} from './narrative-runtime.schemas.js';

export type CoordinatorResult =
  | { kind: 'ready'; campaign: CampaignSnapshot; request: TurnRequestV1; retrieval: NarrativeRetrievalBundleV1 }
  | { kind: 'reject'; code: string; reason: string; correction: string };

export class ArchitectCoordinatorService {
  constructor(private readonly repository = new CampaignStateRepository()) {}

  prepare(input: unknown): CoordinatorResult {
    const raw = input as Record<string, unknown> | null;
    const campaign = raw?.campaign;
    if (!isCampaignSnapshot(campaign)) {
      return this.reject('FV-SCHEMA', 'Campaign snapshot không đúng schema tối thiểu.', 'Tải lại chiến dịch rồi thử lại.');
    }

    const requestResult = parseTurnRequestV1({
      campaignId: raw?.campaignId ?? campaign.id,
      expectedEventSeq: raw?.expectedEventSeq ?? campaign.eventSeq,
      actionText: raw?.actionText,
      idempotencyKey: raw?.idempotencyKey ?? `legacy-${campaign.id}-${campaign.eventSeq}-${String(raw?.actionText || '').trim()}`,
    });
    if (!requestResult.ok) {
      const failure = requestResult as SchemaFailure;
      return this.reject(failure.code, failure.message, 'Kiểm tra dữ liệu lượt chơi rồi thử lại.');
    }

    const request = requestResult.value;
    if (request.campaignId !== campaign.id) {
      return this.reject('FV-CAMPAIGN', 'campaignId không khớp với campaign snapshot.', 'Mở lại đúng chiến dịch trước khi gửi hành động.');
    }

    let canonical = this.repository.loadOrHydrate(campaign);
    if (campaign.eventSeq < canonical.eventSeq) {
      this.repository.overwrite(campaign);
      canonical = campaign;
    }
    if (request.expectedEventSeq !== canonical.eventSeq) {
      return this.reject('FV-STALE-SEQUENCE', 'Lượt chơi dựa trên trạng thái cũ.', 'Tải lại trạng thái mới nhất trước khi tiếp tục.');
    }
    if (this.repository.isDuplicate(request.campaignId, request.idempotencyKey)) {
      return this.reject('FV-DUPLICATE-TURN', 'Hành động này đã được xử lý.', 'Chờ trạng thái chiến dịch cập nhật trước khi gửi hành động mới.');
    }

    const route = this.route(request.actionText);
    const references = this.resolveReferences(canonical, request.actionText);
    const protectedPredicates = this.protectedPredicates(route);
    const rejection = this.guard(canonical, request.actionText, route, references);
    if (rejection) return rejection;

    return {
      kind: 'ready',
      campaign: canonical,
      request,
      retrieval: this.buildRetrieval(canonical, request, route, references, protectedPredicates),
    };
  }

  commit(campaign: CampaignSnapshot, request: TurnRequestV1): void {
    this.repository.commit(campaign, request.idempotencyKey);
  }

  private route(action: string): TurnRoute {
    const text = String(action || '').toLowerCase();
    if (/\b(nghỉ|ngủ|hồi sức)\b/.test(text)) return 'rest';
    if (/\b(nói|hỏi|thuyết phục|gọi|trao đổi)\b/.test(text)) return 'dialogue';
    if (/\b(đi|chạy|tiến|lùi|rời|vào|ra|di chuyển)\b/.test(text)) return 'move';
    if (/\b(bắn|đánh|chém|tấn công|chiến đấu)\b/.test(text)) return 'combat';
    if (/\b(dùng|sử dụng|rút|kích hoạt|uống)\b/.test(text)) return 'use_item';
    if (/\b(nhiệm vụ|mục tiêu|phần thưởng)\b/.test(text)) return 'mission';
    return 'inspect';
  }

  private protectedPredicates(route: TurnRoute): NarrativeRetrievalBundleV1['queryPlan']['protectedPredicates'] {
    if (route === 'use_item') return ['owns', 'can_use'];
    if (route === 'mission') return ['mission_active'];
    return [];
  }

  private resolveReferences(campaign: CampaignSnapshot, action: string): EntityReferenceV1[] {
    const lower = String(action || '').toLowerCase();
    const found: EntityReferenceV1[] = [];
    const addIfMentioned = (entity: EntityReferenceV1, names: string[]) => {
      if (names.some((name) => name && name.length > 1 && lower.includes(String(name).toLowerCase()))) found.push(entity);
    };

    addIfMentioned({ entityId: `player:${campaign.id}`, label: campaign.sidebar.character?.name || campaign.name, kind: 'player' }, [campaign.name, campaign.sidebar.character?.name || '']);
    for (const entry of campaign.codexEntries || []) {
      const kind = entry.kind === 'item' || entry.kind === 'skill' || entry.kind === 'location' || entry.kind === 'status'
        ? entry.kind : 'codex';
      addIfMentioned({ entityId: entry.id, label: entry.name, kind }, [entry.name, ...(entry.aliases || [])]);
    }
    for (const mission of campaign.missions || []) {
      addIfMentioned({ entityId: mission.id, label: mission.title, kind: 'mission' }, [mission.title]);
    }
    for (const npc of campaign.npcs || []) {
      addIfMentioned({ entityId: npc.npcId, label: npc.npcName, kind: 'npc' }, [npc.npcName]);
    }
    return [...new Map(found.map((entity) => [entity.entityId, entity])).values()];
  }

  private guard(campaign: CampaignSnapshot, action: string, route: TurnRoute, references: EntityReferenceV1[]): CoordinatorResult | null {
    const text = String(action || '').toLowerCase();
    const outcomes = ['tôi bắn chết ngay', 'tôi tiêu diệt được', 'tôi đã hạ gục', 'tôi tìm thấy ngay', 'hắn đồng ý giúp tôi', 'tôi né được toàn bộ', 'tôi đánh bại'];
    const outcome = outcomes.find((phrase) => text.includes(phrase));
    if (outcome) return this.reject('IV-OUTCOME', `Người chơi tự tuyên bố kết quả chắc chắn ("${outcome}").`, 'Chỉ nêu nỗ lực hoặc ý định; kết quả do thế giới mô phỏng quyết định.');

    if (route === 'use_item') {
      const hasOwnedReference = references.some((reference) => reference.kind === 'item' || reference.kind === 'skill');
      const suspiciousAsset = ['súng lục', 'lựu đạn', 'kiếm ánh sáng', 'hộp cứu thương'].find((asset) => text.includes(asset));
      if (suspiciousAsset && !hasOwnedReference) {
        return this.reject('IV-UNRECORDED-ASSET', `Không có quyền sở hữu đã xác thực cho "${suspiciousAsset}".`, 'Chỉ sử dụng vật phẩm đã có trong Túi đồ hoặc đã được xác lập trong cảnh.');
      }
    }

    if (campaign.status === 'dead') return this.reject('IV-CAMPAIGN-CLOSED', 'Nhân vật đã tử vong.', 'Khôi phục checkpoint hợp lệ hoặc bắt đầu chiến dịch mới.');
    return null;
  }

  private buildRetrieval(
    campaign: CampaignSnapshot,
    request: TurnRequestV1,
    route: TurnRoute,
    referencedEntities: EntityReferenceV1[],
    protectedPredicates: NarrativeRetrievalBundleV1['queryPlan']['protectedPredicates'],
  ): NarrativeRetrievalBundleV1 {
    const codex = campaign.codexEntries || [];
    const toReference = (entry: { id: string; name: string }, kind: EntityReferenceV1['kind']): EntityReferenceV1 => ({ entityId: entry.id, label: entry.name, kind });
    const queryWords = new Set(String(request.actionText || '').toLowerCase().split(/[^\p{L}\p{N}_]+/u).filter((word) => word.length > 2));
    const episodicEvidence = (campaign.narratives || [])
      .map((entry) => ({ entry, score: [...queryWords].filter((word) => String(entry.narrative || '').toLowerCase().includes(word) || String(entry.playerAction || '').toLowerCase().includes(word)).length }))
      .filter(({ score }) => score > 0)
      .sort((a, b) => b.score - a.score || b.entry.eventSeq - a.entry.eventSeq)
      .slice(0, 3)
      .map(({ entry }) => ({ eventSeq: entry.eventSeq, summary: entry.narrativeSummary || entry.narrative.slice(0, 500) }));

    return {
      schemaVersion: 1,
      campaignId: campaign.id,
      baseEventSeq: campaign.eventSeq,
      queryPlan: { route, actionText: request.actionText, referencedEntities, protectedPredicates },
      authoritative: {
        scene: {
          locationLabel: campaign.sidebar.sceneContext?.locationLabel || 'Bối cảnh chưa xác định',
          timeLabel: campaign.sidebar.sceneContext?.timeLabel || 'Ngày 1 - 00:00',
        },
        inventory: codex.filter((entry) => entry.kind === 'item').map((entry) => toReference(entry, 'item')),
        skills: codex.filter((entry) => entry.kind === 'skill').map((entry) => toReference(entry, 'skill')),
        activeMissions: (campaign.missions || []).filter((mission) => mission.status === 'active').map((mission) => ({ entityId: mission.id, label: mission.title, kind: 'mission' })),
        visibleNpcs: (campaign.npcs || []).filter((npc) => npc.status !== 'deceased').map((npc) => ({ entityId: npc.npcId, label: npc.npcName, kind: 'npc' })),
      },
      episodicEvidence,
      exclusions: ['Vector retrieval is not enabled in Milestone B; only canonical state and deterministic episodic evidence are included.'],
    };
  }

  private reject(code: string, reason: string, correction: string): CoordinatorResult {
    return { kind: 'reject', code, reason, correction };
  }
}
