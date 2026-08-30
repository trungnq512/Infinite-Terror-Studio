import { CampaignSnapshot } from '../../types.js';

export type TurnRoute =
  | 'inspect'
  | 'move'
  | 'dialogue'
  | 'use_item'
  | 'use_skill'
  | 'combat'
  | 'rest'
  | 'mission'
  | 'needs_clarification';

export interface TurnRequestV1 {
  schemaVersion: 1;
  campaignId: string;
  expectedEventSeq: number;
  actionText: string;
  idempotencyKey: string;
}

export interface EntityReferenceV1 {
  entityId: string;
  label: string;
  kind: 'player' | 'npc' | 'item' | 'skill' | 'mission' | 'location' | 'status' | 'codex';
}

export interface NarrativeRetrievalBundleV1 {
  schemaVersion: 1;
  campaignId: string;
  baseEventSeq: number;
  queryPlan: {
    route: TurnRoute;
    actionText: string;
    referencedEntities: EntityReferenceV1[];
    protectedPredicates: Array<'owns' | 'can_use' | 'member_of_official_roster' | 'mission_active'>;
  };
  authoritative: {
    scene: { locationLabel: string; timeLabel: string };
    inventory: EntityReferenceV1[];
    skills: EntityReferenceV1[];
    activeMissions: EntityReferenceV1[];
    visibleNpcs: EntityReferenceV1[];
  };
  episodicEvidence: Array<{ eventSeq: number; summary: string }>;
  exclusions: string[];
}

export interface SchemaFailure {
  ok: false;
  code: 'FV-SCHEMA';
  message: string;
}

export interface SchemaSuccess<T> {
  ok: true;
  value: T;
}

export type SchemaResult<T> = SchemaSuccess<T> | SchemaFailure;

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

/** Runtime boundary validation; TypeScript interfaces alone cannot protect the turn endpoint. */
export function parseTurnRequestV1(value: unknown): SchemaResult<TurnRequestV1> {
  const input = asRecord(value);
  if (!input) return { ok: false, code: 'FV-SCHEMA', message: 'Turn request must be an object.' };

  const campaignId = typeof input.campaignId === 'string' ? input.campaignId.trim() : '';
  const actionText = typeof input.actionText === 'string' ? input.actionText.trim() : '';
  const idempotencyKey = typeof input.idempotencyKey === 'string' ? input.idempotencyKey.trim() : '';
  const expectedEventSeq = Number(input.expectedEventSeq);

  if (!campaignId) return { ok: false, code: 'FV-SCHEMA', message: 'campaignId is required.' };
  if (!actionText) return { ok: false, code: 'FV-SCHEMA', message: 'actionText is required.' };
  if (!idempotencyKey) return { ok: false, code: 'FV-SCHEMA', message: 'idempotencyKey is required.' };
  if (!Number.isInteger(expectedEventSeq) || expectedEventSeq < 0) {
    return { ok: false, code: 'FV-SCHEMA', message: 'expectedEventSeq must be a non-negative integer.' };
  }

  return {
    ok: true,
    value: { schemaVersion: 1, campaignId, expectedEventSeq, actionText, idempotencyKey },
  };
}

export function isCampaignSnapshot(value: unknown): value is CampaignSnapshot {
  const input = asRecord(value);
  return !!input
    && typeof input.id === 'string'
    && typeof input.name === 'string'
    && Number.isInteger(input.eventSeq)
    && Array.isArray(input.narratives)
    && Array.isArray(input.missions)
    && Array.isArray(input.codexEntries)
    && !!asRecord(input.sidebar);
}
