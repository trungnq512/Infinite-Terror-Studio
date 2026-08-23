# INFINITE TERROR — LOCAL STORY RAG MEMORY CONTRACT v1.3

> Trạng thái: **companion kỹ thuật, local-first**. File này quy định cách một app/host lưu, truy xuất và bơm bộ nhớ cho campaign Infinite Terror. Nó **không** là prompt runtime đồng cấp và không thay thế `Canon Hợp Nhất v6.11` hay `Unified System Prompt v2.14`.
>
> **Patch v1.3.6 — 22/08/2026:** đồng bộ cross-contract: `memoryDelta` typed là input Memory Compiler trong atomic commit; Saved Campaign/Context Envelope/response dùng cùng Entity–Fact–Roster schema và Canon v6.11. Vector Index vẫn derived-only.
>
> Mục tiêu: một campaign có thể đóng/mở lại mà vẫn giữ đúng world state, Mission Card, quan hệ, hậu quả và luật đã khóa; AI nhận được đúng phần ký ức cần thiết ở mỗi lượt thay vì dựa vào lịch sử chat dài hoặc trí nhớ mơ hồ.

## 1. Phạm vi và giới hạn thật

Một file Markdown không tự làm một AI bất kỳ đọc/ghi Local Storage. Nó là **hợp đồng tích hợp** cho ứng dụng gọi AI.

- Với app web/desktop có host riêng: host đọc **story memory** cục bộ, tạo Context Envelope, đưa nó cho Runtime Host đã được cấu hình sẵn ở lớp ngoài RAG, rồi lưu State Patch sau lượt.
- Với AI có API/tool calling: host nên cung cấp công cụ `load_runtime_context` và `commit_runtime_patch`.
- Với giao diện chat thuần không cho AI truy cập storage hoặc tool: không có persistence tự động. Chỉ có thể xuất/nhập Context Envelope thủ công.
- Bộ nhớ local giúp **nhớ state và truy xuất luật đúng hơn**; nó không bảo đảm một model yếu sẽ tuân thủ prompt tuyệt đối. Hai file runtime vẫn phải được đưa vào mỗi request theo thứ tự ưu tiên dưới đây.
- Cách chọn model, profile, credential và session thực thi thuộc lớp host riêng; chúng không được append như prompt/lore thứ ba và không làm thay đổi thứ tự quyền lực Canon/Master.

**RAG này chỉ sở hữu dữ liệu truyện:** Character/Team/World State, Mission Card, action hoặc draft hành động, narrative đã commit, event, scene, timer, NPC/quan hệ, item/reward, knowledge/Codex, world dossier, canon retrieval và checkpoint cần để lượt sau liền mạch, không nhớ sai.

**RAG này không sở hữu và không được index** theme, font/UI preference, route, con trỏ campaign đang mở, Provider Profile, model/provider setting, execution binding, API key/credential/vault, browser/device session hoặc technical audit. Những dữ liệu đó không được có mặt trong RAG store, Campaign Manifest, Runtime Context Envelope, State Patch, Event Log, Codex, Character Setup JSON hay Saved Campaign JSON.

Không dùng bảy file legacy làm corpus runtime. Chúng chỉ là tư liệu tham chiếu ngoài luồng khi người vận hành chủ động cần đối chiếu; không được tự retrieval rồi ghi đè Canon.

## 2. Thứ tự hiệu lực khi host dựng prompt

Host phải tạo request theo đúng thứ tự logic này:

1. **Unified System Prompt v2.14** — controller runtime, luôn có mặt.
2. **Canon Hợp Nhất v6.11** — full text nếu context cho phép; nếu không, luôn ghim các chunk luật cứng và retrieval thêm các chunk Canon liên quan.
3. **Context Envelope hiện hành** — Campaign Seed, Mission Card, Runtime State Ledger, state world/team/NPC, timer đang chạy và Open-Scene Handoff hiện hành.
4. **Canon chunks truy xuất theo lượt** — chỉ lấy từ Canon Hợp Nhất đã băm phiên bản.
5. **Tóm tắt scene gần đây + sự kiện lịch sử liên quan**.
6. Tin nhắn mới nhất của người chơi.

Thứ tự quyền lực không đổi: Canon/định nghĩa mới hơn → luật chuyên biệt → Mission Card đã công bố → continuity + state đã ghi → luật tổng quát → Master Prompt → ví dụ/văn phong. Một mẩu ký ức cũ, raw chat log hay kết quả retrieval không được quyền sửa luật hoặc retcon state đã khóa.

## 3. Story-memory storage

### 3.1. Ranh giới physical storage

Contract này quy định **record truyện**, không ép ứng dụng phải dùng một loại database. Với web/local host, IndexedDB hoặc một local database là lựa chọn khuyến nghị cho Event Log, snapshots, summaries, Entity/Fact Store và Vector metadata. `localStorage` chỉ có thể là cache nhỏ, disposable, theo namespace **story-only**; không dùng `localStorage` để chứa embedding/vector hoặc raw campaign. Vector index nhị phân cục bộ có thể nằm ở OPFS hoặc `ArrayBuffer` trong IndexedDB. Tất cả key/stores của RAG phải tách namespace với Host Client Preferences & Execution Session.

Ví dụ cache RAG nhỏ hợp lệ (nếu implementation thực sự cần):

```text
it.story-rag.v1.campaign.<campaignId>.snapshot
it.story-rag.v1.campaign.<campaignId>.lastCheckpoint
```

Không tạo `settings`, `activeCampaignId`, `theme`, `activeProfileId`, Provider Profile hoặc execution binding trong namespace RAG.

### 3.2. Logical story stores

Trong IndexedDB/local database, dùng các store logic sau:

```text
campaigns       // metadata + Campaign Seed
campaignSeeds   // Player/Character Seed đã validate; khác Character Setup form JSON
runtimeState    // ledger mới nhất theo campaignId
entities        // Entity Registry: ID, origin, alias, scope, lifecycle
factAssertions  // fact typed + authority + temporal validity; nguồn sự thật cùng Ledger
relationEdges   // edge typed giữa entities, không suy từ semantic similarity
knowledgeStates // observed/known/believed/rumor theo actor; khác world truth
officialRosters // roster Tiểu đội Luân hồi có quyền lực
operationalGroups // tổ Alpha/Bravo/task group tạm thời; không thay roster
sceneAssociations // NPC đồng hành/liên minh/hộ tống... theo scene/world
missionCards    // card đã công bố, versioned
events          // append-only event log
summaries       // scene / arc summaries
narrativeEntries // prose đã commit theo event/scene
openSceneHandoffs // điểm nối cảnh đã validate
pendingInputs   // action/draft người chơi chưa gửi hoặc retry-safe
canonChunks     // chỉ chunk từ Canon Hợp Nhất v6.11
worldDossiers   // bootstrap canon có provenance theo World Lineage
worldLineageRecords // chronology/divergence đã commit giữa sequel/prequel
catalogEntries  // kết quả Catalog Research có nguồn/continuity
codexEntries    // projection fact đã công bố/được nhân vật biết
vectorChunks    // nội dung embedding được + metadata scope/provenance/temporal
vectorIndexes   // local ANN/HNSW or equivalent; derived, rebuildable, never authority
indexes         // tag, keyword, exact-ID/alias lookup and other derived indexes
checkpoints     // checkpoint/version migration của campaign
```

Không nhét toàn bộ raw chat history vào một key duy nhất. Nó khó kiểm tra, dễ vượt quota và khiến model nhặt nhầm chi tiết đã lỗi thời. `entities`, `factAssertions`, `relationEdges`, roster/group/association và Event Log là source records; `vectorChunks`, embedding và ANN index chỉ là derived retrieval material, không được tự tạo lore, sửa owner, đổi quan hệ hoặc ghi đè source records.

### 3.3. Entity Registry, Fact Store và Knowledge Firewall

RAG không được coi một đoạn prose có từ “đội”, “biết”, “có”, “dùng được” hay hai entity cùng xuất hiện là một thay đổi state. Mọi entity có ID ổn định, mọi fact có predicate typed và mọi relationship phải có source event/authority.

```json
{
  "entityId": "character:campaign-01:trung",
  "entityType": "person|skill|item|location|faction|group|world",
  "entityOrigin": "reincarnator|film_native|system_construct|external_entity",
  "campaignId": "...",
  "worldLineageId": "...|null",
  "aliases": ["Trung", "anh Trung"],
  "lifecycle": "active|dead|archived",
  "systemVisibility": "eligible|none"
}
```

`film_native` có `systemVisibility: none` cố định. NPC phim không nhận thông báo, không có knowledge fact về Chủ Thần, không có System Registry/roster entry và không được mô phỏng như đang biết hoặc tương tác với Chủ Thần. NPC vẫn có thể quan sát hậu quả vật lý trong world và phản ứng theo tri thức bản địa, nhưng không được bơm System fact vào lời nói/suy nghĩ/hành vi của họ.

Mỗi `FactAssertion` tối thiểu có:

```json
{
  "factId": "fact:...",
  "subjectId": "character:campaign-01:a",
  "predicate": "can_use|owns|member_of|travels_with|said|heard|believes|...",
  "objectIdOrValue": "skill:campaign-01:skill-a",
  "factClass": "world_fact|observed_event|official_roster_fact|operational_group_fact|scene_association|capability_fact|ownership_fact|speech_claim|belief|rumor|unresolved",
  "authority": "canon|mission|ledger|event|dossier|catalog",
  "knowledgeScope": "runtime_only|reincarnator_only|world_public|player_character|npc:<entityId>",
  "validFromSeq": 41,
  "validToSeq": null,
  "status": "active|superseded|archived|retracted",
  "sourceEventSeq": 41,
  "supersedes": ["fact:..."]
}
```

`speech_claim` chỉ xác nhận rằng một actor đã nói điều đó; `belief` chỉ xác nhận actor có thể tin điều đó; `rumor`/`unresolved` không phải world truth. Chúng không được tự nâng thành `capability_fact`, `ownership_fact`, mission completion, roster member hoặc fact có quyền lực cao hơn khi chưa có evidence/State Patch hợp lệ.

Knowledge Firewall áp dụng theo từng entity. Host duy trì `knowledgeStates` riêng cho người chơi/nhân vật người chơi/NPC khi cần; một fact ở `runtime_only` hoặc `reincarnator_only` không được dùng để sinh dialogue, thought hoặc decision cho NPC `film_native`. Codex chỉ là projection của scope mà người chơi có quyền biết, không thay thế `knowledgeStates` hoặc world truth.

### 3.4. Tiểu đội chính thức, tổ hành động và NPC đồng hành

Từ `team` trong prose không có quyền tự tạo membership. Host dùng ba cấu trúc khác nhau:

| Cấu trúc | Ý nghĩa | Có đổi roster chính thức? |
| --- | --- | --- |
| `OfficialRoster` | Tiểu đội Luân hồi được Chủ Thần ghi nhận | Có; chỉ qua `SystemRosterMutation` hợp lệ |
| `OperationalGroup` | tổ Alpha/Bravo, nhóm trinh sát/hộ tống trong một hoạt động | Không; chỉ là assignment theo thời điểm |
| `SceneAssociation` | NPC đồng hành, liên minh, tù binh, người dẫn đường, kẻ được bảo vệ... | Không; không có bất kỳ system membership nào |

`OfficialRosterMember` cần `entityOrigin` có `systemVisibility: eligible`, `teamId`, `membershipStatus: active|transferred|dead|removed`, `validFromSeq`, `validToSeq` và `sourceEventSeq` là event tuyển/đổi đội/hợp lệ. `film_native` không bao giờ được tạo edge `member_of` tới OfficialRoster; một NPC đi cùng nhóm, được gọi là “đội” trong narrative, hoặc cùng chiến đấu chỉ tạo `SceneAssociation`.

`OperationalGroup` luôn mang `parentTeamId`, mục tiêu, khu vực, member assignment, `validFromSeq`, điều kiện kết thúc và source event. Chia A/B đi hai hướng chỉ tạo/cập nhật hai `OperationalGroup`; không được đóng, chuyển hay tạo lại OfficialRoster. Team chỉ đổi khi có `SystemRosterMutation` rõ ràng như tuyển chính thức, đổi đội hợp lệ, chết/xóa hoặc rời đội theo luật đã chốt.

Khi action dùng từ “đội”, resolver phải phân loại intent trước khi retrieval:

1. reward, phạt, roster, đội trưởng, đổi đội, Thành viên Luân hồi, Không gian Chủ Thần → `OfficialRoster`;
2. ai đang ở đây, ai đi cùng, chia hướng, giao chiến hiện tại → `OperationalGroup` + `SceneAssociation`;
3. nếu cả hai nghĩa đều hợp lý và sẽ đổi outcome, trả `NEEDS_CLARIFICATION`, không đoán theo semantic similarity hoặc cách narration đã dùng từ “đội”.

### 3.5. Roster lớn và projection theo lượt

Chủ Thần có thể tuyển thêm người luân hồi; mỗi lần tuyển hợp lệ phải tạo individual Entity + OfficialRosterMember + event + `sourceEventSeq`. Không cho phép summary thay thế registry hoặc làm mất một người vì roster đông.

Mỗi turn chỉ dựng `OfficialRosterProjection` gọn cho context:

```text
teamId / tổng số active / chết / transferred
members có mặt trong scene
OperationalGroup đang liên quan và mục tiêu của chúng
thành viên vừa đổi state hoặc được action/mission nhắc tới
aggregate có chứng cứ cho phần còn lại
```

Tên/profile đầy đủ của thành viên ở xa chỉ retrieve khi action, mission, timer, relation hoặc exact alias nhắc tới họ. Projection phải bảo toàn count: tổng member theo status trong projection/audit khớp `OfficialRoster`; không được biến “không nạp vào context” thành “không tồn tại”.

### 3.6. Memory Compiler và quyền ghi nhớ

Memory Compiler source phase chạy **sau** State Patch/source draft đã qua Format Gate, semantic/Response QA và Final Fidelity QA, nhưng **bên trong cùng transaction `commitAtomically(...)`** trước khi transaction hoàn tất. Input của nó là `memoryDelta` typed đã format-validate + `newEvents`/ledger patch, không phải prose. Nó mới được:

1. append Event Log;
2. upsert/supersede FactAssertion và RelationEdge;
3. cập nhật registry, roster/group/association, knowledge scope, summary và Codex delta;
4. sinh/refresh `vectorChunks` từ source record đã commit;
5. đánh dấu derived keyword/vector/ANN index cần refresh.

Sau transaction, derived phase có thể tạo/rebuild keyword/vector/ANN index từ source record đã commit. Player input, raw chat, draft fail, retry, prose chưa commit, model self-claim, embedding hoặc vector hit không có quyền ghi Fact Store. Một extractor AI chỉ được đề xuất candidate; host phải kiểm predicate/authority/invariant rồi mới commit. Không có rule text-to-fact kiểu “B nói về Skill A” → “B có Skill A”.

## 4. Dữ liệu phải được nhớ

### 4.1. Campaign manifest

```json
{
  "schemaVersion": "it-rag-v1",
  "campaignId": "uuid",
  "status": "active|paused|resurrection_intermission|ended|dead|won",
  "canon": {"version": "6.11", "sha256": "..."},
  "masterPrompt": {"version": "2.14", "sha256": "..."},
  "companionContracts": {
    "rag": {"version": "1.3.6", "sha256": "..."},
    "validatorQa": {"version": "1.3.2", "sha256": "..."},
    "causalityOpenScene": {"version": "1.2", "sha256": "..."},
    "narrativeEnhancement": {"version": "1.4", "sha256": "..."},
    "dataFormatValidation": {"version": "1.0.4", "sha256": "..."}
  },
  "createdAt": "ISO-8601",
  "updatedAt": "ISO-8601",
  "activeWorldId": "...",
  "activeMissionCardId": "...",
  "lastEventSeq": 0,
  "narrativePreferences": {
    "contentMode": "safe|mature_subject_to_policy",
    "writingStyle": "creative_free|canon_strict"
  }
}
```

`resurrection_intermission` là trạng thái tạm, không nhận normal player action: Host chỉ xử lý `Player Resurrection Intermission` theo Canon/Causality Packet cho tới lúc revive hoặc kết cục thật. `dead` là trạng thái kết thúc thật khi toàn bộ team, bao gồm người chơi, chết. `won` là kết thúc thật khi nhân vật người chơi đã chi sạch Return Ledger 500.000 điểm và rời về thế giới thực. Host không tự tạo lại campaign từ hai state này.

`narrativePreferences` là lựa chọn kể chuyện đã được player xác nhận lúc tạo campaign; vì ảnh hưởng trực tiếp input/output truyện nên nó là story data. Ngược lại, model/profile/theme/session kỹ thuật không phải story data và bị cấm khỏi manifest này.

### 4.2. Runtime State Ledger

Ledger là state có quyền lực, không phải đoạn văn tóm tắt. Ít nhất phải chứa:

- thời gian trong world, world/continuity/entry point, địa điểm, thời tiết, ánh sáng, vị trí tương đối;
- `World Lineage Record`, World Dossier provenance, chronology in-world và divergence đang mang giữa sequel/prequel/shared universe;
- Entity Registry/alias ổn định, origin/scope/lifecycle của người luân hồi, NPC phim, item, skill, location, faction và group;
- OfficialRoster có quyền lực riêng; `OperationalGroup` và `SceneAssociation` theo scene/world phải tách khỏi roster. NPC phim không có system membership hay System knowledge;
- roster và Team ID hiện hành; sống/chết/hấp hối, thương tích, cơ thể, năng lượng, đói/khát/mệt; aggregate count và projection phải đối chiếu được với full roster registry;
- chỉ số sáu hạng tố chất, huyết thống/cường hóa/năng lực, Cơ nhân tỏa và Ánh sáng tâm linh nếu đã có; capability phải có subject owner + grant/authority cụ thể;
- điểm thưởng, chi tiết phụ tuyến, nợ, item/trang bị/đạn/năng lượng, khế ước và quyền sở hữu; ownership phải có owner/location/status thay vì suy từ prose;
- Mission Card: mọi main quest, quest đã nhận/hoàn thành/thất bại, side quest, Special Crisis, timer và điều kiện delete;
- NPC, sinh vật, phe phái, đội khác, quan hệ, bí mật, hứa hẹn, dấu vết/exposure và canon state đã bị thay đổi; phân biệt world fact, observed event, lời nói, belief, rumor và unresolved;
- Return Ledger, Resurrection Ledger/Player Resurrection Intermission, việc sử dụng linh hồn/hồi sinh, registry chuyển đội, Angel/Devil nếu phát sinh;
- narrative preference `contentMode`/`writingStyle` đã khóa và Codex projection/delta chỉ gồm thông tin nhân vật có quyền biết;
- `sceneContinuity`: Scene ID, fact cuối đã xác nhận, không gian/vị trí, actor/vật thể có mặt, điều kiện thấy được, NPC agency đang active, timer/hậu quả/thread đã tồn tại và `Open-Scene Handoff` mới nhất;
- sequence của sự kiện gần nhất, checksum và checkpoint gần nhất.

### 4.3. Event Log và summary

Mỗi thay đổi đã xảy ra tạo một event append-only, có `eventSeq`, timestamp in-world, actor, nguyên nhân, thay đổi và bằng chứng narrative ngắn. Sau 5–10 lượt hoặc khi scene kết thúc, host tạo một **scene summary**: chỉ tóm tắt sự thật đã xác nhận, không thêm suy đoán.

Ledger mới nhất thắng Event Log; Event Log chỉ dùng audit, khôi phục và truy xuất ngữ cảnh. Summary không được tự tạo reward, vật phẩm, thông tin NPC hoặc kết quả chiến đấu.

### 4.4. Scene Continuity và Open-Scene Handoff

`Open-Scene Handoff` không phải quest log, menu hay gợi ý người chơi nên làm gì. Nó là dữ liệu hẹp để lượt sau không đánh mất vị trí nhân quả của cảnh. Host lưu tối thiểu:

```json
{
  "sceneId": "...",
  "lastConfirmedFact": "...",
  "currentPhysicalPosition": "...",
  "presentEntities": [],
  "visibleConditions": [],
  "activeThreads": [],
  "currentTension": "...",
  "playerMayAct": true,
  "prohibitedAutoContinuation": true
}
```

Mọi trường trong handoff phải truy được về source response đã qua QA/Truth Packet. `activeThreads` chỉ ghi hậu quả, timer, mục tiêu, lời hứa, phản ứng NPC hoặc dấu vết **đã tồn tại**; không tạo cliffhanger, danger, NPC hay mục tiêu mới để lấp chỗ trống. Không lưu hành động, lời nói, suy nghĩ hoặc cảm xúc mà player chưa tuyên bố.

Khi một NPC `film_native` hiện diện, handoff/scene state phải giữ đủ Entity ID + `knowledgeScope` để Host dựng `NpcKnowledgeSlice` nếu NPC cần phản ứng hoặc đối thoại. Slice chỉ chứa fact NPC có thể quan sát, nghe, biết hoặc tin theo evidence; không chứa Mission Card, Chủ Thần, System notification, roster nội bộ hay hidden runtime state.

### 4.5. World Dossier và World Bootstrap Research

Trước Mission Card đầu tiên của một world gốc chưa có dossier, host chạy một pass research nội bộ. Đây không phải narration và không phải một turn của player. Mục tiêu là tạo dữ liệu RAG đầu tiên cho đúng **source/continuity đã khóa**, thay vì để runtime tự nhớ lẫn các bản phim.

`World Dossier` tối thiểu gồm: `worldId`, title/source, continuity, chronology in-world, nguồn/provenance đã dùng, entry-point baseline, mốc canon/NPC/phe phái/địa điểm có liên quan trực tiếp, luật bản địa cần cho mission, và những điều chưa xác định. Nó không chứa lời khuyên thắng mission hay tự lộ cho player.

Prompt role tối thiểu cho research adapter:

```text
Bạn là World Bootstrap Researcher nội bộ cho Infinite Terror.
Với <title + source + continuity + chronology target>, chỉ tìm/tổng hợp fact có thể kiểm chứng
từ nguồn phù hợp về bối cảnh, timeline, NPC/phe phái, địa điểm, luật bản địa và mốc canon cần
để lập Mission Card. Không mô phỏng, không thêm Chủ Thần, reward, Special Boss, divergence,
chiến thuật, spoiler hiển thị cho player hay fact không đủ nguồn. Gắn provenance cho từng nhóm fact.
Nếu continuity hoặc fact quyết định chưa rõ, trả unresolved thay vì suy đoán.
Trả World Dossier có cấu trúc.
```

Với sequel/prequel/shared universe đã có `World Lineage Record`, host load dossier cũ + ledger/divergence trước, nghiên cứu phần nguồn mới cần thiết rồi tạo dossier kế thừa. Chronology theo in-world, không reset về bản phim gốc. Nhân vật chỉ được biết phần thay đổi mà họ đã gây ra hoặc có thể quan sát/suy ra trong world.

### 4.6. Catalog Research có provenance

Shop không mang một kho list tĩnh bắt buộc. Khi người chơi tra cứu một món, host chạy research riêng để lập `Catalog Entry Candidate`: tên, nguồn/continuity, provenance, phân loại, rank/rank floor, giá không dưới sàn, đánh giá đa dụng, progression, tố chất tác động, điều kiện vận hành/sở hữu và Derivation Ledger nếu là System-derived.

Research không phải giao dịch, không được suy từ movie hiện tại ra boss/twist/lối thắng, và không được tạo item khi nguồn không đủ. Entry chỉ được persist trong `catalogEntries` sau khi kiểm source/format; mua vẫn là transaction khác có đủ điều kiện/đồng ý.

### 4.7. Codex projection

Codex là projection read-only của fact đã commit, không phải parser prose ở client. Mỗi State Patch có thể mang `codexDelta` dạng add/update/archive; host chỉ sinh entry cho character, location, item, skill, faction, mission, event, world hoặc concept mà nhân vật/người chơi có quyền biết. Mỗi entry phải có `sourceEventSeq`, provenance và tag; không đưa Mission Card nội bộ, bí mật NPC, future canon, Cơ nhân tỏa/Ánh sáng tâm linh chưa được biết hoặc state ẩn vào Codex.

Một fact mới đủ điều kiện phải tạo/cập nhật delta trong cùng atomic commit với Event Log, để Codex thực sự ghi lại thông tin đã được định nghĩa. Tối ưu tag/near-duplicate ở client chỉ tối ưu chỉ mục local, không đổi fact hay sinh knowledge mới.

## 5. Corpus và chunking

### 5.1. Corpus hợp lệ

| Loại | Nguồn | Quyền lực |
| --- | --- | --- |
| `master` | Unified System Prompt v2.14 | Luôn ghim |
| `canon` | Canon Hợp Nhất v6.11 | Luật chuẩn |
| `mission` | Mission Card đã công bố | Điều kiện đang hiệu lực |
| `state` | Runtime State Ledger đã validate | State hiện hành |
| `fact` | FactAssertion active có authority/provenance | fact typed; không phải prose suy diễn |
| `official_roster` | OfficialRosterRegistry đã validate | membership Tiểu đội Luân hồi |
| `operational_group` | OperationalGroup đã validate | assignment tạm thời, không đổi roster |
| `scene_association` | SceneAssociation đã validate | NPC/ally/companion trong world, không có system status |
| `knowledge` | KnowledgeState có evidence | actor biết/tin/nghe; không đồng nghĩa world truth |
| `world_dossier` | World Dossier có provenance | baseline source/continuity đã khóa |
| `catalog` | Catalog Entry Candidate/đã chốt có provenance | tra cứu Shop theo yêu cầu, không phải lore world mặc định |
| `recent_scene` | Summary đã xác nhận | Bối cảnh gần |
| `open_scene` | Open-Scene Handoff đã validate | Điểm dừng cảnh trước đó |
| `event` | Event Log | Lịch sử/audit, không tự ghi đè Ledger/Fact active |
| `codex` | Codex projection đã commit | fact nhân vật/người chơi có quyền biết |

Không index bảy file legacy cho retrieval tự động. Nếu sau này Canon được vá, chỉ index bản Canon mới và ghi hash mới vào manifest; bản cũ chuyển sang archive, không trộn với corpus hoạt động.

### 5.2. Quy tắc chunk

- Chunk Canon theo mục/tiểu mục có ý nghĩa, không cắt giữa một luật và ngoại lệ của nó.
- Mỗi chunk có `chunkId`, `sourceType`, `sourceId`, `sourceVersion`, `section`, `tags`, `priority`, `text`, `sha256`, `campaignId`, `worldLineageId`, `sceneId`, `entityIds`, `subjectEntityIds`, `mentionedEntityIds`, `factClass`, `knowledgeScope`, `authority`, `validFromSeq`, `validToSeq` và `sourceEventSeq` khi áp dụng.
- `subjectEntityIds` khác `mentionedEntityIds`: B xuất hiện trong một dialogue về Skill A không biến B thành subject của capability/ownership của Skill A.
- Tag bắt buộc gồm ít nhất một trong: `mission`, `reward`, `death`, `resurrection`, `official-roster`, `operational-group`, `scene-association`, `npc-knowledge`, `capability`, `shop`, `return`, `guide-clone`, `gene-lock`, `soul-light`, `team-battle`, `ownership`, `continuity`, `world-lineage`, `world-dossier`, `scene-continuity`, `preferences`, `codex`, `format`, `writing`.
- Mission, state, timer đang active, exact entitlement/membership/ownership/capability record luôn là retrieval hoặc direct lookup bắt buộc; semantic similarity không được loại chúng.
- Nếu không có embedding, dùng tag + exact ID/name/alias matching + typed relation + recency. Đây vẫn là retrieval hợp lệ, chỉ kém semantic hơn.

### 5.3. Local Vector Index: phạm vi và bất biến

Vector DB là index local theo campaign, không phải knowledge base có quyền tự quyết. Nó có thể dùng embeddings + ANN/HNSW hoặc tương đương; triển khai phải lưu `embeddingFingerprint`, dimension, index version, `chunkId`, source hash và metadata để index được rebuild/invalidated chính xác. `embeddingFingerprint` chỉ nhận diện artifact/index derived, không phải Provider Profile, model selection hay credential của app.

```json
{
  "format": "it-vector-index-manifest",
  "schemaVersion": 1,
  "campaignId": "uuid",
  "embeddingFingerprint": "opaque-derivation-fingerprint",
  "dimension": 0,
  "indexVersion": "...",
  "sourceRecordHash": "sha256:...",
  "chunks": [
    {"chunkId": "vec:...", "sourceId": "event:41", "sourceHash": "sha256:..."}
  ]
}
```

Chỉ embed source đã commit: Canon chunk, World Dossier/canon fact có provenance, scene/arc summary, event đã commit, relation/promise/clue đã typed và catalog entry đã kiểm. Không embed raw chat, action draft, narrative fail, retry, private provider output hoặc text chưa commit. Với fact deterministic như roster chính thức, capability, ownership, mission status, timer, sống/chết và current location, direct Ledger/Fact lookup luôn là primary path; vector chỉ có thể tìm evidence/bối cảnh bổ sung.

Mỗi vector chunk có `dedupeKey = sourceId + sourceHash + factClass + knowledgeScope`; Memory Compiler chỉ tạo vector mới khi source đã commit hoặc hash/source scope thực sự đổi. Fact `superseded`, relation hết hạn hoặc summary bị thay thế phải bị loại khỏi active index/query (có thể giữ archive để audit). Không giữ nhiều paraphrase vector của cùng một fact chỉ để tăng score; reranker ưu tiên một source có authority cao nhất và diversity giữa các loại evidence.

Index phải partition ít nhất theo `campaignId`; query tiếp tục filter `worldLineageId`, `sceneId`, `knowledgeScope`, `factClass`, lifecycle/temporal validity và authority trước khi record vào context. Có thể duy trì nhiều index local (canon/world, episodic scene, relationship/promise, dialogue claim, catalog) thay vì một corpus phẳng. Dù ANN engine trả candidate cross-scope, Host phải loại candidate trước rerank/context; candidate bị loại không được dùng để suy fact.

Embedding/ANN file là derived cache. Saved Campaign JSON phải mang toàn bộ source record mà vector dựa vào, kèm `VectorIndexManifest` (chunk hash, embedding fingerprint/index version); có thể kèm vector cache để resume nhanh, nhưng story continuity không phụ thuộc cache. Cache lệch hash/fingerprint/version thì discard và rebuild local, không migration lore từ vector text.

## 6. Retrieval mỗi lượt

### 6.0. Query Planner, identity resolution và hard gate

Mỗi action đi qua `Query Planner` trước vector/semantic retrieval. Planner trích actor, target, skill/item/location/quest/timer, đại từ/alias, intent (`capability_check`, `ownership_check`, `official_roster`, `scene_presence`, `relationship`, `history`, `world_fact`, `shop`...) và scope hiện hành. Exact Entity ID/alias resolver chạy trước embedding. Nếu một đại từ/tên có nhiều candidate cùng hợp lệ và khác biệt làm đổi outcome, Host trả `NEEDS_CLARIFICATION`; không chọn candidate theo cosine score hoặc chỉ vì nó xuất hiện gần đây trong narrative.

Các predicate có tính quyền hạn là **closed-world within validated state**: `can_use`, `owns`, `member_of_official_roster`, `mission_completed`, `team_transfer`, `resurrection_used`, `reward_granted` và các predicate được Canon/Mission Card đánh dấu protected. Muốn coi predicate đúng phải có FactAssertion active, đúng subject/object/scope/temporal validity và authority phù hợp. Không có record active không tạo quyền/năng lực/membership chỉ vì text, dialogue, Codex, summary hoặc vector hit liên quan; một actor vẫn có thể thử một hành động hợp lệ, nhưng simulation không được giả định họ đã có entitlement đó.

Ví dụ bắt buộc: A nâng Skill A tạo `capability_fact(can_use, subject=A, object=SkillA)` qua event/ledger. A nói với B về skill và B khen skill chỉ tạo `speech_claim`/`knowledgeState` có subject A/B; không có `capability_fact` subject B. Query “B dùng Skill A” direct lookup trước, không tìm thấy entitlement của B, và vector hit về cuộc nói chuyện không được phép sửa kết luận.

Planner phải dựng các filter cứng theo thứ tự: `campaignId` → entity origin/system visibility → `worldLineageId` → temporal validity/eventSeq → knowledge scope/audience → fact class/authority → scene/operational context. Chỉ sau các filter đó mới hybrid search/rerank. Với NPC `film_native`, planner không query/bơm System fact vào `NpcKnowledgeSlice`.

### 6.1. Bắt buộc lấy

Host có thể load full current record từ database để kiểm transaction, nhưng **không được gửi nguyên database/RAG vào validator hay model**. Mỗi request chỉ có baseline cô đọng, có quyền lực sau:

1. Master Prompt.
2. Canon luật cứng / full Canon theo context budget.
3. Manifest + **projection hiện hành có thẩm quyền** của Ledger: vị trí, thương tích/constraint, inventory/ownership, resources, active state và `baseEventSeq` liên quan action.
4. Direct Fact/Relation guard cho entitlement action nhắc tới: owner/capability, OfficialRoster, OperationalGroup/SceneAssociation và actor knowledge scope khi áp dụng.
5. Mission Card active và mọi timer/điều kiện Special Crisis.
6. World Dossier/World Lineage Record của world active, gồm divergence liên quan.
7. Scene summary gần nhất, fact cuối đã xác nhận và Open-Scene Handoff hiện hành.
8. `narrativePreferences` đã khóa cho campaign.

Baseline không thay thế Ledger đầy đủ khi host commit; nó chỉ là phần tối thiểu được đưa vào context để kiểm/diễn giải lượt mới đúng mà không lãng phí token.

### 6.2. Hybrid retrieval và typed rerank

Sau hard gate, Host lấy candidate theo exact ID/name/alias/tag + lexical search + vector similarity. Candidate được typed rerank, không “bỏ phiếu” theo số lần text nhắc tới:

1. luật cứng khớp trực tiếp;
2. Mission Card/timer/constraint active;
3. FactAssertion active có authority cho subject/object action;
4. OfficialRoster hoặc OperationalGroup/SceneAssociation đúng intent;
5. continuity/World Lineage/canon state liên quan;
6. event/history có relation edge nhân quả rõ ràng;
7. Catalog Entry có provenance, chỉ khi player tra cứu/mua Shop;
8. Codex projection, chỉ khi cần kiểm fact player có quyền biết;
9. scene/dialogue/summary semantic, chỉ để bối cảnh sau các record trên.

Chọn tối đa 3–8 chunk/sự kiện/fact bổ sung trong token budget; **độ liên quan + authority thắng recency**, recency chỉ tie-breaker giữa record cùng loại/cùng authority. Reranker phải ưu tiên diversity: không lấy năm paraphrase của cùng một speech claim trong khi bỏ sót FactAssertion/mission/timer quyết định.

Không được lấy toàn bộ Event Log, toàn bộ narrative history, mọi Codex entry hay mọi chunk Canon “cho chắc”. Nếu retrieval không đủ để xác định một claim/precondition, host phải mở rộng **một lần** bằng query nhắm đúng anchor, graph edge hoặc alias; sau đó trả `NEEDS_CLARIFICATION`/để simulation quyết định một nỗ lực hợp lệ. Không bịa fact, không đánh `INVALID` chỉ vì context bị cắt và không promote statement/belief/rumor lên state. Khi hai record xung đột, Host áp dụng thứ tự hiệu lực tại Mục 2, temporal status `active/superseded` và báo `retrieval_conflict` cho runtime.

### 6.3. Context Envelope tiêu chuẩn

Host đưa vào model một gói có cấu trúc, không lẫn với lời người chơi:

```text
[INFINITE TERROR — RUNTIME MEMORY ENVELOPE]
format: it-runtime-envelope / schema: 1 / checksum: ...
campaign_id: ...
base_event_seq: ...
canon: v6.11 / hash ...
master: v2.14 / hash ...
preferences: { contentMode: ..., writingStyle: ... }
mission_card: ...
runtime_ledger: ...
authoritative_fact_guard: [capability/ownership/official-roster/protected predicate facts]
official_roster_projection: [count + relevant members only]
operational_groups_and_scene_associations: [current/relevant only]
knowledge_boundaries: [NPC/player/reincarnator scope needed for this scene]
world_lineage_and_dossier: ...
hard_rules: ...
retrieved_canon: [chunk ids + text]
recent_confirmed_history: ...
preflight_evidence_refs: [record id + reason + sourceEventSeq]
pending_timers: ...
open_scene_handoff: ...
[END ENVELOPE]
```

Chỉ mô tả fact đã validate. Không chèn “gợi ý cốt truyện”, định hướng nhân vật thắng hay tóm tắt có lợi cho người chơi.

Context Envelope cũng không mang theme/UI setting, provider/model/profile, credential, execution receipt hoặc technical session. Runtime Host nhận executor đã sẵn sàng từ lớp host ngoài RAG; envelope chỉ trả lời câu hỏi “trong truyện đang có gì và action này nối tiếp ra sao?”. `preflight_evidence_refs` chỉ audit nguồn đã chọn; nó không biến toàn bộ RAG thành prompt.

`authoritative_fact_guard` phải tách rõ subject/predicate/object khỏi prose. Ví dụ, một section có thể ghi “A có thể dùng Skill A; B chỉ biết/đã bàn về Skill A; B không có capability record active”. Đây là ràng buộc mô phỏng, không phải một kết luận được sinh từ vector. `official_roster_projection` không liệt kê NPC `film_native`; `operational_groups_and_scene_associations` có thể liệt kê NPC đi cùng nhưng phải gắn relation type để model không gộp chúng thành OfficialRoster. `knowledge_boundaries` được dùng để ngăn dialogue/action của NPC lộ hoặc dùng System fact.

## 7. Commit State Patch an toàn

Model không được tự ghi trực tiếp local storage. Sau khi mô phỏng, nó trả về narrative cho người chơi và một `State Patch` có cấu trúc để host kiểm tra.

Nếu model/API hỗ trợ tool calling, `State Patch` là tham số của tool `commit_runtime_patch`. Nếu không, host có thể parse block ẩn riêng, nhưng không được hiển thị block đó như lời kể cho người chơi.

```json
{
  "format": "it-state-patch",
  "schemaVersion": 1,
  "campaignId": "uuid",
  "baseEventSeq": 41,
  "canonVersion": "6.11",
  "canonSha256": "...",
  "masterVersion": "2.14",
  "masterSha256": "...",
  "newEvents": [],
  "ledgerPatch": [],
  "missionChanges": [],
  "memoryDelta": {
    "entities": {"upsert": [], "archiveIds": []},
    "facts": {"upsert": [], "close": []},
    "relations": {"upsert": [], "closeIds": []},
    "knowledge": {"upsert": [], "closeIds": []},
    "officialRosterMutations": [],
    "operationalGroups": {"upsert": [], "closeIds": []},
    "sceneAssociations": {"upsert": [], "closeIds": []}
  },
  "openSceneHandoff": {},
  "codexDelta": {"add": [], "update": [], "archive": []},
  "summaryCandidate": "",
  "requiresOocResolution": false,
  "checksum": "sha256:..."
}
```

Host chỉ commit khi tất cả điều kiện đúng:

- Format gate v1.0 pass: parse strict, schema/version/cross-reference/event sequence đúng; Host canonicalize/kiểm checksum trước persistence hoặc Host API boundary; `codexDelta` và `memoryDelta` hiện diện (có thể rỗng);
- `campaignId`, Canon hash, Master hash và `baseEventSeq` khớp state hiện hành;
- patch không thay đổi field bảo vệ trái luật;
- mọi reward, death, mission completion, transfer, resurrection, return hoặc soul effect có điều kiện nguồn/Mission Card tương ứng;
- không xuất hiện item, NPC agreement, hit result hay knowledge mới chỉ vì model viết nó;
- capability/ownership/official roster/protected entitlement mới có FactAssertion active với đúng subject/object, temporal scope và event grant/transfer/mutation hợp lệ; dialogue, Codex, summary, vector hit hay entity cùng xuất hiện không được thay thế grant;
- `film_native` không có System knowledge, System visibility hoặc OfficialRoster edge; NPC đi cùng chỉ có SceneAssociation/Operational context hợp lệ;
- OperationalGroup split/join/dissolve không được tự đổi `OfficialRosterMember`, Team ID, count, reward eligibility hay trạng thái đội; mọi `SystemRosterMutation` phải đối chiếu source event;
- full roster registry, aggregate/projection và trạng thái từng member liên quan phải đối chiếu count/sequence; member không được biến mất chỉ vì summary hoặc context budget;
- FactAssertion mới không ghi đè fact active cũ nếu thiếu `supersedes`/temporal evidence, và statement/belief/rumor không được promote thành world truth;
- vector index/embedding không được là evidence duy nhất cho State Patch; mọi mutation phải trace về source record có authority;
- `memoryDelta` chỉ tạo/đóng source record có event/basis hợp lệ; no-change dùng các array rỗng, không có compiler text-to-fact từ prose.
- user action và narrative hỗ trợ được thay đổi đó.
- `openSceneHandoff` chỉ ghi fact/actor/điều kiện/thread đã QA, không chứa menu, lựa chọn mẫu hoặc auto-action của player.
- `codexDelta` chỉ mô tả fact người chơi/nhân vật đã biết, có `sourceEventSeq` hợp lệ và không rò state ẩn.

Commit phải atomic: format validate → semantic/QA validate → append events → cập nhật ledger và `sceneContinuity` → Memory Compiler cập nhật Fact/Relation/Knowledge/Roster/Group source records → merge Codex delta → snapshot → cập nhật metadata → refresh derived vector/index. Derived index refresh có thể chạy hậu transaction nếu source records/checkpoint đã atomic; failure của index không rollback narrative/state đã commit, nhưng Host phải đánh dấu index stale và rebuild trước retrieval phụ thuộc nó. Nếu bất kỳ bước source-state nào hỏng, không đổi state và gửi lại context mới nhất cho lượt retry.

## 8. Checkpoint, khôi phục và migration

- Save checkpoint sau mỗi lượt đã commit, trước/ sau chuyển scene, trước truyền tống, trước quyết định irreversible và khi user chủ động save.
- Khi mở lại campaign: đọc manifest → kiểm tra hash/version → load ledger mới nhất → Mission Card active → scene summary → dựng Context Envelope rồi mới gọi model.
- Nếu Canon hoặc Master đổi version/hash: không âm thầm trộn state cũ. Host tạo bản sao checkpoint, chạy migration được người vận hành xác nhận, và ghi `migratedFrom`.
- `Saved Campaign JSON` là **full campaign-RAG save**, không phải chỉ một screenshot UI. Nó phải có schema/version, validated `Campaign Seed`, manifest story-only, Runtime State Ledger, Entity/Fact/Relation/Knowledge source records, OfficialRoster/OperationalGroup/SceneAssociation, mọi Mission Card đã persist, Event Log, narrative entries, scene summaries, Open-Scene Handoff, World Dossier/World Lineage, Catalog Entry có provenance, Codex, current checkpoint và action draft chưa gửi (nếu có), cùng các projection UI của **story state**. Như vậy mọi fact campaign-specific mà retrieval có thể cần đều theo save sang lần chơi sau. Save phải mang `VectorIndexManifest`; embedding/index cache có thể kèm để resume nhanh hoặc omit nếu tái tạo xác định từ source record + fingerprint/version/hash. Import phải chặn/migrate khi hash runtime không khớp, không được lặng lẽ dùng Canon khác rồi tiếp tục.
- Import Saved Campaign JSON là một transaction: parse strict → format/checksum/cross-reference/runtime-hash validate → preview → người dùng xác nhận `new campaign` hoặc `replace` rõ ràng → rehydrate **toàn bộ source records RAG** (seed/manifest/ledger/entity/fact/relation/knowledge/roster/group/association/mission/events/narrative/summaries/handoff/world/catalog/Codex/checkpoint/draft) → validate identity/temporal/roster invariants → rebuild or validate derived vector retrieval index từ record đã import → checkpoint → dựng Context Envelope. Chỉ sau đó mới cho phép action hoặc gọi model. Không chạy lại khởi tạo nhân vật, không tự tạo world mới, không tóm tắt đè narrative cũ. Một file sai hoặc import thất bại không được ghi state một phần.
- `Character Setup JSON` là JSON form **tối giản**: chỉ tên, tuổi/nghề nếu có, background, tài lẻ, vật dụng cơ bản, trang phục và preference văn phong/content. Nó không có Campaign Seed đã validate, `campaignId`, ledger/event/narrative/Codex/world data, không resume world, không tạo campaign và không thay thế bước kiểm Character Seed khi nhấn khởi tạo.
- Xóa browser data có thể xóa campaign local; không tuyên bố có thể khôi phục nếu user chưa export/sync.

## 9. Giao diện tối thiểu của host

Một host tương thích cần có các hành động:

| Action | Hệ quả |
| --- | --- |
| `New Campaign` | tạo manifest/seed; không tự chạy simulation |
| `Continue Campaign` | load envelope rồi gửi action mới cho model |
| `Save Checkpoint` | snapshot atomic hiện hành |
| `Export Save` | tải JSON dữ liệu campaign do user sở hữu |
| `Import Saved JSON` | kiểm schema/checksum/runtime compatibility, rehydrate campaign rồi mới resume |
| `Import Character Setup JSON` | chỉ điền form tạo nhân vật; chưa tạo/resume campaign |
| `Delete Campaign` | hiển thị đúng campaign, yêu cầu xác nhận rõ ràng |

Không thêm nút “sửa state” dành cho người chơi ở runtime. Nếu có debug/admin mode, nó phải tách rõ với campaign chính và ghi audit event.

## 11. Agentic Extraction và GraphRAG Projection

Để tối ưu hóa tính nhất quán và khả năng truy xuất, hệ thống áp dụng cơ chế **Agentic Extraction** (Trích xuất chủ động) ở mỗi lượt phản hồi. Thay vì chỉ trả về văn bản mô tả, AI sẽ đồng thời phân tích và xuất ra các thành phần dữ liệu cấu trúc để cập nhật vào Đồ thị tri thức (GraphRAG) của Campaign.

### 11.1. Quy trình phân tích và trích xuất (Extraction Loop)

Mỗi phản hồi từ AI (Response) phải đi kèm với một `codexDelta` chứa các thực thể mới hoặc được cập nhật:

1. **Entity Identification**: Nhận diện các Nhân vật (Full name, Short name, Title), Vật phẩm (Item), Địa điểm (Location) và Lore-fact mới xuất hiện trong Narrative.
2. **Relationship Linking**: Thiết lập các mối quan hệ (Edges) giữa các thực thể (ví dụ: Nhân vật A đang sở hữu Vật phẩm B, Địa điểm C thuộc World D).
3. **Canonical Resolution**: Kiểm tra xem thực thể mới có trùng lặp với thực thể đã có trong Codex hay không (dựa trên Alias/ID) để thực hiện `update` thay vì `add`.

### 11.2. GraphRAG và Liên kết thực thể (Entity Linking)

Hệ thống sử dụng các thực thể này để tạo ra một mạng lưới liên kết trong giao diện người dùng:

- **Linking in Narrative**: Trong văn bản Narrative, các từ khóa khớp với `entity.name` hoặc `entity.aliases` sẽ được tự động chuyển đổi thành các liên kết (Links) dẫn tới Codex entry tương ứng.
- **Agentic RAG Retrieval**: Khi người chơi thực hiện hành động, Query Planner sẽ sử dụng GraphRAG để tìm kiếm không chỉ các fact trực tiếp mà còn các fact liên quan thông qua các mối liên hệ (ví dụ: "Tìm thông tin về sếp của NPC A" sẽ truy xuất dữ liệu từ NPC A -> Faction -> Leader).

### 11.3. Cấu trúc Codex Delta mở rộng

```json
{
  "codexDelta": {
    "add": [
      {
        "id": "entity-unique-id",
        "name": "Tên đầy đủ",
        "shortName": "Tên ngắn/Alias",
        "title": "Danh hiệu/Chức vụ",
        "kind": "character|item|location|lore",
        "description": "Mô tả chi tiết",
        "relatedEntities": ["id-1", "id-2"]
      }
    ],
    "update": [],
    "archive": []
  }
}
```

Việc áp dụng cơ chế này biến Codex từ một "từ điển tĩnh" thành một "bộ não động" (Dynamic Memory), giúp simulation luôn bám sát diễn biến thực tế của câu chuyện.esumeIntermissionOrShowPendingState()
  ledger = loadCurrentLedger(campaignId)              // host-only authority, không dump raw vào prompt
  memory = loadAuthoritativeMemoryStores(campaignId)  // entities/facts/relations/knowledge/roster/groups
  plan = queryPlanner.resolve(action, manifest, ledger, memory)
  hardGuard = directLookupProtectedFacts(plan, memory) // capability/ownership/official roster/timer first
  baseline = buildCurrentStateProjection(manifest, ledger, hardGuard, memory.rosterProjection)
  preflightEvidence = retrieveFocusedPreflightEvidence(plan, baseline, memory, limit=8)
  preflight = validator.validatePrompt(action, baseline, preflightEvidence)
  if preflight.stopsTurn: return preflight.displayMessage
  related = hybridRetrieveAndTypedRerank(plan, baseline, memory, preflight, limit=8)
  npcSlices = buildNpcKnowledgeSlices(plan.activeFilmNpcs, memory) // no System facts
  required = [master, hardCanon, activeMissionCard, activeWorldDossier, baseline, hardGuard, memory.rosterProjection, latestSummary, latestOpenSceneHandoff, narrativePreferences]
  envelope = buildEnvelope(manifest, required, related, preflightEvidence.refs, npcSlices)
  causalityFrame = narrativeCausality.buildFrame(envelope, preflight.approvedIntent)
  // Model executor được Runtime Host/Host Client Session cấu hình ở lớp ngoài RAG.
  sourceDraft = runtimeHost.executeModelPipeline(master + canon + envelope + causalityFrame)
  formatValidator.validateRuntimeDraftEnvelope(sourceDraft)
  sourceQA = responseQA.check(sourceDraft, envelope, preflight)
  if sourceQA.fails: return regenerateOrFailWithoutStateChange()
  truthPacket = buildImmutableTruthPacket(sourceDraft, envelope)
  enhanced = writingAgent.rewrite(truthPacket)
  fidelity = finalFidelityQA.check(enhanced, truthPacket)
  openScene = openSceneGate.check(enhanced, truthPacket, sourceDraft.openSceneHandoff)
  if fidelity.fails or openScene.fails: return rewriteOrFailWithoutStateChange()
  formatValidator.validateCommitPayload(sourceDraft.statePatch, sourceDraft.openSceneHandoff, sourceDraft.codexDelta)
  validateIdentityFactRosterInvariants(sourceDraft.statePatch, memory)
  commitAtomically(sourceDraft.statePatch, sourceDraft.openSceneHandoff, memoryCompiler.materializeSourceRecords)
  memoryCompiler.refreshDerivedIndexes(campaignId) // source facts đã commit; vector/index không có quyền lực state
  return enhanced
```

### 10.1. Regression scenarios bắt buộc

| ID | State / input | Kết quả bắt buộc |
| --- | --- | --- |
| RAG-01 | A có `can_use(SkillA)`; A nói cho B; B khen SkillA; B không có Capability Grant | B không có `can_use(SkillA)`; dialogue/vector chỉ là evidence về speech/knowledge, không mutate capability |
| RAG-02 | NPC phim C cùng chiến đấu/đi cùng OfficialRoster HN-01 | C chỉ có `SceneAssociation`; không có OfficialRoster edge, `NpcKnowledgeSlice` không chứa System fact |
| RAG-03 | HN-01 chia Alpha và Bravo đi hai hướng | A/B vẫn có cùng `teamId`; chỉ OperationalGroup/location đổi; count roster không đổi |
| RAG-04 | Chủ Thần tuyển thêm 50 người; player chỉ ở cùng 3 người | Full registry có 50 Entity/Roster record mới; envelope chỉ nạp count + 3 người liên quan + aggregate; gọi đúng alias của người thứ 50 vẫn resolve được |
| RAG-05 | Event cũ nói NPC ở đảo; Fact active/event mới nói NPC đã rời đảo | current location lấy fact mới active; event cũ chỉ archive/history, dù vector score cao hơn |
| RAG-06 | NPC nói “ta có chiếc nhẫn”; không có ownership fact hoặc evidence | lưu speech claim, không tạo `owns(NPC, ring)`; runtime có thể điều tra/để NPC nói dối nhưng không coi đó là truth |
| RAG-07 | Vector index trả candidate khác `campaignId`, `worldLineageId` hoặc `knowledgeScope` | candidate bị loại trước rerank/envelope; không có cross-campaign/world/hidden-knowledge leakage |
| RAG-08 | Có năm summary paraphrase cùng một lời hứa và một event/fact gốc | reranker chọn source authority + diversity; không để paraphrase lấn evidence quyết định |
| RAG-09 | Một action dùng “đội” và scene có cả OfficialRoster lẫn NPC/OperationalGroup | resolver phân loại theo predicate; nếu outcome khác và không rõ nghĩa thì `NEEDS_CLARIFICATION`, không auto-gộp nhóm |

## 11. Tiêu chí hoàn thành

RAG layer được xem là vận hành đúng khi:

- đóng/mở lại vẫn nhớ đúng người còn sống, thương tích, vật phẩm, điểm, quest, timer, NPC/world state, hậu quả và cảnh mở cuối lượt;
- không cần gửi toàn bộ chat history mỗi lượt;
- AI luôn nhận Master + Canon/luật cứng trước state retrieval;
- state không bị raw chat, summary hay legacy document ghi đè;
- mỗi thay đổi quan trọng có event và checkpoint truy vết được;
- người dùng có thể export một Saved Campaign JSON chứa đầy đủ source records RAG để import/resume không lệch truyện, hoặc export Character Setup JSON chỉ để điền lại form khởi tạo;
- Preflight/Simulation chỉ nhận baseline + evidence chunks liên quan; không có lượt nào dump toàn bộ RAG/history vào context.
- theme, UI preference, Provider Profile, execution binding và credential không xuất hiện trong corpus, retrieval, envelope, manifest hay story save.
- vector index chạy local, có manifest/hash/version và có thể rebuild từ source records; embedding/ANN không bao giờ tự tạo, đổi hoặc là evidence duy nhất cho state;
- A nâng Skill A, nói với B về Skill A và B khen nó không thể tạo `can_use(B, SkillA)`; only active Capability Grant của B mới có quyền đó;
- NPC `film_native` đi cùng người luân hồi không có OfficialRoster edge, System knowledge hay System-facing narrative; họ chỉ có SceneAssociation/tri thức bản địa có evidence;
- chia OfficialRoster thành Alpha/Bravo tạo OperationalGroup nhưng không đổi Team ID/membership/count; một thành viên chỉ rời/đổi roster bằng SystemRosterMutation hợp lệ;
- roster rất đông vẫn giữ đầy đủ individual registry/source records, còn envelope chỉ nạp projection/count + người liên quan; alias của người ở xa vẫn resolve đúng khi được nhắc;
- fact expired/superseded, rumor, speech claim hoặc belief không thể thắng FactAssertion active đúng authority/scope/temporal validity;
- retrieval trace có thể chứng minh anchors, scope filter, candidate được chọn/bị loại và source refs mà không lưu/hiển thị chain-of-thought.

## 12. Cách dùng cùng bộ runtime

Khi triển khai app, **không** nạp file này như một prompt thứ ba mỗi lượt. Dùng nó để viết host/RAG layer. Mỗi lượt gửi cho AI:

1. Unified System Prompt v2.14;
2. Canon Hợp Nhất v6.11 hoặc các chunk Canon bắt buộc theo contract;
3. Context Envelope do RAG dựng từ storage local;
4. prompt mới, trước khi vào simulation phải qua Preflight Validator;
5. mọi JSON input/output qua Data Format Validation Contract v1.0;
6. prompt hợp lệ được đóng thành Scene Causality Frame trước simulation; Runtime Host dùng executor đã được lớp host cấu hình độc lập, rồi source draft phải qua Response QA, Narrative Enhancement, Final Fidelity QA và Open-Scene Gate trước khi `commitAtomically(...)`.

Như vậy, Canon và Master vẫn là luật của mô phỏng truyện; file này chỉ giữ trí nhớ có cấu trúc và đưa đúng phần đó trở lại cho AI. Ledger + Entity/Fact/Relation/Roster source records quyết định state; Vector Index chỉ tìm evidence/bối cảnh sau hard gate và typed filter. RAG không biết, không lưu và không retrieval theme/UI setting, provider/model/profile, execution binding hoặc bí mật API.
