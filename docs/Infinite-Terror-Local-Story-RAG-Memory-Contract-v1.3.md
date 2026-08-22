# INFINITE TERROR — LOCAL STORY RAG MEMORY CONTRACT v1.3

> Trạng thái: **companion kỹ thuật, local-first**. File này quy định cách một app/host lưu, truy xuất và bơm bộ nhớ cho campaign Infinite Terror. Nó **không** là prompt runtime đồng cấp và không thay thế `Canon Hợp Nhất v6.11` hay `Unified System Prompt v2.14`.
>
> **Patch v1.3.6 — 22/08/2026:** đồng bộ cross-contract: `memoryDelta` typed là input Memory Compiler trong atomic commit; Saved Campaign/Context Envelope/response dùng cùng Entity–Fact–Roster schema và Canon v6.11. Vector Index vẫn derived-only.
>
> Mục tiêu: một campaign có thể đóng/mở lại mà vẫn giữ đúng world state, Mission Card, quan hệ, hậu quả và luật đã khóa; AI nhận được đúng phần ký ức cần thiết ở mỗi lượt thay vì dựa vào lịch sử chat dài hoặc trí nhớ mơ hồ.

## 1. Phạm vi và giới hạn thật

- Host đọc story memory cục bộ, tạo Context Envelope cho Runtime Host, rồi lưu State Patch sau lượt.
- RAG này chỉ sở hữu dữ liệu truyện: Character/Team/World State, Mission Card, action hoặc draft hành động, narrative đã commit, event, scene, timer, NPC/quan hệ, item/reward, knowledge/Codex, world dossier, canon retrieval và checkpoint.
- RAG không sở hữu và không index: theme, UI preference, route, Provider Profile, execution binding, API key / credential / vault.

## 2. Thứ tự hiệu lực khi host dựng prompt

1. **Unified System Prompt v2.14** — controller runtime, luôn có mặt.
2. **Canon Hợp Nhất v6.11** — full text nếu context cho phép; nếu không, luôn ghim các chunk luật cứng và retrieval thêm các chunk Canon liên quan.
3. **Context Envelope hiện hành** — Campaign Seed, Mission Card, Runtime State Ledger, state world/team/NPC, timer đang chạy và Open-Scene Handoff hiện hành.
4. **Canon chunks truy xuất theo lượt** — chỉ lấy từ Canon Hợp Nhất đã băm phiên bản.
5. **Tóm tắt scene gần đây + sự kiện lịch sử liên quan**.
6. Tin nhắn mới nhất của người chơi.

## 3. Logical story stores

- `campaigns`, `campaignSeeds`, `runtimeState`, `entities`, `factAssertions`, `relationEdges`, `knowledgeStates`, `officialRosters`, `operationalGroups`, `sceneAssociations`, `missionCards`, `events`, `summaries`, `narrativeEntries`, `openSceneHandoffs`, `pendingInputs`, `canonChunks`, `worldDossiers`, `worldLineageRecords`, `catalogEntries`, `codexEntries`, `vectorChunks`, `vectorIndexes`, `checkpoints`.
