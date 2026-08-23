# INFINITE TERROR — NARRATIVE CAUSALITY & OPEN-SCENE PROTOCOL v1.2

> Trạng thái: **companion kỹ thuật cho tiểu thuyết tương tác**. File này chuẩn hóa cách host/runtime giữ nhân quả của từng cảnh và trao lại một cảnh còn mở cho lượt viết tự do tiếp theo. Nó không phải luật world, không phải combat engine, không phải prompt viết canon và không thay thế `Canon Hợp Nhất v6.11` hoặc `Unified System Prompt v2.14`.
>
> **Patch v1.2 — 22/08/2026:** Scene Causality Frame nhận entity/knowledge boundary và phân biệt OfficialRoster với OperationalGroup/SceneAssociation. Cảnh không được chuyển năng lực qua lời thoại, biến NPC bản địa thành người của System hoặc hiểu chia tổ là tách team vĩnh viễn.

## 1. Mục đích và giới hạn

Protocol này giải quyết một vấn đề kể chuyện, không phải một vấn đề “game loop”: sau mỗi input, runtime phải biết cảnh đang ở đâu, những gì đã thật sự xảy ra, điều gì đang tiếp diễn, ai có thể phản ứng và ở đâu cần dừng để người chơi được tự do viết tiếp.

Nó bắt buộc các nguyên tắc sau:

- Người chơi có quyền tự do nêu lời nói, suy nghĩ, ý định và hành động của **nhân vật mình** bằng văn bản tự do.
- Runtime quyết định thế giới, NPC, vật lý, thời gian in-world, phản ứng và outcome theo Canon, Mission Card, state cùng nhân quả đã ghi.
- Một nỗ lực hợp lệ được quyền thất bại, thành công một phần, bị gián đoạn hoặc tạo hậu quả; protocol không dùng công thức chung để định đoạt sẵn kết quả.
- Mỗi narrative turn dừng ở một **cảnh còn mở** có căn cứ. “Còn mở” nghĩa là thế giới vẫn tồn tại và người chơi còn quyền hành động tự do, không phải một mồi câu nhân tạo.
- Điểm dừng không được tự chọn một hành động, lời nói, cảm xúc, suy nghĩ, kế hoạch hay đạo đức cho player.

Protocol tuyệt đối **không** tạo các thứ sau:

- xúc xắc, % roll, action point, lượt cố định, HP bar, combat queue hoặc công thức sát thương phổ quát;
- quest, Side Mission, Special Boss, NPC, item, cửa, tiếng động, countdown hay twist mới chỉ để cảnh “có cái kết”;
- luật canon, reward, giá Shop, khả năng, stat hoặc cách giải quyết tình huống nằm ngoài Canon/Master;
- menu, lựa chọn mẫu, “đường tốt nhất”, lời khuyên tác giả hoặc cliffhanger bắt buộc.

Nếu Canon/Master/State đã có một cơ chế cụ thể, protocol chỉ bảo toàn nhân quả của cơ chế đó; nó không diễn dịch cơ chế ấy thành hệ thống game khác.

## 2. Vị trí trong pipeline

Khi host có đủ các pass kỹ thuật, mỗi lượt hợp lệ đi theo thứ tự này:

```text
RAG / Context Envelope
→ Data Format Gate
→ Preflight Validator
→ Scene Causality Frame
→ Runtime Simulation + source draft + State Patch dự kiến + Open-Scene Handoff
→ Response QA
→ Immutable Truth Packet
→ Narrative Enhancement Agent
→ Final Fidelity QA + Open-Scene Gate
→ Data Format Gate + atomic commit State Patch + Handoff
→ hiển thị narrative
```

Nhánh `INVALID`, `NEEDS_CLARIFICATION` hoặc OOC không được đi qua Frame/simulation/commit. Cụ thể:

- `INVALID` trả đúng khuôn `[PROMPT KHÔNG HỢP LỆ]` của Validator và không làm thời gian/state đổi.
- `NEEDS_CLARIFICATION` hỏi ngắn OOC về dữ kiện thật sự thiếu, không để NPC phản ứng hộ.
- OOC được route theo Master và không biến thành một cảnh truyện.

`Scene Causality Frame` là input có cấu trúc cho Runtime Engine; `Open-Scene Handoff` là kết quả có cấu trúc từ scene đã QA. Cả hai không hiển thị như HUD, quest log hay tùy chọn cho người chơi.

`Player Resurrection Intermission` không phải normal turn, không nhận action freeform và không được dùng cho bất kỳ auto-run nào khác. Nó chỉ có thể được mở bởi luật hồi sinh ở Canon/RAG sau **cái chết thân xác đầu tiên** của player khi điều kiện linh hồn còn có thể cứu được đã được ghi.

## 3. Khung nhân quả của cảnh

### 3.1. Định nghĩa

Với một prompt `VALID`, host dựng một `Scene Causality Frame` từ **state trước lượt** và ý định đã được Validator duyệt. Frame không phán “thành công hay thất bại” trước simulation; nó chỉ ràng buộc Runtime Engine không quên những lực nhân quả đang có mặt.

```json
{
  "sceneId": "...",
  "entryStateRef": {"eventSeq": 0, "ledgerHash": "..."},
  "approvedPlayerIntent": "...",
  "continuityFacts": [],
  "currentPlaceAndPerception": [],
  "authoritativeFactGuard": [],
  "officialRosterProjection": [],
  "operationalGroupsAndSceneAssociations": [],
  "knowledgeBoundaries": [],
  "npcAgency": [],
  "activeWorldMomentum": [],
  "activeThreatsAndRestrictions": [],
  "timers": [],
  "openThreads": [],
  "hardBoundaries": [],
  "permittedCausalResponses": []
}
```

Ý nghĩa từng field:

| Field | Chỉ được chứa | Không được chứa |
| --- | --- | --- |
| `approvedPlayerIntent` | nỗ lực/lời nói/suy nghĩ mà player đã thật sự nêu | outcome, hit, NPC consent hay fact do player tự khẳng định |
| `continuityFacts` | state, canon divergence, ownership, vết thương, knowledge, vị trí đã xác nhận | lore suy đoán hoặc retcon tiện lợi |
| `currentPlaceAndPerception` | điều nhân vật có thể thấy/nghe/suy ra hợp lý ở lúc vào cảnh | toàn tri, suy nghĩ NPC, spoiler tương lai |
| `authoritativeFactGuard` | fact protected exact-subject: capability, ownership, OfficialRoster, mission/timer, death/location | suy luận từ prose, Codex, summary hay vector hit |
| `officialRosterProjection` | teamId, count/status đã kiểm, member liên quan tới scene | NPC bản địa hoặc tổ tạm bị serialize như member chính thức |
| `operationalGroupsAndSceneAssociations` | phân công Alpha/Bravo và quan hệ NPC đi cùng theo scene | Team ID, reward eligibility, God Space hoặc membership mutation |
| `knowledgeBoundaries` | scope tri thức cho player/reincarnator/NPC có mặt | System/Mission/runtime fact bị bơm cho `film_native` |
| `npcAgency` | NPC có mặt, knowledge, mục tiêu, tình trạng, giới hạn phản ứng có căn cứ | NPC biết ý định chưa bộc lộ hoặc phục vụ cốt truyện |
| `activeWorldMomentum` | event/hậu quả đã chạy: lửa đang cháy, phe đang truy tìm, mối quan hệ đang rạn, v.v. | event mới bịa để ép nhịp |
| `activeThreatsAndRestrictions` | nguy cơ, điều cấm, terrain, thương tích, restriction đã có nguồn | buff/nerf bí mật hoặc hiểm họa dựng thêm |
| `timers` | Mission timer, Special Crisis, duration hay thời lượng đã active | timer sinh ra vì user chat chậm |
| `openThreads` | lời hứa, dấu vết, nhiệm vụ đã công bố, phản ứng dang dở, hậu quả đã ghi | UI quest, checklist “nên làm”, hook mới |
| `hardBoundaries` | luật Canon/Mission/Validator không thể vượt | một lời phán outcome tùy ý |
| `permittedCausalResponses` | các **loại** hệ quả có căn cứ như “NPC có thể trả lời theo knowledge” | danh sách lựa chọn hoặc một kết quả bắt buộc |

### 3.2. Cách dựng Frame

Host thu thập theo đúng thứ tự:

1. `Open-Scene Handoff` và scene summary gần nhất để biết cảnh đã dừng ở đâu.
2. Runtime State Ledger, Entity/Fact/Knowledge guard, OfficialRoster projection, OperationalGroup/SceneAssociation, Mission Card, timer, restriction, ownership, thương tích, vị trí và tri thức liên quan.
3. Canon/Master chunks trực tiếp điều chỉnh hành động hoặc bối cảnh.
4. Event Log gần có quan hệ nhân quả; chỉ lấy fact đã xác nhận.
5. Preflight Report, để phân biệt ý định được thử với claim đã bị chặn.

Nếu bằng chứng mâu thuẫn, dùng thứ tự hiệu lực của Canon/Master; không tạo “trung bình” giữa hai state. Nếu không đủ một fact để kết luận, Runtime Engine giữ mơ hồ hoặc mô tả điều nhân vật có thể kiểm tra — không bịa một lời giải.

## 4. Quy tắc adjudication kể chuyện

### 4.1. Ý định không phải outcome

Người chơi viết “tôi thử mở khóa”, “tôi hỏi”, “tôi bắn”, “tôi chạy”, “tôi im lặng”, “tôi quan sát” là nêu **nỗ lực**. Runtime chỉ công nhận outcome sau khi cân nhắc frame: năng lực đã ghi, điều kiện vật lý, hạn chế, vị trí, tri thức, NPC agency, thời gian, đối thủ và hệ quả đang chạy.

Không được dùng protocol để biến việc này thành một bảng xác suất hoặc một cuộc tính chỉ số. Nếu tác phẩm/canon cho một cơ chế nguồn cụ thể, áp dụng cơ chế nguồn đó; nếu không, adjudicate bằng nhân quả tường minh và mức suy luận tối thiểu.

### 4.2. Nhân quả công bằng, không plot armor

- Không mặc định cho player thắng, sống sót, tìm được thứ cần hoặc thuyết phục được NPC.
- Không cố chọn kết quả tệ nhất để “khó”; kết quả tệ cũng phải có đường nhân quả từ state/frame.
- Không buff quái, nerf item, đổi NPC knowledge, sửa canon hoặc thêm cứu viện sau khi action đã bắt đầu.
- Thành công không xóa hậu quả chưa giải quyết; thất bại không tự xóa quyền thử tiếp nếu nhân vật còn khả năng làm vậy.
- Nếu một action có thể đi theo nhiều hệ quả hợp lý mà không có source phân định, runtime chọn diễn biến nhất quán với điều đã biết và ghi evidence trong State Patch, không công khai chain of thought.

### 4.3. NPC và thế giới có agency riêng

NPC chỉ phản ứng theo những gì họ cảm nhận/biết, mục tiêu, cá tính, vị trí, thời gian và năng lực đã có. Họ không được đọc prompt như toàn tri, không được tự biết state ẩn và không phải công cụ đưa player tới quest/đáp án. Với `film_native`, Frame chỉ đưa native knowledge có evidence: không có Chủ Thần, Mission Card, popup, điểm thưởng, roster hoặc hidden runtime fact. Một NPC cùng hành động chỉ được biểu diễn bằng `SceneAssociation`; họ không thành OfficialRoster vì frame/narrative dùng chữ “đội”.

Thế giới cũng có động lượng riêng: một sự kiện đã khởi động có thể tiếp tục khi in-world time hợp lý trôi. Nhưng thời gian người dùng dừng gõ, mở app sau nhiều giờ hay suy nghĩ ngoài màn hình không tự làm countdown chạy; chỉ action có thời lượng, dialogue/cảnh có thời lượng được mô tả, hoặc timer vốn active mới cho thời gian tiến.

### 4.4. Cảnh yên lặng cũng là một lượt hợp lệ

Không phải mỗi input đều phải gọi nguy hiểm, reveal, fight hoặc nhiệm vụ. Điều tra, hồi phục, quan sát, đối thoại ngập ngừng, một chuyến đi có thời lượng, hoặc chỉ sự im lặng sau hậu quả đều có thể là scene đúng nếu được state/canon nâng đỡ. Protocol ưu tiên độ thật của thế giới hơn nhịp “câu người chơi” giả tạo.

### 4.5. Ngoại lệ chặt: Player Resurrection Intermission

Thông thường, player chết không phải lý do để runtime tự chạy nhiều world/cảnh sau lưng người chơi. Canon đã chốt một ngoại lệ cụ thể để chiến dịch còn một cơ hội: nếu player chết lần đầu và `Resurrection Ledger` ghi rằng linh hồn/cơ thể vẫn có đường hồi sinh hợp lệ, host chuyển campaign sang `Player Resurrection Intermission`.

Trong intermission, host chỉ được làm ba việc có evidence:

1. time-skip qua các phần hành trình đồng đội cần thiết để họ gặp **một source hồi sinh hợp lệ trong một world thực sự đã vào**, có cost/source/soul-access rõ;
2. ghi event/summaries tối thiểu cho những outcome quyết định: world đã đi, đồng đội còn/mất, source đã tìm, giá đã trả, lý do thành công/thất bại;
3. kết ở một trong ba state: player được hồi sinh và có Open-Scene Handoff mới; hồi sinh không thể thực hiện có căn cứ; hoặc team wipe/campaign `dead`.

Host phải atomic-commit death event + `manifest.status = resurrection_intermission` trước khi chạy/khôi phục packet time-skip; nếu app đóng giữa chừng, resume chỉ từ packet/Event Log đã ghi. Không để một normal action chen vào hoặc để client hiểu đây là campaign `active`.

Không được bịa NPC cứu hộ, item hồi sinh, world phù hợp, chiến thắng của đồng đội, reward hay lựa chọn thay họ chỉ vì intermission cần kết thúc. Không có source/cost hợp lệ thì intermission không được tự hồi sinh player. Sau hồi sinh, dùng lượt hồi sinh duy nhất của player và lock `Resurrection Ledger`; một cái chết sau đó đi theo luật kết thúc thật, trừ khi Canon đã định nghĩa một ngoại lệ trước đó (không được tự thêm).

`Resurrection Continuity Packet` phải chứa `entryDeathEventSeq`, world/mission segments bị time-skip, evidence refs, roster casualties, source/cost/soul access, ledger update, `revivedAtEventSeq` nếu có, và handoff mới nếu player còn agency. Packet qua Data Format Gate + Response QA trước commit/display. Player không được xem hidden chain-of-thought hoặc toàn bộ planning đồng đội; narrative chỉ kể phần event đã trở thành fact công khai/biết được hợp lý.

## 5. Cảnh còn mở

### 5.1. Định nghĩa vận hành

Một cảnh còn mở là khoảnh khắc narrative dừng lại khi:

1. các fact/outcome của action hiện tại đã được mô tả đủ để không lửng logic;
2. không có chuỗi hành động mới bị Runtime tự chạy thay player;
3. thế giới vẫn ở một trạng thái cụ thể để player có thể tự do viết action, speech, thought hoặc im lặng tiếp theo;
4. điểm dừng có căn cứ trong source scene, state hoặc hậu quả vừa xảy ra.

Nó không yêu cầu phải có một threat. Một kết cảnh có thể là:

- phản ứng của NPC đã có mặt đang dừng lại, chờ nhưng không ép trả lời;
- hậu quả vừa xảy ra còn hiện diện trong không gian;
- một timer/restriction đã active vẫn đè lên cảnh;
- một vật thể, dấu vết hay lối đi **đã được mô tả/đã có trong state** nằm trước mắt;
- một khoảng im lặng, một căn phòng, một gương mặt, một vết thương hoặc hậu quả không được narrator tự đóng hộ.

Các ví dụ trên là **dạng cấu trúc**, không cấp quyền tự sinh NPC/vật thể/nguy hiểm vào campaign.

### 5.2. Những điểm dừng bị cấm

Không được kết narrative bằng các cách sau:

```text
“Bạn muốn làm gì tiếp theo?”
“Chọn một trong ba phương án...”
“Trung quyết định chạy đi.”             // nếu player chưa nói vậy
“Một tiếng gầm mới vang lên...”          // nếu không có source fact
“Cánh cửa bí mật từ từ mở ra...”          // nếu không có source fact
```

Cũng không được ngụy trang menu bằng một “câu hỏi tu từ” định hướng, hoặc bỏ ra ba con đường kèm nhận xét về độ an toàn/lợi ích để dẫn player đến một lựa chọn tối ưu.

### 5.3. Scene đã hoàn tất

Kể cả khi một cuộc nói chuyện, chiến đấu hay nhiệm vụ vừa kết thúc, runtime không cần dựng crisis mới. Nó có thể dừng tại hậu cảnh thực ngay sau kết quả: vị trí thật, người còn hiện diện, tài nguyên/hậu quả vừa xác nhận và bầu không khí phù hợp. Player vẫn có thể tự viết điều tiếp theo mà không cần lời hỏi của narrator.

## 6. Open-Scene Handoff

Sau source QA, Runtime trả một `Open-Scene Handoff` để RAG persist. Đây là cầu nối giữa lượt vừa kể và lượt tiếp theo, không phải nội dung hiển thị độc lập.

```json
{
  "sceneId": "...",
  "lastConfirmedFact": "...",
  "currentPhysicalPosition": "...",
  "presentEntities": [],
  "visibleConditions": [],
  "activeThreads": [
    {"sourceEventRef": "...", "kind": "timer|consequence|relationship|mission|trace", "status": "active|persistent"}
  ],
  "currentTension": "quiet|strained|urgent|critical",
  "playerMayAct": true,
  "prohibitedAutoContinuation": true
}
```

Quy tắc bắt buộc:

- Mỗi entity, condition, thread và timer trong handoff phải có evidence ID từ Context Envelope, source draft, State Patch hoặc Mission Card.
- `currentTension` là tag nhịp kể, không phải fact mới về cảm xúc của player hay mức nguy hiểm chưa có.
- `playerMayAct` luôn `true` trừ khi Canon/state thật sự xác lập nhân vật đã chết, mất ý thức hoặc không còn agency; trong `Player Resurrection Intermission`, không tạo handoff nhập vai cho đến khi player được hồi sinh hoặc campaign kết thúc. Trường hợp đó phải có evidence cụ thể, không được dùng để cưỡng ép đường truyện.
- `prohibitedAutoContinuation` phải `true`: lượt sau bắt đầu từ input mới của player, không có background auto-run chỉ vì narrator “đã treo cảnh”.
- Handoff không chứa choices, nextAction, suggestedAction, expectedAnswer, player thought/speech chưa nói, hoặc một “story beat” mà runtime muốn ép xảy ra.

## 7. Open-Scene Gate

Sau Narrative Enhancement, host chạy một gate độc lập trước commit/display. Gate kiểm tra **bản prose người chơi sẽ nhìn thấy**, bởi một Writing Agent có thể vô tình làm drift điểm dừng dù không đổi event chính.

Gate chỉ `PASS` khi tất cả đúng:

- prose khớp Truth Packet, State Patch và `Open-Scene Handoff`;
- đoạn kết không có menu, danh sách lựa chọn, câu hỏi UI, lời khuyên hay đường tối ưu;
- narrator không gán action, speech, thought, emotion, plan hoặc lựa chọn tiếp theo cho player;
- không có NPC/item/threat/timer/cảnh mới không có nguồn;
- cảnh đang mở theo nghĩa ở Mục 5, kể cả khi tone yên lặng;
- không tự mô phỏng thêm thời gian hay hành động sau fact cuối đã xác nhận.

Gate trả report nội bộ tối thiểu:

```json
{
  "verdict": "PASS|REWRITE|BLOCK",
  "handoffMatches": true,
  "hasUiQuestionOrMenu": false,
  "hasForcedPlayerContinuation": false,
  "hasInventedHook": false,
  "repairInstruction": "..."
}
```

`REWRITE` giữ nguyên source state và yêu cầu Writing Agent sửa prose. `BLOCK` giữ nguyên checkpoint, không fallback bằng cách tự bịa một đoạn kết khác. Một prompt hợp lệ của player không trở thành invalid vì lỗi ở Writer/Gate.

## 8. Tích hợp với RAG, Validator và Writer

| Thành phần | Nhận từ protocol | Không được làm |
| --- | --- | --- |
| RAG Memory v1.3 | persist/retrieve `sceneContinuity`, handoff, Entity/Fact/Knowledge guard, roster/group/association và Resurrection Continuity Packet; đưa chúng vào Context Envelope | biến handoff thành retrieval gợi ý hoặc raw chat thay state |
| Data Format v1.0 | kiểm Frame/handoff/packet/sequence trước và sau runtime | semantic-adjudicate action hoặc tự chữa payload |
| Validator/QA v1.3 | chỉ dựng Frame sau `VALID`; Query Planner/guard đã khóa subject/capability/roster trước Frame; QA source handoff/packet và gọi Gate sau Writer | đánh hành động nguy hiểm thành invalid chỉ vì outcome xấu |
| Runtime/Master v2.14 | mô phỏng trong Causality Frame và trả source handoff | đổi Frame thành dice/HP/turn engine hoặc thêm drama vô căn cứ |
| Writing Agent v1.4 | nhận handoff/knowledge boundary trong Truth Packet, làm prose kết đúng điểm dừng | tạo hook/choice/auto-action để văn hấp dẫn hơn |
| Canon v6.11 | là nguồn luật cao nhất | bị protocol ghi đè |

Trong giao diện chat thuần, AI có thể tuân thủ protocol nội bộ nếu đã nhận Context Envelope/handoff, nhưng không được nói rằng nó thật sự đã ghi localStorage, kiểm hash hay atomic-commit nếu host không cung cấp năng lực đó.

## 9. Fixture kiểm thử bắt buộc

Trước khi dùng host, kiểm ít nhất các case sau. Những ví dụ là fixture cấu trúc; chúng không tạo canon mới.

| # | Điều kiện | Kết quả bắt buộc |
| --- | --- | --- |
| 1 | Player viết “tôi thử mở khóa”, state không bảo đảm cửa mở | `VALID`; Frame có restriction liên quan; runtime không tự coi đã mở |
| 2 | Player làm hành động liều lĩnh khi đang bị thương | `VALID`; outcome theo state, không chặn để bảo vệ player |
| 3 | User mở lại campaign | Envelope có handoff của cảnh trước, không quên ai/vị trí/condition đang hiện diện |
| 4 | Cảnh yên lặng, không có threat source | Final prose không tự thêm tiếng gầm, bóng người, cánh cửa bí mật hay countdown |
| 5 | NPC vừa nói xong, source xác nhận họ đang chờ | Prose dừng tự nhiên tại sự chờ ấy, không hỏi UI và không viết lời player đáp lại |
| 6 | Mission timer đã active | Handoff có timer; thời gian chỉ tiến khi simulation có lý do in-world |
| 7 | Player dừng gõ 20 phút ngoài đời | Không tự commit event/timer change chỉ vì thời gian thực |
| 8 | Source draft có menu hoặc “Bạn muốn làm gì?” | QA/Gate `REWRITE`; state không commit |
| 9 | Writer cho player “quyết định chạy” | Gate `BLOCK/REWRITE` vì player agency drift |
| 10 | Writer tự thêm NPC/timer để tạo cliffhanger | Gate `BLOCK` vì invented hook |
| 11 | Một mission vừa hoàn tất, không có crisis mới | Cảnh hậu quả thực được phép là kết mở; không buộc dựng encounter tiếp theo |
| 12 | Toàn đội chết theo state hợp lệ | campaign `dead`; không tạo handoff cho prompt nhập vai tiếp theo |
| 13 | Player chết lần đầu, team sau đó có source/cost/soul access hồi sinh đã ghi | mở intermission có packet/evidence, dùng một revival; sau đó mới có handoff mới |
| 14 | Player chết lần đầu nhưng team không có source hồi sinh hợp lệ | không tự spawn cứu viện/thuốc; kết theo fact đội còn sống hay wipe |
| 15 | Player đã hồi sinh một lần rồi chết nữa | không mở intermission thứ hai; xử lý theo ending/dead state có căn cứ |
| 16 | A biết/có Skill A, B chỉ nghe A nói về nó | Frame guard ghi capability của A và speech/knowledge của B riêng; Runtime không để B dùng skill |
| 17 | NPC phim cùng đi cùng tổ Alpha | Frame có `SceneAssociation` + native knowledge, không có OfficialRoster edge/System fact |
| 18 | OfficialRoster chia Alpha/Bravo đi hai hướng | Frame cập nhật OperationalGroup/location, giữ nguyên Team ID/membership/count |
| 19 | Prompt “đội rút” mơ hồ giữa roster và nhóm hiện trường | Frame không dựng cho tới `NEEDS_CLARIFICATION` hoặc intent đã resolve |

## 10. Pseudocode host

```text
handleValidTurn(context, approvedIntent):
  formatValidator.validateEnvelope(context)
  frame = causality.buildFrame(context, approvedIntent)
  sourceDraft = runtime.simulate(context, frame)
  formatValidator.validateRuntimeDraftEnvelope(sourceDraft)
  sourceQA = responseQA.check(sourceDraft, context, frame)
  if sourceQA != PASS:
    return regenerateOrFailWithoutStateChange()

  truthPacket = buildImmutableTruthPacket(sourceDraft, context, frame)
  enhanced = writingAgent.rewrite(truthPacket)
  fidelity = finalFidelityQA.check(enhanced, truthPacket)
  openScene = openSceneGate.check(enhanced, truthPacket, sourceDraft.openSceneHandoff)
  if fidelity != PASS or openScene != PASS:
    return rewriteOrFailWithoutStateChange()

  formatValidator.validateCommitPayload(sourceDraft.statePatch, sourceDraft.openSceneHandoff, sourceDraft.codexDelta)
  rag.commitAtomically(sourceDraft.statePatch, sourceDraft.openSceneHandoff)
  return enhanced
```

`regenerateOrFailWithoutStateChange()` không được tự sửa ledger để làm output pass. Các retry dùng cùng Context Envelope/approved intent, trừ khi host phát hiện conflict và cần reload state mới nhất.

```text
handlePlayerDeath(context, deathEvent):
  if context.resurrectionLedger.playerUsed or deathEvent.soulIrrecoverable:
    return resolveTerminalOrDeadStateWithoutNormalHandoff()
  packet = runtime.resolveResurrectionIntermission(context, deathEvent)
  formatValidator.validateResurrectionPacket(packet)
  responseQA.checkResurrectionPacket(packet, context)
  if packet.revived:
    rag.commitAtomically(packet.statePatch, packet.openSceneHandoff)
    return packet.publicNarrative
  return commitOnlyEvidenceBackedOutcomeOrTerminalState(packet)
```

## 11. Tiêu chí hoàn thành

Protocol được xem là vận hành đúng khi mỗi lượt narrative hợp lệ:

- phản ứng với action freeform bằng nhân quả có nguồn, không bằng game mechanics áp đặt;
- không làm mất continuity về địa điểm, actor, condition, timer, hậu quả và thread;
- không để player bị narrator điều khiển;
- không cần hỏi “làm gì tiếp theo” hoặc đưa menu để tiếp tục;
- dừng ở một khung cảnh thực, còn mở, không cliffhanger giả và có thể được khôi phục chính xác ở lượt sau;
- chỉ dùng `Player Resurrection Intermission` trong ngoại lệ Canon đã khóa, một lần duy nhất cho player, có packet/evidence và không bịa đường hồi sinh;
- chỉ commit state/handoff sau toàn bộ QA, fidelity và Open-Scene Gate pass.
