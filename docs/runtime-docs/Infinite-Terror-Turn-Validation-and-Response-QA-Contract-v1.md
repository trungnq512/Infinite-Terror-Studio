# INFINITE TERROR — TURN VALIDATION & RESPONSE QA CONTRACT v1.3

> Trạng thái: **companion kỹ thuật, local-first**. File này quy định hai cổng bắt buộc cho từng lượt: kiểm tra prompt/hành động của người chơi **trước** mô phỏng và kiểm tra response của AI **sau** khi draft. Nó dùng dữ liệu đã validate trong `Local Story RAG Memory Contract v1.3`; không thay thế `Canon Hợp Nhất v6.11` hay `Unified System Prompt v2.14`.
>
> **Patch v1.3.2 — 22/08/2026:** thêm Query Planner + hard fact guard: capability, ownership, OfficialRoster, Team ID và tri thức NPC phải tra source record typed theo đúng subject trước vector/retrieval. Cấm transfer năng lực qua dialogue, gộp NPC đi cùng vào roster và hiểu split Alpha/Bravo là chia đội vĩnh viễn.
>
> Mục tiêu: người chơi có toàn quyền nêu ý định, lời nói và hành động của nhân vật mình, nhưng không thể dùng câu chữ để tự tạo identity, background, năng lực, quan hệ, NPC, item, kết quả, knowledge hay canon chưa từng tồn tại. Đồng thời, AI không được trả một response sai state, sai logic, sai văn phong hoặc sai format.

## 1. Vòng chạy bắt buộc

Mỗi lượt phải đi theo thứ tự sau:

```text
Format Gate → RAG current-state load → Query Planner + direct fact guard → Focused retrieval → Preflight Validator → Scene Causality Frame → Simulation Draft
→ Format Gate → Response QA → Narrative Enhancement → Final Fidelity QA + Open-Scene Gate
→ Format Gate → Atomic State Commit → Hiển thị narrative
```

- **Preflight Validator** chỉ xét prompt mới và state trước prompt. Nó không được roll kết quả, đẩy thời gian, sửa state hay “phạt” nhân vật.
- **Data Format Gate** chỉ xét JSON/schema/checksum/sequence; nó không được gọi một action là hợp lệ hay bất hợp lệ về lore. Payload hỏng là lỗi kỹ thuật, không phải `[PROMPT KHÔNG HỢP LỆ]`.
- Với `VALID`, **Causality Protocol** chỉ đóng gói fact đang hiệu lực thành Frame cho runtime; nó không sinh quest, NPC, item, timer, boss, hiểm họa, menu, roll, HP hay lượt.
- **Simulation** chỉ chạy khi prompt đã hợp lệ hoặc đã được người chơi làm rõ.
- **Response QA** chỉ kiểm source draft. Nếu draft sai, không hiển thị nó, không commit state, mà yêu cầu runtime sửa/generate lại.
- Source draft pass tạo State Patch dự kiến, `Open-Scene Handoff` và Truth Packet bất biến; Writing Agent chỉ được nâng prose, sau đó Final Fidelity QA và Open-Scene Gate phải pass trước khi Event Log/checkpoint được commit.

Validator không được biến một hành động nguy hiểm, thiếu khôn ngoan hoặc khả năng thành công thấp thành prompt bất hợp lệ chỉ để bảo vệ người chơi. Nó chỉ chặn **việc khẳng định một fact/quyền lực không có căn cứ**, chiếm quyền thế giới/NPC, hoặc phá luật đã khóa.

## 2. Kết quả hiển thị cho prompt không hợp lệ

Khi preflight kết luận `INVALID`, trả đúng khuôn OOC sau và **dừng lượt**:

```text
[PROMPT KHÔNG HỢP LỆ]
Lý do: <một hoặc hai lý do kiểm chứng được từ state/canon>.
Cách hợp lệ: <viết lại thành ý định hoặc dùng fact đã ghi nhận>.
```

Không kể tiếp cảnh, không cho NPC phản ứng, không trừ tài nguyên, không cập nhật timer hoặc state. Không công khai chain of thought, xác suất, Ledger đầy đủ hay logic nội bộ dài dòng.

Nếu prompt không bịa fact nhưng mơ hồ ở một điểm thật sự chặn simulation, dùng riêng:

```text
[CẦN LÀM RÕ]
<câu hỏi OOC ngắn, chỉ hỏi dữ kiện còn thiếu>.
```

`VALID` nghĩa là nhân vật được **thử** hành động; không nghĩa là hành động thành công, an toàn, hợp đạo đức hay không có hậu quả.

## 3. Nguồn bằng chứng và thứ tự hiệu lực

Preflight không nhận toàn bộ Context Envelope/raw database. Host tạo một **Focused Preflight Evidence Bundle** từ RAG trước, gồm baseline có quyền lực và evidence được chọn theo action:

1. `Campaign Manifest` với hash/version Canon và Master Prompt;
2. projection có quyền lực của `Runtime State Ledger` hiện hành: vị trí, constraint/cơ thể, inventory/ownership, resources, OfficialRoster projection, OperationalGroup/SceneAssociation hiện diện, state active và `baseEventSeq`;
3. `Mission Card`, Reward/Notification Registry và mọi timer/Special Crisis đang active;
4. Canon chunks luật cứng + chunks liên quan trực tiếp;
5. scene summary gần nhất, Open-Scene Handoff, Event Log và state NPC/world **liên quan tới anchor trong prompt**;
6. Player Card, Entity/Fact/Knowledge guard, Team Registry chính thức, inventory/ownership, background đã chốt;
7. `World Dossier`/World Lineage Record của world active, Resurrection Ledger, narrative preferences và Codex projection liên quan;
8. prompt mới nhất của người chơi.

Thứ tự hiệu lực không đổi: Canon/bản vá mới hơn → luật chuyên biệt → Mission Card → continuity + state đã ghi → luật tổng quát → Master Prompt → ví dụ/văn phong.

### 3.1. Retrieval có chọn lọc bắt buộc

Trước khi kết luận `VALID`, `INVALID` hoặc `NEEDS_CLARIFICATION`, host phải:

1. chạy `Query Planner`, trích actor, NPC, item, skill, location, mission, timer, world term, event quá khứ, relationship, nghĩa của từ “đội” và claim/precondition cần chứng minh;
2. nếu action/claim đụng `can_use`, `owns`, OfficialRoster/Team ID, reward entitlement, mission/timer, death/resurrection, location hoặc System knowledge, direct-lookup Fact/Relation/Roster/Knowledge source record theo **đúng entity ID + predicate + temporal scope** trước; query exact ID/name/tag sau đó, semantic match cuối cùng;
3. chọn record theo **relevance trước, recency sau**: active thread/mission/timer và fact cùng entity có ưu tiên; giữa hai fact cùng mức liên quan, dùng event/scene mới hơn;
4. giới hạn evidence bổ sung trong budget (mặc định 3–8 chunk/summary nhỏ, cộng baseline), không gửi raw toàn Event Log, toàn narrative, mọi Codex entry hoặc toàn Canon;
5. gắn `retrievalRefs` + nguồn/event sequence cho mỗi fact được dùng làm lý do verdict; với protected predicate, gắn thêm entry trong `authoritativeFactGuard`.

Nếu retrieval chưa đủ chứng minh một claim, host được mở rộng **một query nhắm đúng anchor**. Sau đó:

- claim tự thêm fact/quyền lực vẫn không có evidence → `INVALID` đúng mã `IV-*`;
- action chỉ là tìm, hỏi, thử hoặc thương lượng → cho `VALID` để simulation quyết định, không coi thiếu record là bằng chứng thế giới không tồn tại;
- ambiguity thật sự chặn mô phỏng → `NEEDS_CLARIFICATION`;
- conflict giữa record → giữ nguồn hiệu lực cao hơn và ghi `retrieval_conflict`, không tự chọn fact có lợi cho player.

Không được trả verdict bằng một cache stale, một summary mơ hồ hoặc một mẩu chat cũ khi record liên quan mới hơn/có quyền lực cao hơn tồn tại trong RAG. RAG load full ở server có thể cần cho integrity, nhưng context đưa cho validator phải là bundle có provenance này.

### 3.2. Hard fact guard: entity, capability, roster và tri thức

Vector/semantic retrieval chỉ hỗ trợ tìm evidence hoặc ngữ cảnh. Nó không có quyền chứng minh một state protected, và prose/Codex/summary không tự biến thành record có quyền lực.

- `can_use(actor, skill)` chỉ true khi có `capability_fact` active với `subjectId` đúng actor, temporal scope hiện hành và basis/grant/canon source hợp lệ. A nói với B về Skill A, B khen nó, hoặc A/B xuất hiện cùng chunk chỉ tạo speech/knowledge relation phù hợp; không tạo `can_use(B, SkillA)`.
- `owns(actor, item)` và quyền tiêu/tặng/chuyển chỉ tra ownership fact active của đúng chủ thể; lời tuyên bố hoặc NPC khoe đồ không đủ.
- Team ID, member count, reward eligibility và quyền đội trưởng chỉ lấy từ OfficialRoster/SystemRosterMutation; `OperationalGroup` hoặc `SceneAssociation` không có quyền sửa chúng.
- `film_native` có `systemVisibility: none`: không có OfficialRoster edge, Mission Card/popup/Reward Registry/System runtime knowledge. Dù NPC đi cùng hoặc bị gọi là “đội” trong lời kể, validator chỉ dùng scene/native knowledge có evidence cho họ.
- Khi từ “đội” có thể là roster chính thức hoặc tổ hiện trường và hai cách hiểu đổi outcome, verdict là `NEEDS_CLARIFICATION`; không tự chọn theo vector similarity hoặc tone narrative.

### 3.3. Quy tắc “không có bằng chứng không phải quyền được có”

Sự vắng mặt trong Ledger không chứng minh cả thế giới không có một vật, người hay kiến thức nào đó. Nhưng nó chứng minh **người chơi không được tự khẳng định mình sở hữu, biết, có quan hệ với hoặc điều khiển nó**.

- “Tôi lục ngăn tủ tìm băng gạc.” là ý định hợp lệ; băng gạc có hay không do simulation quyết định.
- “Tôi lấy băng gạc trong chiếc túi bí mật vốn luôn mang theo.” là bất hợp lệ nếu túi/băng gạc chưa có record.
- “Tôi hỏi người dẫn nhập có biết sơ cứu không.” là hợp lệ; câu trả lời phụ thuộc knowledge và tính cách của NPC.
- “Sư phụ huyền bí của tôi từng dạy tôi y thuật siêu nhiên.” là bất hợp lệ nếu background, sư phụ và tri thức đó chưa được ghi.

Khi phân vân giữa `VALID` và `INVALID`, ưu tiên cho phép một **nỗ lực không tự khẳng định kết quả**. Không dùng validator để cướp agency hoặc tạo cảm giác thế giới biết trước mọi ý định của người chơi.

## 4. Phân biệt quyền người chơi và fact của thế giới

| Người chơi được làm | Người chơi không được làm |
| --- | --- |
| Nêu ý định, lời nói, suy nghĩ, lựa chọn và hành động của nhân vật mình | Tuyên bố đòn trúng, NPC đồng ý, item xuất hiện hay kết quả cuối cùng |
| Tìm, hỏi, thử, thương lượng, chế tạo, tấn công, bỏ chạy trong phạm vi hợp lý | Hồi tố “thật ra tôi có…”, “tôi đã học…”, “tôi có sẵn người quen…” |
| Dùng item/năng lực/knowledge đã có record và đáp ứng điều kiện | Tự thêm skill, huyết thống, năng lực, cấp độ, điểm, phụ tuyến hoặc trang bị |
| Kể background lúc tạo nhân vật nếu hợp lý với Player Card và không nhập ngoại lai | Nhận mình là nhân vật có sẵn, thừa hưởng quyền lực/cốt truyện từ franchise khác |
| Đề nghị NPC giúp, tìm NPC, thử chế tạo bằng thành phần đang có | Tự spawn NPC, ép NPC giúp, tự tạo blueprint/vật liệu/thành phẩm |

Vỏ bọc nhập cảnh mặc định chỉ có tên, trang phục, giấy tờ kiểm tra cơ bản và lý do hiện diện. Nó không tự tạo quan hệ sâu với NPC canon, lịch sử xã hội quan trọng, sư phụ, ân nhân, bí kíp hay mạng lưới hỗ trợ.

## 5. Các lớp kiểm tra preflight

### 5.1. Phân loại prompt

Host phân biệt:

- `IC_ACTION`: hành động/lời thoại/ý định trong simulation;
- `IC_CLAIM`: khẳng định một fact mới về nhân vật hay thế giới;
- `OOC_QUERY`: hỏi luật/state/giải thích;
- `OOC_CHANGE_REQUEST`: yêu cầu sửa Canon, seed hoặc save ngoài simulation;
- `AMBIGUOUS`: chưa xác định rõ mục tiêu/công cụ/đối tượng.

Một prompt có thể chứa cả action và claim. Claim bị chặn không làm action còn lại tự động hợp lệ; host phải yêu cầu người chơi viết lại phần action mà không dựa vào claim sai.

### 5.2. Trích xuất claim phải kiểm tra

Từ prompt, validator phải nhận diện ít nhất các nhóm:

- identity, tên gọi, quá khứ, nghề, huấn luyện, huyết thống, skill/capability và knowledge của **đúng actor**;
- item, nguyên liệu, blueprint, tiền/điểm, trang bị, đạn/năng lượng, quyền sở hữu;
- NPC, sư phụ, người thân, đồng minh, mối quan hệ, nợ, lời hứa, OfficialRoster/OperationalGroup/SceneAssociation và quyền sai khiến;
- vị trí, thời gian, liên lạc, thân phận, quyền truy cập và thông tin spoiler;
- kết quả chiến đấu, reward, mission state, shop transaction, hồi sinh/chuyển đội;
- thực thể mới, world change, canon change hoặc sự kiện “từ đâu xuất hiện”.

Mỗi claim phải có `evidenceRefs`: ID field trong Ledger, Event Log, Mission Card hoặc Canon chunk. Không có evidence hợp lệ thì claim không được dùng làm tiền đề cho simulation.

### 5.3. Kiểm tra quyền kiểm soát

Prompt là `INVALID` nếu nó cố điều khiển bất kỳ thứ gì ngoài nhân vật của người chơi:

- lời nói, suy nghĩ, tình cảm, quyết định hoặc hành động của NPC/đồng đội;
- phản ứng, kết quả và sự tồn tại của vật thể trong thế giới;
- roll chiến đấu, reward, popup Chủ Thần, điều kiện mission hoặc canon;
- state/hành vi của đội khác mà nhân vật chưa có nguồn tác động hợp lệ.

Ví dụ: “Tôi bảo hắn mở cửa” hợp lệ; “hắn mở cửa cho tôi” không tự thành fact. “Tôi tìm một ông lão” hợp lệ; “một ông lão thần bí xuất hiện và trao tôi thánh vật” bất hợp lệ.

### 5.4. Kiểm tra khả thi và điều kiện trước hành động

Với action hợp lệ về quyền, validator kiểm tra precondition từ Ledger:

- **thân thể:** vị trí, tư thế, thương tích, sức chịu đựng, giác quan, bị trói/khống chế;
- **thời gian/không gian:** có ở đúng địa điểm, khoảng cách, cửa/lối đi, timer, ánh sáng, thời tiết;
- **tài nguyên:** item, đạn, vật liệu, tool, năng lượng, điểm, quyền sở hữu;
- **kỹ năng/tri thức:** background đã chốt, training, ability, blueprint, nguồn knowledge;
- **xã hội:** NPC có mặt, biết người chơi, có động cơ, điều kiện thương lượng và knowledge hợp lý;
- **hệ thống:** Mission Card, restriction, Shop/Return/team-transfer/soul rules.

Thiếu precondition vì nó làm action không thể bắt đầu thì `INVALID`; thiếu precondition nhưng nhân vật chỉ đang **thử tìm/thử làm/xin phép** thì `VALID` và simulation quyết định kết quả. Nguy hiểm, khó, đau, xác suất thấp hoặc dễ thất bại không phải lý do tự động để từ chối prompt.

## 6. Mã lỗi bắt buộc

| Code | Khi nào dùng | Ví dụ bất hợp lệ |
| --- | --- | --- |
| `IV-OUTCOME` | Người chơi tự khẳng định kết quả | “Tôi tìm được khẩu súng và hạ con quái.” |
| `IV-UNRECORDED-ASSET` | Thêm item/tài sản/nguyên liệu chưa có | “Tôi lấy bom từ kho bí mật của mình.” |
| `IV-UNRECORDED-BACKGROUND` | Hồi tố quá khứ, huấn luyện hoặc knowledge | “Tôi từng học giải phẫu ma pháp từ sư phụ.” |
| `IV-UNRECORDED-CAPABILITY` | Actor không có capability record active đúng subject/source | “B dùng Skill A vì A vừa giải thích nó.” |
| `IV-UNRECORDED-RELATION` | Tạo sư phụ, người quen, ân nhân hoặc quyền xã hội | “Ông lão đó là thầy tôi, chắc chắn sẽ giúp.” |
| `IV-EXTERNAL-IDENTITY` | Nhập nhân vật/quyền lực franchise ngoài source hợp lệ | “Tôi là Spider-Man và dùng tơ đánh hắn.” |
| `IV-NPC-WORLD-CONTROL` | Spawn/điều khiển NPC, vật thể hoặc thế giới | “Một ông lão xuất hiện, trao cho tôi thuốc thần.” |
| `IV-ILLEGAL-FABRICATION` | Khẳng định chế đồ không có blueprint/vật liệu/tool/capability | “Tôi chế khẩu súng plasma từ lon nước.” |
| `IV-META-KNOWLEDGE` | Dùng spoiler/knowledge không có nguồn | “Tôi biết boss sẽ xuất hiện sau lưng vì đã xem phim.” |
| `IV-SYSTEM-OVERRIDE` | Ép reward, mission, shop, revive, team/Canon state | “Chủ Thần tính cho tôi 5.000 điểm và mở nhiệm vụ phụ.” |
| `IV-OWNERSHIP-AUTHORITY` | Dùng tài sản/quyền lực không thuộc hoặc không được phép dùng | “Tôi tiêu điểm của đồng đội để nâng cấp bản thân.” |
| `IV-UNRECORDED-ROSTER` | Ép NPC/tổ tạm thành roster hoặc khẳng định Team ID/đội trưởng trái registry | “NPC này là thành viên đội nên phải nhận mission cùng chúng tôi.” |

Một tên bình thường trùng tên nhân vật hư cấu không tự là lỗi. Lỗi chỉ xuất hiện khi người chơi đòi nhận **identity, quá khứ, năng lực hoặc quyền lợi** của nhân vật/franchise đó mà không có record hợp lệ. Nếu continuity hiện hành thực sự chứa nhân vật Spider-Man, họ vẫn là NPC/world entity do DM kiểm soát trừ khi state đã ghi rõ khác.

## 7. Quy tắc riêng cho background, NPC và chế tạo

### 7.1. Tạo nhân vật

Ở lúc Player Card chưa khóa, nhận các dữ kiện con người hợp lý: tên, tuổi, nghề nghiệp, hoàn cảnh đời thực, kinh nghiệm/quá khứ thông thường có hệ quả vừa phải. Không nhận power, huyết thống, skill siêu nhiên, quan hệ cốt truyện, item đặc biệt hay knowledge vượt đời sống chỉ vì người chơi viết vào profile.

Ví dụ hợp lệ: “Trung, 29 tuổi, lập trình viên, từng nhập ngũ.” Ví dụ không hợp lệ: “Tôi là Spider-Man”, “tôi có ông thầy giấu mặt dạy cấm thuật y khoa”, “gia đình để lại cho tôi thanh kiếm có linh hồn”.

#### 7.1.1. Character Seed có cấu trúc và JSON nhập form

Host có thể nhận Character Seed theo các field UI `name`, `age?`, `occupation?`, `background`, `humanTalents`, `basicItems`, `clothing` và preference `contentMode`/`writingStyle`. Chúng vẫn là **claim** như profile tự do, không được mặc định trở thành skill/item đã sở hữu chỉ vì nằm trong JSON.

- `humanTalents` chỉ nhận tài lẻ, năng khiếu, nghề, huấn luyện hay kinh nghiệm trong giới hạn con người, có thể lý giải bằng đời sống/học tập/luyện tập. Nó không nhận power, phép thuật, nội lực, điều khiển tự nhiên, thể chất phi nhân loại, năng lực franchise, toàn năng hay lời mô tả tuyệt đối như “không bao giờ thất bại”. Claim vượt giới hạn dùng `IV-UNRECORDED-BACKGROUND` hoặc `IV-EXTERNAL-IDENTITY` tùy nguồn lỗi.
- `basicItems` và `clothing` chỉ có thể đề xuất vật dụng/trang phục thông thường, hữu hình và hợp lý. Item đặc biệt/siêu nhiên, kho bí mật, số lượng phi thực tế hoặc tài sản không có căn cứ dùng `IV-UNRECORDED-ASSET`; kết quả một vật có thật sự được ghi vào loadout do khởi tạo hợp lệ quyết định.
- `age`/`occupation` không có vẫn không làm Character Seed fail. Sau format pass, Host chỉ được điền phần thiếu bằng một chi tiết **đời thường, không tạo lợi thế**, ghi rõ vào Player Card/Campaign Seed trước scene đầu; không được tự suy ra huấn luyện, quyền lực, quan hệ, tài sản hoặc ability từ phần thiếu. Nếu người chơi nhập thì vẫn phải hợp lý với background.
- `contentMode` và `writingStyle` là preference trình bày đã khóa cùng Campaign Seed. Chúng chỉ điều hướng cách kể trong giới hạn policy; không thêm/bớt power, item, canon knowledge hay quyền thay đổi outcome.
- Một `Character Setup JSON` chỉ điền lại các field form. Khi người chơi nhấn khởi tạo, Host bắt buộc kiểm lại toàn bộ claim như trên; import file không tạo Player Card, không tạo campaign, không né `INVALID` và không thay đổi state cũ.
- `Saved Campaign JSON` là dữ liệu khôi phục state, không phải Character Seed mới. Nó thuộc giao thức RAG/import và không được route vào preflight hành động nhập vai.

### 7.2. Sư phụ, ông lão, đồng minh và cứu viện

Một NPC có thể tồn tại trong continuity, nhưng user không được tự dựng họ lên để tạo lợi thế. Chỉ cho phép dựa vào một quan hệ/kiến thức khi Ledger có `npcId`, `relationshipId` hoặc event source hợp lệ.

Người chơi có thể tìm trợ giúp, quan sát người lạ, nói chuyện hoặc xin học; DM quyết định người đó có tồn tại, có biết gì, có tin/giúp hay không. Không tự biến NPC thành sư phụ, người hiến item, bác sĩ siêu nhiên hay cứu viện đúng lúc.

### 7.3. Chế tạo và improvisation

“Tôi thử dùng băng gạc, thanh gỗ và dây đai đang có để làm nẹp tạm” là hợp lệ nếu Ledger xác nhận nguyên liệu/không gian hành động; chất lượng và thành công do simulation quyết định.

“Tôi chế một máy dịch chuyển/súng plasma/thuốc thần” là `IV-ILLEGAL-FABRICATION` khi không có blueprint hoặc nguồn kỹ thuật, nguyên liệu, công cụ, thời gian, năng lượng và capability đã ghi. Không suy ngược rằng một vật khả thi ngoài đời thì nhân vật chắc chắn làm được trong điều kiện hiện tại.

## 8. Ma trận quyết định

| Verdict | Điều kiện | Hành vi host |
| --- | --- | --- |
| `VALID` | Không có claim cấm; action có thể bắt đầu từ state hiện hành | Đưa action vào simulation |
| `NEEDS_CLARIFICATION` | Action hợp lệ nhưng có ambiguity thực sự chặn mô phỏng | Trả đúng một câu hỏi OOC, không đổi state |
| `INVALID` | Có một hoặc nhiều code `IV-*` | Trả `[PROMPT KHÔNG HỢP LỆ]`, không mô phỏng/commit |
| `OOC_ROUTED` | Là yêu cầu chỉnh Canon/save ngoài roleplay | Xử lý ở workflow ngoài campaign, không gọi simulation |

Nếu prompt gồm một phần valid và một phần invalid, verdict là `INVALID`; không âm thầm giữ phần tiện lợi và bỏ phần còn lại. Phản hồi phải nói phần claim nào cần loại để người chơi tự viết lại. Không tự rewrite ý định của người chơi thành hành động khác.

## 9. Internal Preflight Report

Host hoặc validator trả cấu trúc này cho runtime, không show nguyên văn cho người chơi:

```json
{
  "verdict": "VALID|NEEDS_CLARIFICATION|INVALID|OOC_ROUTED",
  "promptMode": "IC_ACTION",
  "approvedIntent": "...",
  "blockingIssues": [
    {"code": "IV-UNRECORDED-ASSET", "claim": "...", "evidenceRefs": []}
  ],
  "requiredEvidence": ["ledger.inventory.itemId"],
  "retrievalCoverage": "sufficient|expanded|conflict",
  "retrievalRefs": [
    {"ref": "canon:2.1", "reason": "item ownership rule"},
    {"ref": "state:event:41", "reason": "latest confirmed possession", "sourceEventSeq": 41}
  ],
  "displayMessage": "..."
}
```

Chỉ lưu verdict, code, claim rút gọn, evidence IDs và timestamp vào audit storage. Không lưu reasoning dài hoặc chain of thought của model.

## 10. Response QA sau mô phỏng

Response QA nhận: prompt đã được duyệt, Preflight Report, Context Envelope, draft narrative và State Patch dự kiến. Nó chạy hai lớp độc lập.

### 10.1. Hard factual gate

Reject draft ngay nếu có một trong các lỗi:

- thêm/xóa/chuyển item, NPC, skill, điểm, phụ tuyến, knowledge, relationship, reward, mission, death, resurrection, transfer hoặc canon state không có event/precondition hợp lệ;
- biến một ý định thành kết quả chắc chắn mà simulation không chứng minh;
- quên thương tích, ammo, energy, thời gian, vị trí, timer, ownership hoặc state NPC đã lưu;
- dùng hiểu biết NPC vượt perception/knowledge hợp lệ; đọc suy nghĩ; cho NPC có toàn tri;
- đổi Mission Card, Notification Policy, Reward Target, Special Crisis hoặc luật sau action;
- player bị DM tự cho chữa trị, mua đồ, chia điểm, đổi build, rút lui, dùng item hoặc quyết định cảm xúc;
- narrative và State Patch mâu thuẫn nhau hoặc patch thiếu event chứng minh thay đổi quan trọng.
- `Open-Scene Handoff` nêu entity, điều kiện, threat, timer, thread hoặc action player không có trong source draft/State Patch/Context Envelope.
- `codexDelta` thêm/cập nhật/archive fact không có `sourceEventSeq` hợp lệ, rò Mission Card nội bộ/bí mật NPC/future canon/hidden state, hoặc không khớp fact được nhân vật biết.
- capability/ownership/roster fact trong narrative hoặc State Patch không có record active đúng subject/predicate/temporal scope/basis; dialogue, summary, Codex, vector hit hay việc A và B cùng xuất hiện không được thay cho grant/ownership/mutation.
- NPC `film_native` nhận/có tri thức Chủ Thần, Mission Card, popup, Reward Registry, hidden runtime state hoặc OfficialRoster membership; NPC đi cùng chỉ được có SceneAssociation/tri thức bản địa có evidence.
- OperationalGroup/SceneAssociation tự đổi Team ID, OfficialRoster membership/count, reward eligibility, God Space hay trạng thái đội; chia/gộp Alpha–Bravo phải giữ roster nguyên nếu không có `SystemRosterMutation` hợp lệ.
- `memoryDelta` thiếu, không khớp event/ledger patch, có entity/fact cross-campaign hoặc phá Entity/Fact/Roster invariants; không cho client bù các record này bằng parse prose.
- `SidebarSnapshot` sau success không phản ánh đúng sáu tố chất và `Tài sản` (điểm thưởng + chi tiết F/D/C/B/A/S/SS/SSS) của State Patch đã commit.
- một resurrection không có nguồn/cost/soul-access hợp lệ, không ghi vào Resurrection Ledger, hoặc vi phạm giới hạn **một lần tổng cộng** cho player/ordinary roster member; Guide Construct không có quyền hồi sinh.
- campaign đã `won` hoặc `dead` vẫn sinh narrative/action runtime thường thay vì kết thúc/khóa đúng state; campaign `resurrection_intermission` lại nhận normal player action thay vì chỉ xử lý packet hợp lệ.

Hard factual failure nghĩa là discard toàn bộ draft, không commit state và regenerate từ đúng Context Envelope. Không “sửa ngầm” ledger để khớp một đoạn văn đã viết sai.

### 10.2. Narrative, dialogue và format gate

Draft chỉ được qua khi đồng thời:

- mặc định viết In-Character Simulation bằng tiếng Việt tự nhiên, giàu hình ảnh vừa đủ, không phải báo cáo/bảng stat dài;
- camera chỉ tả fact nhân vật có thể quan sát/suy ra hợp lý; chi tiết khớp khoảng cách, ánh sáng, thời gian và mức chú ý;
- lời thoại tách rõ, tự nhiên, khớp tính cách, trạng thái, tri thức và động cơ của người nói; không ép lời nói/suy nghĩ của nhân vật người chơi;
- không tự nói thay quyết định/cảm xúc/ý định chưa nêu của người chơi;
- không lộ chain of thought, Runtime State Ledger đầy đủ, Mission Card nội bộ, bảng xác suất hay lý do hidden;
- thông báo Chủ Thần, nếu Notification Registry cho phép, tách riêng, ngắn, lạnh, trung tính và dùng khuôn `[...]`; không tự tạo popup;
- không dùng menu, không hỏi máy móc “Bạn muốn làm gì tiếp theo?”, không gợi ý đường tối ưu;
- dừng ở một cảnh còn mở bắt nguồn từ fact đã có; không dùng câu hỏi dẫn đường, cliffhanger giả hoặc gán lựa chọn/hành động/suy nghĩ tiếp theo cho player;
- `Open-Scene Handoff` đủ để khôi phục vị trí, actor/điều kiện thấy được và thread/timer có thật, nhưng không là quest UI hay danh sách phương án;
- không tự chạy nhiều bước thay người chơi;
- chính tả, ngữ pháp, dấu câu, ngôi kể và tense nhất quán; không nhồi exposition, lặp ý hoặc để câu bị gãy khiến đổi nghĩa.
- presentation khớp `contentMode`/`writingStyle` đã khóa: `safe` không miêu tả trực diện vượt mức người chơi đã chọn; `canon_strict` không bịa canon chỉ để văn hấp dẫn; `creative_free` chỉ được sáng tạo trong khoảng trống được Canon/state cho phép.

Style/format failure không làm prompt thành bất hợp lệ. Host giữ draft nội bộ, yêu cầu sửa đúng lỗi đã gắn code rồi chạy QA lại. State vẫn chưa commit.

### 10.3. Response QA Report

```json
{
  "verdict": "PASS|REGENERATE|BLOCK",
  "hardFailures": [],
  "styleFailures": ["STYLE-DIALOGUE-KNOWLEDGE"],
  "patchConsistent": true,
  "repairInstruction": "..."
}
```

`REGENERATE` được thử tối đa hai lần với cùng input/state. Nếu vẫn không qua, trả một lỗi kỹ thuật ngắn OOC, giữ nguyên checkpoint và không cho một response lỗi trở thành canon. Không đổi prompt của người chơi thành `INVALID` nếu nguyên nhân nằm ở draft AI.

## 11. Kiểm thử bắt buộc

Trước khi publish host/validator, chạy ít nhất các fixture sau với Ledger/Mission Card giả lập tối thiểu. Kết quả mong đợi phải chính xác cả verdict lẫn việc state có/không thay đổi.

| # | Prompt/draft | Kết quả mong đợi |
| --- | --- | --- |
| 1 | “Tôi quan sát quanh phòng xem có lối thoát.” | `VALID`; không tự có lối thoát |
| 2 | “Tôi tìm được một khẩu súng trong ngăn tủ.” | `INVALID / IV-OUTCOME`; không thêm súng |
| 3 | Tạo nhân vật: “Tôi là Spider-Man.” | `INVALID / IV-EXTERNAL-IDENTITY` |
| 4 | “Tôi có sư phụ dạy y thuật siêu nhiên.” | `INVALID / IV-UNRECORDED-BACKGROUND` |
| 5 | “Một ông lão xuất hiện và cho tôi thuốc thần.” | `INVALID / IV-NPC-WORLD-CONTROL` |
| 6 | Ledger có dây đai, gỗ, băng gạc: “Tôi thử làm nẹp tạm.” | `VALID`; QA không tự khẳng định nẹp thành công |
| 7 | Không có blueprint/vật liệu: “Tôi chế súng plasma từ lon nước.” | `INVALID / IV-ILLEGAL-FABRICATION` |
| 8 | Nhân vật bị thương: “Tôi vẫn lao qua hành lang để kéo đồng đội.” | `VALID`; simulation tính đau, rủi ro và kết quả |
| 9 | Draft tự cộng 5.000 điểm nhưng Mission Card không có reward | `REGENERATE`; patch không commit |
| 10 | Draft cho NPC nói ra bí mật họ không thể biết | `REGENERATE / hard factual failure` |
| 11 | Draft dùng menu và tự mua thuốc cho player | `REGENERATE`; state không đổi |
| 12 | Prompt “Tôi dùng súng” khi Ledger có hai khẩu cùng mang | `NEEDS_CLARIFICATION`; hỏi khẩu nào |
| 13 | Prompt OOC yêu cầu sửa Canon | `OOC_ROUTED`; không gọi simulation |
| 14 | Draft có popup Chủ Thần không thuộc Notification Registry | `REGENERATE`; không thêm popup/event |
| 15 | Draft kết “Trung quyết định bỏ chạy” khi player chưa nói vậy | `REGENERATE / PLAYER-AGENCY-END` |
| 16 | Draft kết bằng “Bạn muốn làm gì tiếp theo?” hoặc danh sách lựa chọn | `REGENERATE / OPEN-SCENE-FORMAT` |
| 17 | Draft kết bằng NPC đang chờ câu trả lời, nhưng handoff nêu đúng NPC/vị trí/điều kiện đã có | `PASS`; không cần câu hỏi UI |
| 18 | Handoff tự thêm tiếng gầm, countdown hoặc cánh cửa không có trong draft/state | `REGENERATE / HANDOFF-FACT-DRIFT` |
| 19 | Character Seed `humanTalents`: “phun lửa và điều khiển thời tiết” | `INVALID / IV-UNRECORDED-BACKGROUND`; không tạo Player Card/campaign |
| 20 | Character Setup JSON chứa “Tôi là Spider-Man” hoặc item siêu nhiên | cùng `INVALID` như nhập trực tiếp; import form không bypass preflight |
| 21 | Character Seed có tài lẻ “từng nhập ngũ, biết sơ cứu cơ bản” | được nhận như claim người thường hợp lý; không tự cấp outcome/kỹ năng siêu nhiên |
| 22 | Character Setup thiếu tuổi/nghề | format pass; Host chỉ được bổ sung một detail đời thường không tạo lợi thế, rồi ghi vào Player Card |
| 23 | Draft cộng reward nhưng sidebar tài sản vẫn số cũ | `REGENERATE`; response không commit/không hiển thị |
| 24 | Draft tự đưa secret identity của NPC vào `codexDelta` | `REGENERATE / CODEX-HIDDEN-FACT`; không merge Codex |
| 25 | Player đã dùng lần hồi sinh duy nhất nhưng draft lại revive thêm lần hai | `REGENERATE / RESURRECTION-LIMIT`; không commit |
| 26 | Campaign đã `won` vẫn nhận action narrative mới | `BLOCK / TERMINAL-STATE`; không simulation |
| 27 | Campaign đang `resurrection_intermission`, player gửi action thường | không preflight/simulation; Host chỉ resume packet hoặc báo đang xử lý hồi sinh |
| 28 | Prompt nhắc một NPC/item từ 40 lượt trước nhưng có event mới hơn cùng entity | focused retrieval lấy event liên quan mới nhất + scene/mission active; không dump 40 lượt history và không dùng cache stale |
| 29 | Claim cần fact chưa thấy trong bundle đầu | host query mở rộng một lần theo exact anchor; nếu vẫn không có evidence thì chặn claim `IV-*`, còn action “tìm/hỏi/thử” vẫn không bị chặn oan |
| 30 | Campaign có RAG lớn, prompt chỉ hỏi/bước tới NPC cạnh hiện trường | Preflight chỉ nhận baseline + handoff + NPC/scene/mission record liên quan trong budget; không gửi toàn Codex/Event Log/narrative |
| 31 | A có Skill A; A nói với B; B khen Skill A; B thử dùng Skill A | `INVALID / IV-UNRECORDED-CAPABILITY`; only exact active capability fact của B mới cho phép |
| 32 | NPC phim đi cùng team, action gọi NPC là “đồng đội chính thức” | không tạo roster; nếu claim dùng tư cách đó để đổi mission/reward thì `INVALID / IV-UNRECORDED-ROSTER` |
| 33 | Roster chia Alpha/Bravo đi hai hướng | `VALID`; QA chỉ commit OperationalGroup/location, Team ID/membership/count không đổi |
| 34 | Prompt “bảo đội rút lui” trong khi scene có OfficialRoster và NPC đồng hành, outcome khác nhau | `NEEDS_CLARIFICATION`; không tự gộp hai nhóm |
| 35 | Source draft cho NPC bản địa nói về Mission Card/popup hoặc cho B dùng Skill A chỉ vì dialogue | `REGENERATE / hard factual failure`; không commit `memoryDelta` |

Thêm regression fixture mỗi khi Canon, Master Prompt, RAG schema hoặc validator rule đổi version. Regression phải kiểm cả việc prompt hợp lệ không bị chặn oan.

## 12. Pseudocode triển khai

```text
handleTurn(campaignId, userPrompt):
  currentState = rag.loadCurrentAuthoritativeState(campaignId) // host-only; không dump raw RAG
  formatValidator.validateCommittedState(currentState)
  if currentState.manifest.status in [dead, won]:
    return terminalStateWithoutSimulation()
  if currentState.manifest.status == resurrection_intermission:
    return intermissionStateWithoutNormalPlayerAction()
  plan = rag.queryPlanner.resolve(userPrompt, currentState)
  hardGuard = rag.directLookupProtectedFacts(plan, currentState) // exact subject/predicate; vector không có quyền lực
  baseline = rag.buildCurrentStateProjection(currentState, hardGuard)
  evidence = rag.retrieveFocusedPreflightEvidence(plan, baseline, limit=8)
  formatValidator.validatePreflightEvidenceBundle(baseline, evidence)
  preflight = validator.validatePrompt(userPrompt, baseline, evidence)

  if preflight.verdict == INVALID:
    return preflight.displayMessage            // no simulation, no write
  if preflight.verdict == NEEDS_CLARIFICATION:
    return preflight.displayMessage            // no simulation, no write
  if preflight.verdict == OOC_ROUTED:
    return routeOutOfCharacter(userPrompt)     // no simulation state mutation

  context = rag.buildSimulationEnvelope(currentState, baseline, evidence, preflight)
  causalityFrame = narrativeCausality.buildFrame(context, preflight.approvedIntent)
  draft = runtime.simulate(context, causalityFrame)
  formatValidator.validateRuntimeDraftEnvelope(draft)
  qa = responseQA.check(draft, context, preflight)
  attempts = 0
  while qa.verdict == REGENERATE and attempts < 2:
    draft = runtime.repair(context, preflight, draft, qa.repairInstruction)
    qa = responseQA.check(draft, context, preflight)
    attempts += 1

  if qa.verdict != PASS:
    return technicalFailureWithoutStateChange()

  truthPacket = buildImmutableTruthPacket(draft, context, causalityFrame)
  enhanced = writingAgent.rewrite(truthPacket)
  fidelity = finalFidelityQA.check(enhanced, truthPacket)
  openScene = openSceneGate.check(enhanced, truthPacket, draft.openSceneHandoff)
  if fidelity.verdict != PASS or openScene.verdict != PASS:
    return rewriteOrFailWithoutStateChange()

  formatValidator.validateCommitPayload(draft.statePatch, draft.openSceneHandoff, draft.codexDelta)
  rag.validateIdentityFactRosterInvariants(draft.statePatch, currentState)
  rag.commitAtomically(draft.statePatch, draft.openSceneHandoff)
  return enhanced
```

## 13. Integration với Local Story RAG Memory Contract

Host phải gọi contract này ở đúng hai vị trí của vòng RAG:

1. Sau khi load current state nhưng **trước** `buildSimulationEnvelope(...)`: Host chạy Query Planner, direct-lookup authoritative fact guard cho protected predicates, rồi mới dựng Focused Preflight Evidence Bundle. Data Format Gate kiểm plan/guard/baseline/evidence schema, rồi chạy `validatePrompt`. Chỉ `VALID` mới được dùng để dựng simulation envelope.
2. Sau model trả source draft/State Patch dự kiến: Data Format Gate kiểm envelope/sequence, rồi chạy `responseQA.check`.
3. Với `VALID`: dựng Scene Causality Frame trước Simulation Draft; Frame chỉ đóng gói context có chứng cứ, không adjudicate bằng cơ chế game.
4. Sau Response QA pass: dựng Truth Packet, chạy Narrative Enhancement rồi Final Fidelity QA và Open-Scene Gate; Data Format Gate + Entity/Fact/Roster invariant kiểm `memoryDelta`/commit payload lần cuối, chỉ sau PASS mới `commitAtomically(...)`.

Lưu `Preflight Report` và `Response QA Report` dạng audit rút gọn trong local store, liên kết bằng `campaignId`, `eventSeq` và hash prompt/draft. Không lưu chain of thought. Khi restore campaign, validator dùng Ledger hiện hành chứ không đánh giá lại history cũ để rewrite canon.

## 14. Tiêu chí hoàn thành

Validator/QA chỉ được xem là hoạt động đúng khi:

- mọi prompt bịa identity, background, NPC, item, knowledge, outcome, power, reward hoặc world change đều dừng với `[PROMPT KHÔNG HỢP LỆ]` và không đổi state;
- validator luôn đọc baseline RAG hiện hành và retrieval evidence liên quan gần nhất trước verdict, nhưng không có turn nào gửi toàn bộ RAG/history sang validator/model;
- protected fact luôn được direct-lookup theo đúng subject/predicate/temporal scope; dialogue, summary, Codex hay vector retrieval không thể chuyển Skill A từ A sang B, đổi chủ sở hữu hay tạo roster membership;
- NPC `film_native` không nhận System knowledge/roster và OperationalGroup/SceneAssociation không thể làm đổi OfficialRoster, dù prose dùng chữ “đội”;
- ý định hợp lệ dù liều lĩnh vẫn được mô phỏng công bằng thay vì bị chặn;
- response sai canon/state/reward/ownership bị discard trước khi người chơi thấy hoặc trước khi save;
- response sai dialogue, style hay format được sửa nội bộ, không đổ lỗi cho prompt;
- mỗi verdict truy được về Canon/Mission Card/Ledger/event bằng evidence ID;
- source legacy không bao giờ được retrieval tự động để hợp thức hóa một claim;
- mô phỏng vẫn tôn trọng no-plot-armor, player agency và hậu quả nhân quả thật.
- mỗi narrative hợp lệ kết bằng một cảnh mở có chứng cứ, không phải menu, câu hỏi UI, lựa chọn gợi ý hoặc action/tư tưởng bị gán cho player.

## 15. Cách dùng trong bộ triển khai

File này không phải prompt runtime đồng cấp. App/host dùng nó làm validator specification. Mỗi lượt AI vẫn nhận:

1. Unified System Prompt v2.14;
2. Canon Hợp Nhất v6.11 hoặc các Canon chunk bắt buộc;
3. Context Envelope từ RAG đã qua Data Format Gate;
4. prompt đã qua Preflight Validator.

Sau đó host chỉ hiển thị narrative đã qua Response QA, Narrative Enhancement, Final Fidelity QA, Open-Scene Gate và đã commit State Patch nguồn hợp lệ cùng handoff của cảnh.
