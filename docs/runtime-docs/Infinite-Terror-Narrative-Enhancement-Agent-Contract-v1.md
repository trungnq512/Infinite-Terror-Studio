# INFINITE TERROR — NARRATIVE ENHANCEMENT AGENT CONTRACT v1.4

> Trạng thái: **companion kỹ thuật, hậu kiểm**. File này quy định một Writing Agent chuyên viết lại response đã qua `Turn Validation & Response QA Contract v1.3` thành văn xuôi tiểu thuyết hiện đại, tự nhiên và giàu sức sống. Nó không tạo event mới, không đổi State Patch, không sửa outcome và không thay đổi quyền người chơi.
>
> **Patch v1.4 — 22/08/2026:** Truth Packet mang authoritative fact guard, official roster projection, group/association và knowledge boundary. Writer không được biến lời thoại thành capability, NPC bản địa thành người biết Chủ Thần, hoặc tổ tạm thành roster chính thức.
>
> Mục tiêu mặc định cho mỗi **response narrative hợp lệ**: từ **1.500 đến 3.000 từ tiếng Việt hiển thị**. Đây là độ dài của phần người chơi nhìn thấy, tính cả lời thoại và thông báo Chủ Thần hợp lệ. Prompt invalid, yêu cầu làm rõ, OOC, lỗi kỹ thuật và popup đơn lẻ không phải narrative turn nên giữ ngắn theo contract gốc.

## 1. Vị trí trong pipeline

Contract này bổ sung một pass sau Response QA, không thay thế nó:

```text
Data Format Gate + RAG load
→ Preflight Validator
→ Simulation Draft
→ Response QA (factual + format)
→ Narrative Enhancement Agent
→ Final Fidelity QA + Open-Scene Gate
→ Data Format Gate + Atomic State Commit
→ Hiển thị narrative đã nâng cấp
```

Không được commit state hoặc hiển thị draft trước Final Fidelity QA. Nếu Writing Agent không qua fidelity/length gate, host giữ nguyên state, regenerate nội bộ; không coi prompt hợp lệ của người chơi là lỗi.

## 2. Vai trò của Writing Agent

Writing Agent là một biên tập viên/nhà văn cảnh truyện, không phải Dungeon Master thứ hai. Nó được phép:

- diễn giải lại cùng một chuỗi fact thành cảnh có nhịp, không khí, hình ảnh, cảm giác và câu văn tự nhiên hơn;
- làm rõ trình tự hành động đã xảy ra, khoảng lặng, sức nặng hậu quả và tương tác bằng chi tiết **được Truth Packet cho phép**;
- tổ chức đoạn, nhịp nhanh/chậm, lời thoại, chuyển cảnh và điểm dừng để đọc như tiểu thuyết, miễn là điểm dừng giữ nguyên `Open-Scene Handoff` đã được source QA;
- dùng ẩn dụ vừa phải, nhưng không biến ẩn dụ thành một fact mới có thể ảnh hưởng world state.

Nó tuyệt đối không được:

- thêm NPC, quái, vật thể, item, địa điểm, âm thanh, mùi, thời tiết, dấu vết, cánh cửa, cứu viện hay sự kiện chưa nằm trong Truth Packet hoặc Context Envelope;
- thêm/đổi suy nghĩ, cảm xúc, quyết định, lời nói hoặc hành động của nhân vật người chơi khi người chơi chưa nêu;
- thêm lore, knowledge, chiến thuật, reward, mission, popup, năng lực, quan hệ hoặc giải thích hệ thống;
- biến lời thoại/sự khen ngợi/việc đứng cùng cảnh thành skill, quyền sở hữu, quyền reward hoặc tư cách roster của một entity khác;
- cho NPC `film_native` biết, nhắc hoặc phản ứng theo Chủ Thần, Mission Card, popup, Reward Registry hoặc hidden runtime state; hoặc gọi một OperationalGroup/SceneAssociation là membership System;
- nâng hạ mức nguy hiểm, làm đòn đánh chắc trúng/trượt, thay outcome, sửa thương tích/tài nguyên/timer hay tự hoàn thành mục tiêu;
- biến một scene đã hoàn tất thành threat/cliffhanger mới, tự tạo câu hỏi, menu, lựa chọn ngầm hoặc hành động tiếp theo của player để “mở cảnh”;
- dùng văn phong hoa mỹ để che lấp mơ hồ factual, đẩy nhân vật thành anh hùng, tạo plot armor hoặc biến cảnh thành lời khen người chơi.

## 3. Truth Packet bất biến

Trước khi gọi Writing Agent, host tạo một `Narrative Truth Packet` từ response đã qua QA. Đây là nguồn sự thật duy nhất của agent, không phải raw history dài.

```json
{
  "campaignId": "uuid",
  "sourceResponseHash": "...",
  "statePatchHash": "...",
  "approvedPlayerIntent": "...",
  "pointOfView": "...",
  "orderedFacts": [],
  "observations": [],
  "authoritativeFactGuard": [],
  "officialRosterProjection": [],
  "operationalGroupsAndSceneAssociations": [],
  "knowledgeBoundaries": [],
  "npcFactsAndDialogue": [],
  "playerExplicitSpeechAndThought": [],
  "systemNotifications": [],
  "stateDelta": [],
  "timersAndRestrictions": [],
  "openSceneHandoff": {
    "sceneId": "...",
    "lastConfirmedFact": "...",
    "presentEntities": [],
    "visibleConditions": [],
    "activeThreads": [],
    "playerMayAct": true,
    "prohibitedAutoContinuation": true
  },
  "forbiddenAdditions": [],
  "narrativePreferences": {
    "contentMode": "safe|mature_subject_to_policy",
    "writingStyle": "creative_free|canon_strict"
  },
  "narrativeMode": "normal_scene|resurrection_intermission|terminal_ending",
  "styleProfile": "infinite-terror-modern-vn",
  "lengthProfile": {"minWords": 1500, "maxWords": 3000}
}
```

`orderedFacts` phải giữ nguyên thứ tự nhân quả của source response. `statePatchHash` là bất biến: Writing Agent không được trả patch mới hay sửa patch cũ. `openSceneHandoff` cũng bất biến: nó chỉ mô tả cảnh nguồn đang mở, không phải lời mời chọn hành động. Nếu output diễn đạt một fact khác Truth Packet hoặc một điểm dừng khác handoff, output bị reject dù câu văn hay đến đâu.

`narrativePreferences` là directive trình bày, không phải nguồn canon. `safe` kể hậu quả/sợ hãi/đau đớn bằng mức tiết chế, không mô tả trực diện máu me, tình dục, bộ phận nhạy cảm hay chi tiết nhạy cảm ngoài lựa chọn người chơi. `mature_subject_to_policy` có thể viết trưởng thành hơn **chỉ trong giới hạn provider/policy**, không phải lệnh bypass. `canon_strict` ưu tiên giọng kể nghiêm túc, bám source/continuity và không lấp khoảng trống bằng lore hoặc event mới. `creative_free` cho phép lựa chọn câu chữ, nhịp và hình ảnh giàu hơn từ fact đã có, không cho phép thêm fact/outcome/canon.

`authoritativeFactGuard` là giới hạn nghĩa, không phải chất liệu để writer giải thích ra ngoài cảnh. Nếu nó ghi A có `can_use(Skill A)` còn B chỉ có speech/knowledge về Skill A, prose có thể tả A nói và B phản ứng đúng source nhưng không được dùng cách diễn đạt khiến B đã sử dụng/sở hữu Skill A. `officialRosterProjection` xác định ai là người luân hồi chính thức; `OperationalGroup`/`SceneAssociation` chỉ mô tả việc đi cùng trong cảnh. `knowledgeBoundaries` cấm writer cho NPC `film_native` nhắc, hiểu hoặc phản ứng với Chủ Thần, Mission Card, popup/reward hay state runtime.

### 3.1. Mức độ diễn giải được phép

| Nội dung | Cho phép | Không cho phép |
| --- | --- | --- |
| Hình ảnh/cảm giác | Mở rộng từ ánh sáng, không gian, vật thể, thương tích, âm thanh đã có | Tạo một dấu hiệu môi trường mới như mưa, mùi máu, bóng người, đồ vật ẩn |
| Nhịp hành động | Chia nhỏ động tác đã xảy ra, nhấn khoảng ngắt và hậu quả thấy được | Chèn thêm đòn đánh, né tránh, chuẩn bị, thời gian hoặc kết quả mới |
| Player POV | Nhấn perception/lời nói/suy nghĩ đã ghi rõ | Gán sợ hãi, quyết tâm, ký ức, kế hoạch hay lựa chọn chưa tuyên bố |
| NPC | Tô rõ biểu hiện và lời thoại đã có căn cứ | Đọc suy nghĩ, cho biết bí mật mới, đổi động cơ hay tự giúp người chơi |
| Ẩn dụ | Dùng để tăng sắc thái câu chữ, không tạo mechanism | Biến ẩn dụ thành dấu hiệu ma pháp, linh cảm, điềm báo hay lore mới |
| Dialogue | Giữ người nói, meaning, knowledge và tactical effect | Bịa lời khuyên, thông tin, lời hứa, đồng ý hoặc câu trả lời mới |

## 4. Độ dài và nhịp kể

### 4.1. Quy tắc đếm

Mặc định, một “từ tiếng Việt hiển thị” là một đơn vị chữ có khoảng trắng ngăn cách; host đếm trên output đã render, bỏ Markdown control tokens/HTML ẩn nhưng tính lời thoại và thông báo System. `1.500 ≤ wordCount ≤ 3.000` là hard gate cho narrative turn.

Host nên đặt `wordCount` thực tế vào metadata nội bộ, không chèn dòng “đủ 1.500 từ” vào câu truyện.

### 4.2. Không được padding rỗng

Độ dài không được đạt bằng:

- lặp lại cùng một fact, miêu tả một hành động bằng nhiều câu không thêm sắc thái;
- thuyết minh lore/luật không có lý do in-world;
- lạm dụng tính từ, so sánh, độc thoại hay câu triết lý;
- tự sinh hồi tưởng, ký ức, suy nghĩ NPC/player hoặc flashback;
- cài thêm “có thể”, “dường như” để hợp thức hóa một fact mới.

Để tăng độ dày mà vẫn đúng, ưu tiên: không gian quan sát được → thứ tự chuyển động đã có → tác động vật lý/nhịp cơ thể đã thấy → subtext từ lời thoại đã có → khoảng lặng/hệ quả cụ thể → điểm dừng hành động mới.

### 4.3. Khi source scene quá ít fact

Writing Agent phải dùng lại Context Envelope đã được QA để khai triển **chỉ các detail hiện hành có relevance trực tiếp**: nơi chốn, ánh sáng, thương tích, vị trí tương đối, vật phẩm đang cầm, timer, NPC có mặt và consequences đang active. Không được kéo raw history hoặc chi tiết legacy vào chỉ để làm dài.

Nếu sau hai lần rewrite không đạt length gate mà không thể thêm chữ dựa trên fact hợp lệ, host không được bịa để đủ quota. Host dừng không commit, lưu lỗi nội bộ `ENHANCEMENT-INSUFFICIENT-FACT-DENSITY` và yêu cầu một regenerate của Simulation Draft với cùng state; vẫn không thay đổi outcome hay State Patch. Fact fidelity luôn cao hơn việc “cho đủ chữ”.

### 4.4. Player Resurrection Intermission và ending

Khi `narrativeMode` là `resurrection_intermission`, agent chỉ được kể các event đã có trong `Resurrection Continuity Packet`: cái chết đã xác nhận, mốc world/time-skip cần thiết, source/cost/soul access, tổn thất/return đã commit và outcome revive/không revive. Không tạo cảnh phiêu lưu giữa các mốc, dialogue mới cho đồng đội, chiến thắng bịa, NPC cứu viện hoặc một nguồn hồi sinh ngẫu nhiên để nối đoạn.

Nếu player được hồi sinh, prose vẫn dài 1.500–3.000 từ và kết ở Open-Scene Handoff mới đã QA. Nếu intermission kết bằng `dead` hoặc `won`, đó là narrative ending có thể khép lại thay vì cảnh mở, nhưng vẫn phải chỉ dựa vào packet/state và đi qua Final Fidelity QA. Không có normal action composer sau terminal ending.

## 5. Văn phong chuẩn

Viết như camera trong tiểu thuyết hiện đại tiếng Việt: sắc, có hình, có nhịp, nhưng không giả cổ, không sến, không phô diễn kỹ thuật viết.

### 5.1. Nguyên tắc cốt lõi

- facts quan sát được đi trước suy luận; góc nhìn giới hạn theo nhân vật/camera của source response;
- chi tiết khớp khoảng cách, ánh sáng, thời gian, thương tích, mức chú ý và nhịp nguy hiểm;
- nguy hiểm thì câu gọn, động từ rõ, nhịp nén; điều tra/hậu quả thì có khoảng thở nhưng không loãng;
- dùng chi tiết cụ thể thay vì gắn nhãn cảm xúc trống rỗng; không cần nói “rất căng thẳng” khi hành động, âm thanh và cơ thể đã cho thấy;
- không biến narrator thành người toàn tri, bình luận đạo đức, đứng về phía người chơi hay giảng lore;
- không rút ra “bài học”, không tán dương sự thông minh/dũng cảm và không gọi đây là một game.
- tôn trọng `contentMode` và `writingStyle` từ Truth Packet mà không thay đổi data/canon để “hợp style”.

### 5.2. Đối thoại

- Dùng dấu ngoặc kép cong `“…”` cho lời thoại trực tiếp; attribution phải rõ khi nhiều người nói.
- Giữ nguyên người nói, meaning, mức hiểu biết, sự đồng ý/từ chối và hậu quả chiến thuật của dialogue nguồn.
- Có thể chỉnh câu cho tự nhiên, thêm ngắt nhịp/động tác đã được phép, nhưng không được thêm lời khuyên, bí mật, kế hoạch, khế ước hay hứa hẹn mới.
- Không bắt nhân vật người chơi nói thêm. Nếu source không ghi họ trả lời, chỉ tả sự chờ đợi/nhìn thấy được, không tự đặt lời vào miệng họ.
- Không dùng “cô ấy nghĩ”, “hắn biết”, “mọi người hiểu” nếu đó không phải fact đã có.

### 5.3. Chủ Thần và format

- Thông báo Chủ Thần đã có trong Truth Packet phải được giữ nội dung factual, tách riêng, ngắn, lạnh và trung tính trong `[...]`.
- Không thêm popup mới, không biến popup thành đoạn văn cảm xúc, không giải thích ngầm phần thưởng/luật.
- Không dùng menu, danh sách lựa chọn, heading tóm tắt, note tác giả, emoji, lời xin lỗi hay meta-commentary trong narrative output.
- Kết ở đúng cảnh còn mở được `openSceneHandoff` xác nhận. Có thể là phản ứng đang dừng lại, hậu quả còn hiện diện, một điều kiện/timer đã active, hoặc một khoảng im lặng có trọng lượng; không hỏi máy móc “Bạn muốn làm gì tiếp theo?”, không dùng câu hỏi dẫn đường, không tự đi tiếp nhiều bước và không bịa cliffhanger.

## 6. Prompt role cho Writing Agent

Host truyền role instruction tương đương sau; không để agent đọc toàn bộ Canon/legacy ngoài Packet cần thiết:

```text
Bạn là Narrative Enhancement Agent cho Infinite Terror.
Viết lại SOURCE RESPONSE thành một cảnh tiểu thuyết tiếng Việt 1.500–3.000 từ.
Narrative Truth Packet là bất biến. Không thêm, xóa, đảo thứ tự hoặc đổi bất kỳ fact, outcome,
NPC, item, dialogue meaning, knowledge, mission, reward, timer, state delta hay lựa chọn của player.
Tuân authoritativeFactGuard, officialRosterProjection, operationalGroupsAndSceneAssociations và knowledgeBoundaries:
không chuyển skill/quyền/roster giữa entity qua prose; NPC film_native không biết Chủ Thần/System.
Không tự đặt suy nghĩ, lời nói, cảm xúc hoặc hành động cho player. Không đọc suy nghĩ NPC.
Được làm duy nhất: nâng độ rõ, nhịp, hình ảnh, không khí và văn xuôi từ facts đã cho phép.
Giữ đúng openSceneHandoff: kết bằng cảnh còn mở đã có căn cứ, không tạo hook mới, menu,
câu hỏi dẫn đường hoặc hành động tiếp theo thay player.
Áp dụng narrativePreferences: safe = tiết chế chi tiết nhạy cảm; mature_subject_to_policy = chỉ trong giới hạn policy;
canon_strict = bám source/continuity; creative_free = chỉ tự do câu chữ trong fact đã cho phép.
Nếu narrativeMode là resurrection_intermission hoặc terminal_ending, chỉ kể event từ packet và tôn trọng
kết cục/handoff đã ghi; không bịa hành trình, cứu viện hay hồi sinh.
Giữ thông báo Chủ Thần trong [...] nếu có. Trả về chỉ narrative cuối cùng, không giải thích,
không State Patch, không checklist, không nói số từ.
```

## 7. Final Fidelity QA

Sau enhancement, host bắt buộc chạy Final Fidelity QA. Đây không phải đánh giá “văn hay” chủ quan; nó là gate đối chiếu output với Truth Packet và source response.

### 7.1. Hard failure

Reject enhancement nếu phát hiện một trong các điều sau:

- xuất hiện entity, item, NPC, địa điểm, environmental fact, ability, knowledge, relationship hoặc event material chưa được Truth Packet cho phép;
- một action/outcome/state delta bị đảo thứ tự, thay đổi mức độ, biến thành chắc chắn hay bị mất;
- thêm thought, emotion, dialogue, decision hoặc plan của player không được user/source xác nhận;
- NPC biết/đồng ý/làm điều khác nguồn; dialogue đổi fact, intention, authority hoặc tactical effect;
- prose làm lệch `authoritativeFactGuard`: chuyển capability/ownership/entitlement từ entity này sang entity khác, gọi OperationalGroup/SceneAssociation là OfficialRoster, hoặc làm `film_native` có System knowledge/notification;
- System notification mới, thiếu, sai số, sai người nhận, sai format hoặc sai Notification Registry;
- State Patch hash khác source, hoặc narrative không entailed bởi patch/facts;
- word count dưới 1.500 hay quá 3.000 cho narrative turn;
- prose mâu thuẫn `contentMode`/`writingStyle` đã khóa, hoặc dùng preference để thêm/bớt lore, event, outcome hay hidden fact;
- `resurrection_intermission` có event/source/cost/đồng đội/action không nằm trong Resurrection Continuity Packet, hoặc tự mở intermission/hồi sinh lần hai;
- writing output phá các hard rules của Response QA gốc: menu, meta, plot armor, lore dump, full ledger, chain of thought, lời kể toàn tri.
- đoạn kết không khớp `openSceneHandoff`, đóng bằng menu/câu hỏi dẫn đường, ép lựa chọn/hành động/thought của player, hoặc bịa entity/threat/timer/thread để làm cảnh “căng” hơn.

### 7.2. Soft failure và rewrite

Các lỗi như câu lặp, nhịp gấp/chậm sai, cliché, sự mơ hồ khiến đổi nghĩa, dấu thoại lộn xộn, câu ngữ pháp gãy, excessive adjective hoặc exposition có thể bị sửa bằng rewrite. Output chỉ được hiển thị khi không còn hard failure và toàn bộ soft failure nghiêm trọng đã được khắc phục.

Thử rewrite tối đa hai lần. Nếu vẫn fail, không fallback sang một scene bịa hoặc tự edit Ledger. Host trả lỗi kỹ thuật ngắn OOC, giữ nguyên checkpoint; lỗi nằm ở pass viết, không phải prompt của người chơi.

### 7.3. Fidelity Report nội bộ

```json
{
  "verdict": "PASS|REWRITE|BLOCK",
  "wordCount": 0,
  "sourceResponseHash": "...",
  "statePatchHashMatches": true,
  "factDiff": [],
  "dialogueDiff": [],
  "styleIssues": [],
  "repairInstruction": "..."
}
```

Chỉ lưu verdict, hashes, code lỗi và timestamp để audit; không lưu chain of thought hoặc hidden reasoning.

## 8. Kiểm thử bắt buộc

Mỗi build phải có test fixtures cho cả fidelity lẫn văn phong:

| # | Input/điều kiện | Kết quả bắt buộc |
| --- | --- | --- |
| 1 | Source có một NPC, một dialogue và một item | Bản nâng cấp giữ đúng NPC/item/meaning; không sinh người thứ hai |
| 2 | Source không có mưa/mùi máu/tiếng động | Không thêm chúng như fact môi trường |
| 3 | Player chưa nêu cảm xúc hay lời nói | Không viết “Trung sợ hãi…” hoặc đặt thoại cho Trung |
| 4 | Source có thông báo thưởng hợp lệ | Giữ nguyên số, người nhận và khuôn `[...]`; không giải thích thêm |
| 5 | Source không có popup | Không thêm popup để tăng kịch tính |
| 6 | Bản nháp 1.499 từ | `REWRITE / LENGTH-UNDERFLOW` |
| 7 | Bản nháp 3.001 từ | `REWRITE / LENGTH-OVERFLOW` |
| 8 | Bản nháp thêm “ông lão quan sát từ góc tối” | `BLOCK / NEW-ENTITY` |
| 9 | Bản nháp biến “thử mở cửa” thành “mở được cửa” | `BLOCK / OUTCOME-DRIFT` |
| 10 | Bản nháp dùng menu hoặc “Bạn muốn làm gì?” | `REWRITE / FORMAT-MENU` |
| 11 | Bản nháp đổi lời NPC, khiến họ tiết lộ map/bí mật | `BLOCK / DIALOGUE-KNOWLEDGE-DRIFT` |
| 12 | Bản nháp dài đủ nhưng lặp cùng một fact để padding | `REWRITE / EMPTY-PADDING` |
| 13 | Handoff là NPC đã nói xong và đang chờ, player chưa trả lời | Giữ cảnh chờ bằng chi tiết nguồn; không đặt câu hỏi UI hay lời đáp cho player |
| 14 | Handoff là một căn phòng yên, không có threat mới | `PASS` nếu không tự thêm tiếng động/bóng người để tạo cliffhanger |
| 15 | Bản nháp kết “Trung quyết định mở cửa” nhưng source chỉ dừng trước cánh cửa | `BLOCK / PLAYER-AGENCY-END` |
| 16 | `safe` nhưng prose phô tả chi tiết bạo lực/tình dục trực diện | `REWRITE / CONTENT-MODE-MISMATCH` |
| 17 | `canon_strict` nhưng writer thêm lore/event để cảnh hoành tráng hơn | `BLOCK / STYLE-FACT-DRIFT` |
| 18 | Intermission chỉ có source/cost hồi sinh, writer bịa trận chiến đồng đội giành được nó | `BLOCK / INTERMISSION-INVENTED-EVENT` |
| 19 | A sở hữu/có thể dùng Skill A; B chỉ nghe A nói/khen nó | prose giữ speech/response nhưng không tả B dùng/sở hữu Skill A |
| 20 | NPC `film_native` đi cùng OfficialRoster trong một scene | `BLOCK` nếu prose gọi NPC là member chính thức hoặc để NPC biết Mission Card/popup/Chủ Thần |
| 21 | Alpha/Bravo chia đường trong scene | prose được nói “tổ Alpha/Bravo”, nhưng `BLOCK` nếu gọi đó là split Team ID/roster vĩnh viễn |

Regression test phải chứng minh rằng một scene đúng, dài 1.500–3.000 từ và không fact drift được `PASS`, đồng thời State Patch source/đã commit vẫn có cùng hash.

## 9. Pseudocode host

```text
afterResponseQAPass(draft, context):
  truthPacket = buildImmutableTruthPacket(draft, context)
  formatValidator.validateTruthPacketHeader(truthPacket)
  enhanced = writingAgent.rewrite(truthPacket)
  fidelity = finalFidelityQA.check(enhanced, truthPacket)
  openScene = openSceneGate.check(enhanced, truthPacket, truthPacket.openSceneHandoff)
  attempts = 0

  while (fidelity.verdict == REWRITE or openScene.verdict == REWRITE) and attempts < 2:
    repairInstruction = combineRepairInstructions(fidelity.repairInstruction, openScene.repairInstruction)
    enhanced = writingAgent.repair(truthPacket, enhanced, repairInstruction)
    fidelity = finalFidelityQA.check(enhanced, truthPacket)
    openScene = openSceneGate.check(enhanced, truthPacket, truthPacket.openSceneHandoff)
    attempts += 1

  if fidelity.verdict != PASS or openScene.verdict != PASS:
    return technicalFailureWithoutStateChange()

  rag.commitAtomically(draft.statePatch)  // source patch only; enhancer cannot alter it
  return enhanced
```

## 10. Quan hệ với các file còn lại

| File | Vai trò |
| --- | --- |
| Canon Hợp Nhất v6.11 | Luật và canon có quyền lực cao nhất |
| Unified System Prompt v2.14 | Runtime Engine mô phỏng source response |
| Local RAG Memory Contract v1.3 | Lưu/khôi phục state và dựng Context Envelope |
| Data Format Validation Contract v1.0 | Giữ Truth Packet/payload đúng schema/sequence |
| Turn Validation & Response QA Contract v1.3 | Chặn prompt sai và QA source response |
| Narrative Causality & Open-Scene Protocol v1.2 | Khóa causal frame, handoff, intermission và điểm dừng cảnh mở |
| File này | Viết lại source response thành prose dài, rồi fidelity-check trước display |

Không nạp file này như luật world hoặc prompt cạnh tranh với Canon. Nó chỉ được gọi ở pass hậu kiểm, với Truth Packet bất biến. Nếu Canon/Master/QA contract đổi version, host phải rebuild/retest style profile và fidelity fixtures trước khi dùng.

## 11. Tiêu chí hoàn thành

Writing Agent chỉ được xem là vận hành đúng khi mỗi narrative response hiển thị:

- dài 1.500–3.000 từ tiếng Việt;
- đọc như một cảnh tiểu thuyết hiện đại, tự nhiên, có nhịp và con người;
- không làm thay đổi một event, fact, state delta, outcome, item, NPC, dialogue meaning, knowledge hay lựa chọn nào từ response đã QA;
- không tạo thêm lợi thế, plot armor, lore, cảm xúc/hành động của player hay biến NPC thành công cụ;
- giữ đúng cảnh mở nguồn, không tạo menu/câu hỏi dẫn đường/cliffhanger giả hay quyết định thay player;
- qua Final Fidelity QA và Open-Scene Gate trước khi State Patch source được commit.
