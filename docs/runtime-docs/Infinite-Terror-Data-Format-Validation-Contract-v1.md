# INFINITE TERROR — DATA FORMAT VALIDATION CONTRACT v1.0

> Trạng thái: **companion kỹ thuật, structural gate**. File này khóa hình dạng, version, checksum và liên kết tham chiếu của dữ liệu đi qua Host API/local persistence. Nó **không** phán lore, tính khả thi hành động, chất lượng văn xuôi hay chính sách nội dung. Những việc đó lần lượt thuộc `Turn Validation & Response QA Contract`, `Narrative Causality & Open-Scene Protocol` và `Narrative Enhancement Agent Contract`.
>
> **Patch v1.0.4 — 22/08/2026:** đồng bộ Entity/Fact/Knowledge source records, OfficialRoster/OperationalGroup/SceneAssociation và Vector Index Manifest vào Saved Campaign. State Patch có `memoryDelta` typed; format gate chặn suy capability/roster/NPC System knowledge từ prose hoặc derived retrieval.

## 1. Mục đích và thứ tự hiệu lực

Một turn có thể đúng về canon nhưng vẫn hỏng nếu một field bị sai tên, response bị cắt token, `eventSeq` lùi, checksum sai hoặc client nhận nửa State Patch. Contract này ngăn loại lỗi đó để narrative đang hiển thị và save cũ không bị ghi đè bởi dữ liệu không đáng tin.

Nó đi cùng bộ hiện hành:

1. `Canon Hợp Nhất v6.11` và `Unified System Prompt v2.14` — luật/runtime có quyền lực cao nhất.
2. `Local Story RAG Memory Contract v1.3` — persistence/retrieval story-only, typed source records, Vector Index derived và commit.
3. **Data Format Validation Contract v1.0** — hình dạng dữ liệu trước/sau mọi boundary.
4. `Turn Validation & Response QA Contract v1.3` — nghĩa của Character Seed/prompt/draft.
5. `Narrative Causality & Open-Scene Protocol v1.2` — cảnh và handoff.
6. `Narrative Enhancement Agent Contract v1.4` — prose cuối.
7. `Host Client Preferences & Execution Session Contract v1.0` + `Model Provider & Credential Contract v1.0` — hạ tầng UI/provider riêng ngoài story-data boundary; không phải prompt/lore và không định nghĩa field cho save/envelope này.

Format validator không có quyền sửa Canon, bổ sung fact thiếu, normalize câu chữ của người chơi, đổi reward hay hợp thức hóa State Patch. Một file có format đúng vẫn có thể bị semantic validator từ chối; ngược lại, một prompt hợp lý nhưng JSON hỏng vẫn phải dừng ở lỗi kỹ thuật.

## 2. Boundary bắt buộc

Chạy format gate ở các boundary sau:

| Boundary | Input | Khi fail | Tuyệt đối không được làm |
| --- | --- | --- | --- |
| Setup export/import | `CharacterSetupJson` | giữ form/campaign cũ, báo file setup lỗi | tự điền một phần field hoặc gọi initialize |
| Save export/import | `InfiniteTerrorSaveFile` | không ghi IndexedDB/không resume | rehydrate một phần hay tự bỏ event lỗi |
| RAG → Preflight Validator | current-state projection + `FocusedPreflightEvidenceBundle` | không verdict/simulation; giữ state/draft | gửi raw toàn RAG/history hoặc dùng evidence cross-campaign/stale sequence |
| Model → Host | source draft envelope, `StatePatch`, `OpenSceneHandoff`, `codexDelta`, sidebar snapshot | discard toàn draft, regenerate hoặc lỗi kỹ thuật | render narrative/commit patch nửa vời |
| Host → Angular | `InitializeCampaignResult`, `TurnResponse`, panel snapshot | giữ narrative/sidebar/draft như trước | nhìn prose để đoán success |
| Local read/migration | manifest, ledger, event log, checkpoint | load checkpoint hợp lệ gần nhất hoặc yêu cầu import lại | silently rewrite hay cập nhật schema trực tiếp |

Semantic validation chỉ chạy **sau** khi payload đã pass format. Khi semantic validation/QA pass và host tạo State Patch mới, payload đầu ra lại phải pass format trước transaction commit.

## 3. Chuẩn JSON và checksum

### 3.1. Quy tắc parse

- Encoding là UTF-8, JSON object/array tiêu chuẩn; không nhận trailing text, JSON5, comments, `NaN`, `Infinity` hoặc value không finite.
- Parser phải phát hiện và từ chối duplicate key ở mọi object. Không được nhận giá trị “key cuối thắng”.
- Text người chơi (`background`, action, narrative) được giữ nguyên Unicode/string sau parse; format gate không trim, dịch, rewrite, escape lại hoặc đánh giá nội dung text đó.
- Mọi object top-level phải có `format` và `schemaVersion` đúng loại file, trừ Context Envelope/internal State Patch dùng envelope schema đã định danh ở Mục 4.
- Chỉ nhận field đã công bố. Muốn forward-compatible phải đặt vào `extensions` với key namespace **thuộc story domain** như `vendor.storyFeature`; unknown field ngoài `extensions` là lỗi, không được im lặng bỏ qua. Namespace/field có nghĩa `ui`, `theme`, `settings`, `provider`, `model`, `credential`, `session`, `binding`, `host` hoặc technical audit bị cấm cả trong `extensions` và phải trả `FV-UNKNOWN-FIELD`.

### 3.2. Canonical JSON và checksum

Checksum dùng dạng:

```text
sha256:<lowercase-hex>
```

Giá trị hash là SHA-256 của UTF-8 bytes từ **canonical JSON** của root object sau khi bỏ field top-level `checksum`:

1. object key sắp xếp theo Unicode code point tăng dần;
2. array giữ nguyên thứ tự;
3. string giữ nguyên code point sau JSON parse; serializer dùng JSON escaping chuẩn, không pretty-print;
4. number chỉ nhận finite JSON number và serialize dạng JSON canonical; không nhận `-0` như một giá trị riêng;
5. boolean/null serialize chuẩn JSON.

Tất cả export/save và HTTP payload do host tạo đều phải dùng cùng hàm `canonicalizeForChecksum(payloadWithoutChecksum)`. Không checksum raw file bytes để một file valid chỉ đổi indentation cũng bị báo corrupt. Một internal model tool-call có thể chưa có checksum; host chỉ được tạo `hostChecksum` **sau** strict schema validation, rồi dùng object đã canonicalize ở boundary tiếp theo. Checksum không thay thế chữ ký hay mã hóa; nó chỉ phát hiện lệch/tamper accidental và mismatch giữa các payload do app quản lý.

## 4. Envelope tối thiểu theo loại dữ liệu

Schema chi tiết có thể được tạo bằng Zod/JSON Schema/TypeScript ở implementation, nhưng những field dưới đây là tối thiểu và strict.

### 4.1. Character Setup JSON

```ts
interface CharacterSetupJsonV1 {
  format: 'infinite-terror-character-setup';
  schemaVersion: 1;
  exportedAt: string;                 // ISO-8601
  appVersion: string;
  character: {
    name: string;
    age?: number;                     // integer 1..130 nếu có
    occupation?: string;
    background: string;
    humanTalents?: string;
    basicItems?: string;
    clothing: string;
  };
  preferences: {
    contentMode: 'safe' | 'mature_subject_to_policy';
    writingStyle: 'creative_free' | 'canon_strict';
    adultConfirmed?: boolean;
  };
  checksum: string;
  extensions?: Record<string, unknown>;
}
```

`age` và `occupation` là optional về **format**, vì host có thể tạo một chi tiết đời thường không tạo lợi thế khi Player Card được khởi tạo. Nếu người dùng nhập chúng thì kiểu/range phải đúng. Format pass không xác nhận rằng tuổi/nghề/background/tài lẻ/item hợp lệ về world; đó là semantic validation bắt buộc sau import/initialize.

Đây là **form-only file**: strict schema không cho `campaignId`, Campaign Seed đã validate, ledger, event, narrative, Mission Card, Codex, World Dossier, checkpoint hay state resume. Import đúng loại file chỉ điền Reactive Form; nó không gọi resume, không ghi RAG và không tạo campaign cho đến khi user bấm **Khởi tạo thế giới** rồi semantic validation pass.

### 4.2. Saved Campaign JSON

```ts
interface InfiniteTerrorSaveFileV1 {
  format: 'infinite-terror-save';
  schemaVersion: 1;
  exportedAt: string;
  appVersion: string;
  campaignSeed: CampaignSeedSnapshot; // seed đã validate lúc campaign được tạo; không mở lại form khởi tạo
  campaign: CampaignManifest;
  runtimeState: RuntimeStateSnapshot;
  entities: EntityRecordV1[];
  factAssertions: FactAssertionV1[];
  relationEdges: RelationEdgeV1[];
  knowledgeStates: KnowledgeStateV1[];
  officialRosters: OfficialRosterV1[];
  operationalGroups: OperationalGroupV1[];
  sceneAssociations: SceneAssociationV1[];
  missionCards: MissionCard[];
  events: RuntimeEvent[];
  narrativeEntries: NarrativeEntry[];
  sceneSummaries: SceneSummary[];
  openSceneHandoffs: OpenSceneHandoff[];
  worldDossiers: WorldDossier[];
  worldLineageRecords: WorldLineageRecord[];
  catalogEntries: CatalogEntry[];
  sidebarSnapshot?: SidebarSnapshot;
  statusSnapshot?: CharacterStatusSnapshot;
  inventorySnapshot?: InventoryPanelSnapshot;
  codexEntries: CodexEntry[];
  checkpoints: CampaignCheckpoint[];   // ít nhất checkpoint commit mới nhất
  vectorIndexManifest: VectorIndexManifestV1;
  vectorCache?: VectorCacheExportV1;   // derived-only; import có thể discard/rebuild
  pendingDraft?: { text: string; baseEventSeq: number; updatedAt: string };
  checksum: string;
  extensions?: Record<string, unknown>;
}
```

Các type `*V1` này dùng cùng semantic vocabulary với RAG Contract; TypeScript/Zod/JSON Schema triển khai phải định nghĩa chúng trong shared schema package, không để `unknown[]` làm mất structural gate. Tối thiểu:

```ts
type EntityOrigin = 'reincarnator' | 'film_native' | 'system_construct' | 'external_entity';
type EntityLifecycle = 'active' | 'dead' | 'archived';

interface EntityRecordV1 {
  entityId: string;
  campaignId: string;
  entityType: string;
  entityOrigin: EntityOrigin;
  systemVisibility: 'eligible' | 'none';
  aliases: string[];
  lifecycle: EntityLifecycle;
  worldLineageId?: string | null;
  sourceEventSeq: number;
}

interface FactAssertionV1 {
  factId: string;
  campaignId: string;
  subjectId: string;
  predicate: string;
  objectIdOrValue: unknown;
  factClass: 'world_fact' | 'observed_event' | 'official_roster_fact' | 'operational_group_fact' | 'scene_association' | 'capability_fact' | 'ownership_fact' | 'speech_claim' | 'belief' | 'rumor' | 'unresolved';
  authority: 'canon' | 'mission' | 'ledger' | 'event' | 'dossier' | 'catalog';
  knowledgeScope: string;
  validFromSeq: number;
  validToSeq?: number | null;
  status: 'active' | 'superseded' | 'archived' | 'retracted';
  sourceEventSeq: number;
  basisRef?: string;                   // grant/canon/dossier/event source for protected predicate
  supersedes?: string[];
}

interface RelationEdgeV1 { relationId: string; campaignId: string; subjectId: string; predicate: string; objectId: string; validFromSeq: number; validToSeq?: number | null; sourceEventSeq: number; }
interface KnowledgeStateV1 { knowledgeId: string; campaignId: string; knowerEntityId: string; factId: string; state: 'knows' | 'observed' | 'believes' | 'heard' | 'rumor'; sourceEventSeq: number; }
interface OfficialRosterV1 { rosterId: string; campaignId: string; teamId: string; members: OfficialRosterMemberV1[]; sourceEventSeq: number; }
interface OfficialRosterMemberV1 { entityId: string; membershipStatus: 'active' | 'transferred' | 'dead' | 'removed'; validFromSeq: number; validToSeq?: number | null; sourceEventSeq: number; }
interface OperationalGroupV1 { groupId: string; campaignId: string; parentTeamId: string; memberEntityIds: string[]; objective?: string; validFromSeq: number; validToSeq?: number | null; sourceEventSeq: number; }
interface SceneAssociationV1 { associationId: string; campaignId: string; subjectId: string; objectId: string; relationType: string; validFromSeq: number; validToSeq?: number | null; sourceEventSeq: number; }
interface VectorIndexManifestV1 { format: 'it-vector-index-manifest'; schemaVersion: 1; campaignId: string; embeddingFingerprint: string; dimension: number; indexVersion: string; sourceRecordHash: string; chunks: Array<{ chunkId: string; sourceId: string; sourceHash: string }>; }
interface VectorCacheExportV1 { manifestHash: string; chunks?: Array<{ chunkId: string; vector: string }>; indexBlob?: string; }
```

`Saved Campaign JSON` là **full campaign-RAG source snapshot**, không phải bản tóm tắt hay chỉ một màn UI. Nó mang Player/Campaign Seed đã validate, toàn bộ state/Entity/Fact/Relation/Knowledge/Roster/Group/Association, mission/event/narrative/scene/world/catalog/Codex/checkpoint cần để retrieval và continuity tiếp tục y nguyên. `sidebar/status/inventory` là projection hữu ích để UI mở lại đúng state công khai; `pendingDraft` giữ action chưa gửi.

Embedding/vector index, search cache và canonical chunks tĩnh có thể được rebuild, nên không bắt buộc export byte-for-byte. `vectorIndexManifest` là bắt buộc để xác định source/fingerprint/version đã dùng; `vectorCache` chỉ là optional derived acceleration và không có quyền lực state. Nhưng mọi fact campaign-specific mà chúng index phải có trong các record source trên; Canon/Master chỉ được rebuild từ đúng version/hash ghi trong manifest. Nếu source runtime không khớp thì import phải block/migrate, không được dùng source khác để tạo “một câu chuyện gần giống”.

Saved Campaign JSON không có theme/UI setting, Provider Profile, provider/model preference, execution binding/session, credential/API key, raw provider request/response, receipt hay technical audit. Những object đó không có schema trong contract này; nếu xuất hiện, strict parser phải từ chối như field ngoài schema thay vì cố bỏ đi hoặc export tiếp.

Required cross-references:

- manifest `campaignId` equals every campaign-scoped record;
- `campaignSeed` là seed đã validate của đúng `campaignId`; import không chạy nó như Character Setup mới và không được tạo player/world lần hai;
- `lastEventSeq` is a non-negative integer and equals the latest committed event/narrative/state sequence; it cannot be lower than a referenced sequence;
- events are strictly increasing, no duplicate `eventSeq`; a gap is allowed only when the documented runtime reserves a sequence, never when the export invents/reorders history;
- Mission Card, World Dossier/Lineage, Catalog Entry, Codex entry, checkpoint, panel snapshot và handoff phải mang `campaignId`/`sourceEventSeq` hợp lệ; entry không được tham chiếu world/mission/event không xuất hiện trong cùng save;
- mọi `EntityRecordV1`, Fact/Relation/Knowledge/Roster/Group/Association phải thuộc cùng `campaignId`; mọi ID tham chiếu phải tồn tại trong snapshot và mọi `sourceEventSeq` phải là event đã commit hoặc một source record seed hợp lệ;
- `film_native` bắt buộc có `systemVisibility: 'none'`, không thể là `OfficialRosterMemberV1` và KnowledgeState của họ không được tham chiếu System/Mission/Reward/Runtime-only fact; một lỗi như vậy là `FV-CROSS-REF`, không phải dữ liệu có thể “lọc sau”;
- OfficialRoster chỉ nhận entity `reincarnator`/`system_construct` có `systemVisibility: 'eligible'`; OperationalGroup/SceneAssociation không được đổi `teamId`, `membershipStatus`, roster count hay reward eligibility; một mutation roster phải có event/record nguồn rõ;
- `can_use`, `owns`, `member_of` hoặc quyền protected khác phải là FactAssertion active của **đúng subjectId**, đúng temporal scope và `basisRef`/authority phù hợp. `speech_claim`, `belief`, `rumor`, Codex, narrative hay vector hit không thể thỏa điều kiện này;
- `vectorIndexManifest.campaignId`/`sourceRecordHash`/chunk `sourceId` phải đối chiếu source snapshot; cache vector mismatch được discard/rebuild, không được dùng như evidence để sửa state;
- `campaign.canon`/`masterPrompt` hash-version phải khớp runtime bundle hoặc một migration được host xác nhận; không match thì không được rehydrate/retrieve tiếp;
- `pendingDraft.baseEventSeq <= manifest.lastEventSeq`; pending draft is not a gameplay event;
- all `sourceEventSeq`, panel `eventSeq`, Codex event refs and handoff event refs must reference a committed sequence no later than `lastEventSeq`;
- terminal statuses `dead` and `won` cannot accept a new normal `TurnResponse` after the terminal event; `resurrection_intermission` cannot accept normal player action and only accepts a valid Resurrection Continuity Packet/result.

### 4.3. Runtime Context, State Patch và response

Internal payloads must carry enough identity to detect stale/cross-campaign writes:

```ts
interface RuntimeEnvelopeHeader {
  format: 'it-runtime-envelope';
  schemaVersion: 1;
  campaignId: string;
  baseEventSeq: number;
  canonVersion: string;
  canonSha256: string;
  masterVersion: string;
  masterSha256: string;
  checksum?: string; // host bắt buộc thêm trước persistence/HTTP boundary
}

interface FocusedPreflightEvidenceBundleHeader {
  format: 'it-preflight-evidence';
  schemaVersion: 1;
  campaignId: string;
  baseEventSeq: number;
  queryPlan: {
    anchors: string[];
    actorEntityIds: string[];
    protectedPredicates: string[];
  };
  currentStateProjection: unknown; // compact authoritative fields relevant to validation
  authoritativeFactGuard: FactAssertionV1[];
  officialRosterProjection: Array<{
    teamId: string;
    activeCount: number;
    deadCount: number;
    transferredCount: number;
    relevantMemberIds: string[];
  }>;
  operationalGroupsAndSceneAssociations: Array<OperationalGroupV1 | SceneAssociationV1>;
  knowledgeBoundaries: Array<{ entityId: string; allowedKnowledgeScopes: string[] }>;
  evidence: Array<{
    ref: string;
    sourceType: 'canon' | 'mission' | 'ledger' | 'event' | 'summary' | 'handoff' | 'world' | 'catalog' | 'codex' | 'entity' | 'fact' | 'relation' | 'knowledge' | 'official_roster' | 'operational_group' | 'scene_association';
    sourceEventSeq?: number;
    selectionReason: string;
    textOrProjection: unknown;
  }>;
  retrievalCoverage: 'sufficient' | 'expanded' | 'conflict';
  checksum?: string;
}

interface StatePatchHeader {
  format: 'it-state-patch';
  schemaVersion: 1;
  campaignId: string;
  baseEventSeq: number;
  canonVersion: string;
  canonSha256: string;
  masterVersion: string;
  masterSha256: string;
  newEvents: unknown[];
  ledgerPatch: unknown[];
  missionChanges: unknown[];
  memoryDelta: MemorySourceDeltaV1;
  openSceneHandoff: OpenSceneHandoff;
  codexDelta: CodexDelta;
  summaryCandidate?: string;
  requiresOocResolution: boolean;
  checksum?: string; // host bắt buộc thêm trước persistence/HTTP boundary
}

interface SystemRosterMutationV1 {
  mutationId: string;
  type: 'recruit' | 'transfer' | 'death' | 'remove';
  entityId: string;
  teamId: string;
  previousTeamId?: string;
  sourceEventSeq: number;
}

interface MemorySourceDeltaV1 {
  entities: { upsert: EntityRecordV1[]; archiveIds: string[] };
  facts: { upsert: FactAssertionV1[]; close: Array<{ factId: string; validToSeq: number; sourceEventSeq: number }> };
  relations: { upsert: RelationEdgeV1[]; closeIds: string[] };
  knowledge: { upsert: KnowledgeStateV1[]; closeIds: string[] };
  officialRosterMutations: SystemRosterMutationV1[];
  operationalGroups: { upsert: OperationalGroupV1[]; closeIds: string[] };
  sceneAssociations: { upsert: SceneAssociationV1[]; closeIds: string[] };
}
```

`StatePatch` must have one `baseEventSeq` matching the loaded ledger and all generated events must be `> baseEventSeq`, distinct and sorted. `OpenSceneHandoff`, `memoryDelta` and every `codexDelta` entry must cite valid `sourceEventSeq`; a delta cannot cite a future/unknown event except a new event in the same sorted patch. An internal model patch may omit `checksum`, but host must canonicalize/attach and validate it before it is persisted or crosses Host API. A no-change turn must carry explicit empty `codexDelta` **and** empty arrays in `memoryDelta`; client must not parse narrative to compensate.

`FocusedPreflightEvidenceBundle` được tạo nội bộ từ current RAG state, trước semantic validator và trước model call. `queryPlan` + `authoritativeFactGuard` phải được dựng **trước** semantic/vector retrieval đối với protected predicates. Nó chỉ chứa baseline + evidence đã chọn; `evidence` không được là raw toàn bộ Event Log, narrative history, Codex hay RAG database. `officialRosterProjection` chỉ là projection; OperationalGroup/SceneAssociation không được serialize như roster. Mọi `campaignId`, `baseEventSeq` và `sourceEventSeq` phải thuộc đúng state hiện hành; nếu thiếu/cross-campaign/stale, đây là technical failure chứ không được để validator phán `PROMPT KHÔNG HỢP LỆ` từ evidence lỗi.

`InitializeCampaignResult` and `TurnResponse` must have `format: 'infinite-terror-host-response'` + `schemaVersion: 1`. A successful turn additionally has `kind: 'success'`, `campaignId`, `committedEventSeq`, committed narrative, `SidebarSnapshot`, `OpenSceneHandoff`, `codexDelta` (possibly empty), `committedMemoryDelta: MemorySourceDeltaV1` and a response checksum when crossing trust boundaries. Initialize/import success returns a validated full source snapshot or the same data through an explicit `storySnapshot` field; client không được dựng typed records từ prose. `statusSnapshot`/`inventorySnapshot` can be omitted only if unchanged/not requested; the sidebar attributes/assets cannot be omitted from a success response.

### 4.4. Sidebar/assets structural minimum

```ts
type AttributeKey =
  | 'intelligence'
  | 'mentalForce'
  | 'neuralReflex'
  | 'muscleStrength'
  | 'cellVitality'
  | 'immunity';
type SidePlotRank = 'F' | 'D' | 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS';

interface SidebarSnapshotFormatV1 {
  eventSeq: number;
  character: { name: string; publicIdentity?: string };
  attributes: Record<AttributeKey, unknown>; // exact six keys, presentation validated by UI schema
  assets: {
    rewardPoints: number;                    // finite integer >= 0
    sidePlotDetails: Record<SidePlotRank, number>; // exact eight ranks, finite integers >= 0
    lastUpdatedEventSeq: number;
  };
  skillsSummary: unknown;
  statusSummary: unknown;
  inventorySummary: unknown;
  codexSummary: unknown;
}
```

`sidebarSnapshot.eventSeq`, `assets.lastUpdatedEventSeq` and response `committedEventSeq` must all equal the committed sequence for a normal success. If no gameplay fact changed, a Host may return the same values only when `committedEventSeq` itself did not advance; it may not advance a turn while leaving stale asset/attribute fields undefined.

### 4.5. Host API request envelopes

The story-facing Angular/BFF contract uses strict request markers too: `infinite-terror-initialize-request`, `infinite-terror-turn-request`, `infinite-terror-panel-refresh-request` and `infinite-terror-import-request`, each with `schemaVersion: 1`. Their detailed fields are defined by the Angular Host Build Spec. Provider/settings endpoints are deliberately outside this contract and use the Host Client/Provider contracts. Requests must pass structural parsing before any semantic validator/API logic; idempotency keys are not a substitute for schema/sequence validation. A request checksum is optional when HTTPS/session integrity already protects the live request, but every exported/imported story file and success response that is saved must carry canonical checksum.

## 5. Validation order and atomicity

Use this fixed order:

```text
parse strict JSON
→ reject duplicate/non-finite/unknown fields
→ validate format + schemaVersion + enum/range types
→ canonical checksum verification (when supplied, persisted or crossing HTTP; host attaches one after an internal model patch has passed structural checks)
→ cross-reference + event-sequence validation
→ semantic/preflight or response QA
→ preview/explicit confirmation when importing
→ one atomic commit
```

For model output, token cut-off, a second JSON block, schema mismatch, a missing `codexDelta`/`memoryDelta`, an invalid `SidebarSnapshot`, a checksum mismatch or an event sequence conflict means **technical failure**, not `PROMPT KHÔNG HỢP LỆ`. The UI keeps the current narrative/state and the action draft intact. It may ask runtime to regenerate from the same committed Context Envelope; it must not repair a value locally and commit it.

For setup imports, a successful structural parse fills the form only. Pressing **Khởi tạo thế giới** still runs semantic seed validation. A profile such as “I am Spider-Man” passes string format but must subsequently be `INVALID / IV-EXTERNAL-IDENTITY`; format validator must not falsely present it as a valid character.

## 6. Error taxonomy

Return machine-readable format errors, with a short safe public message. Do not dump internal payloads, raw hidden state or schema stack traces.

| Code | Meaning |
| --- | --- |
| `FV-PARSE` | not strict JSON / trailing content |
| `FV-DUPLICATE-KEY` | duplicate object key |
| `FV-NONFINITE` | non-finite or unsupported numeric value |
| `FV-FORMAT` | wrong/missing `format` |
| `FV-VERSION` | unsupported `schemaVersion` or contract compatibility |
| `FV-SCHEMA` | missing field/wrong type/invalid enum/range |
| `FV-UNKNOWN-FIELD` | unapproved field outside namespaced `extensions` |
| `FV-CHECKSUM` | canonical SHA-256 mismatch |
| `FV-SEQUENCE` | stale, duplicated, future or out-of-order event sequence |
| `FV-CROSS-REF` | campaign/event/source reference mismatch |
| `FV-TERMINAL-STATE` | normal turn attempted after `dead`/`won` |
| `FV-INTERMISSION-LOCK` | normal player action/turn sent while `resurrection_intermission` is active |

`FV-*` never means the player wrote an impossible action. The latter keeps `IV-*`/`PROMPT KHÔNG HỢP LỆ` from the semantic validator.

## 7. Required fixtures

Implementation must test at least:

| # | Fixture | Expected result |
| --- | --- | --- |
| 1 | Valid Character Setup with missing age/occupation | format pass; Host may later create mundane detail |
| 2 | Setup has `age: "29"` or age 0 | `FV-SCHEMA`; form unchanged |
| 3 | Setup text says Spider-Man but JSON structure is valid | format pass, then semantic `IV-EXTERNAL-IDENTITY` on initialize |
| 4 | Save with duplicate JSON key or trailing prose | `FV-DUPLICATE-KEY`/`FV-PARSE`; no IndexedDB write |
| 5 | Save pretty-printed differently but canonical object same | checksum pass |
| 6 | Save field altered after export | `FV-CHECKSUM`; no partial restore |
| 7 | Unknown top-level field without `extensions` | `FV-UNKNOWN-FIELD` |
| 8 | Event sequence 19 after 20 or two events both 20 | `FV-SEQUENCE` |
| 9 | Codex entry/source panel cites event 99 while manifest is 41 | `FV-CROSS-REF` |
| 10 | Success turn lacks sidebar assets or `codexDelta` | `FV-SCHEMA`; narrative/sidebar/draft unchanged |
| 11 | State Patch base sequence is stale | `FV-SEQUENCE`; regenerate/reload, no commit |
| 12 | Normal action submitted after campaign `won` | `FV-TERMINAL-STATE`; no runtime simulation |
| 13 | Normal action submitted while `resurrection_intermission` is persisted | `FV-INTERMISSION-LOCK`; only packet/resume path is allowed |
| 14 | `Character Setup JSON` đưa vào luồng Nhập Saved JSON | `FV-FORMAT`; không ghi bất kỳ RAG record nào |
| 15 | `Saved Campaign JSON` đưa vào nút Nhập JSON ở form tạo nhân vật | `FV-FORMAT`; form hiện tại không đổi |
| 16 | Save thiếu `campaignSeed`, Mission Card, World Dossier, Catalog/Codex hoặc checkpoint required | `FV-SCHEMA`; không import dạng “best effort” |
| 17 | Save có Codex/World/Mission tham chiếu event hoặc world không nằm cùng snapshot | `FV-CROSS-REF`; không rehydrate một phần |
| 18 | Import full save có index cache cũ nhưng source records/hashes hợp lệ | rebuild derived index từ records; narrative/state tiếp tục từ imported `lastEventSeq`, không gọi initialize |
| 19 | Focused preflight bundle lẫn event của campaign khác hoặc `sourceEventSeq` ở tương lai | `FV-CROSS-REF`/`FV-SEQUENCE`; không verdict/simulation |
| 20 | Focused preflight bundle chứa raw toàn Event Log/Codex thay vì selection array | `FV-SCHEMA`; host rebuild evidence theo retrieval budget |
| 21 | Save thiếu `entities`, fact/knowledge/roster/group/association hoặc `vectorIndexManifest` | `FV-SCHEMA`; không import best-effort |
| 22 | Entity `film_native` nằm trong `OfficialRoster` hoặc có `systemVisibility: 'eligible'` | `FV-CROSS-REF`; không tự “lọc NPC” rồi resume |
| 23 | OperationalGroup Alpha/Bravo đổi Team ID/count hoặc membership của OfficialRoster | `FV-CROSS-REF`; group tạm không có quyền mutation roster |
| 24 | Fact `can_use(B, SkillA)` chỉ có speech claim “A nói với B”/vector hit, không có fact active đúng subject/basis | `FV-CROSS-REF`; không tạo capability cho B |
| 25 | State Patch thiếu `memoryDelta`, hoặc delta đã có sourceEventSeq không tồn tại | `FV-SCHEMA`/`FV-CROSS-REF`; không commit narrative/sidebar |
| 26 | Vector cache khác `sourceRecordHash` nhưng source snapshot hợp lệ | bỏ cache, rebuild index; không đổi state/source fact |
| 27 | BFF response `success` thiếu `committedMemoryDelta` | `FV-SCHEMA`; browser không tự compile prose để persist |

## 8. Implementation notes for the Angular/BFF boundary

- Use one shared schema package or generate TypeScript types + JSON Schema from the same source. Types alone do not validate runtime JSON.
- Verify server responses in the BFF **and again** in the browser before IndexedDB transaction; browser validation protects local persistence and error UX, server validation protects gameplay state.
- Put checksum creation/verification in a small deterministic shared library, with test vectors. Do not hand-roll a different client/server serializer.
- Keep validation errors separate from public narrative. The only UI update on `FV-*` is an error modal/toast; do not append the malformed prose.
- Migration is explicit: a v1 file can only be transformed after format passes for v1 and user/host chooses an audited migration. Never label unrecognized bytes as “best effort v1”.

## 9. Completion criteria

This contract is implemented correctly only when a malformed, truncated, stale, cross-campaign or checksum-invalid **story payload** cannot alter any committed campaign state; Character Setup cannot resume a campaign and Saved Campaign cannot silently become a new setup form; a valid Saved Campaign contains all campaign-specific RAG source records plus Vector Index Manifest needed to rebuild retrieval and continue at the same `lastEventSeq`; protected capability/ownership/roster/NPC-knowledge facts are exact-subject, typed and temporal rather than prose/vector inference; a structurally valid but lore-invalid request still reaches the semantic validator; a successful UI turn always has a complete, sequence-consistent snapshot for narrative, six attributes, assets, Codex projection and committed memory delta; and no web/UI/provider/session object can enter story save, RAG envelope, State Patch or narrative response through this schema.
