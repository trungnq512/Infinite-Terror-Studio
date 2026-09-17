# Detailed Architecture & System Design Document (v2.0.1)
## Infinite Terror Studio (Vô Hạn Khủng Bố: Không Gian Chủ Thần)

This document provides a comprehensive technical architecture and design specification for **Infinite Terror Studio**, a hardcore survival RPG and interactive webnovel engine built on **Angular 21 (Zoneless)**, **Node.js Express SSR**, and **Google Gemini Generative AI**.

---

## 1. System Overview & Core Philosophy

Infinite Terror Studio simulates the Lord God (Chủ Thần) dimension from the classic Infinite Terror franchise. Players enter lethal cinematic universes (e.g., The Hive / Resident Evil, Alien, Silent Hill, Jurassic Park, Final Destination) where every decision directly affects survival, physical exhaustion, mental stability, tactical team dynamics, and story progression.

### 1.1 Non-Negotiable System Axioms
1. **Zoneless Angular 21 (Client)**: Change detection is 100% signal-driven (`signal()`, `computed()`, `effect()`). The application has zero dependency on `zone.js`.
2. **Dual-Phase Turn Architecture (Server)**:
   - **Phase 1: Simulation Engine**: Computes deterministic physics, status changes, stamina/fatigue consumption, combat resolution, NPC agency, and multi-dimensional relationship shifts in structured JSON.
   - **Phase 2: Narrative Director**: Takes the verified simulation packet (`resolvedTurnPacket`) and synthesizes high-tension Vietnamese literary webnovel prose adhering to cinematic rules.
3. **Non-Protagonist Bias (Không coi người chơi là trung tâm)**: Teammates (Tân binh, Cựu binh) and native NPCs possess independent survival instincts, distinct personalities, fear thresholds, and tactical autonomy. They do not revolve around the player.
4. **Information as an Earned Asset**: Characters only know what they have directly observed, heard, or deduced. Unfamiliar entities are designated strictly by visible physical descriptors until identified through dialogue or actions.
5. **Canonical Lord God Currency**: The Lord God system awards two currencies exclusively:
   - **Điểm thưởng (Reward Points)**
   - **Chi tiết phụ tuyến (Side Plot Details: F, D, C, B, A, S, SS, SSS)**.
6. **Pure Model-Driven Character Personality & Trauma Dynamics (Engine V2)**: All character personality metrics (13 distinct traits) are generated and evolved dynamically. Teammates experience Inter-NPC social observation reactions (jealousy, pride, empathy, suspicion) and permanent Long-Term Personality Shifts after life-threatening trauma (horror sanity breaks, near-death experiences, heroic salvation, betrayal) with persistent trauma marks.

---

## 2. End-to-End System Topology

```
+---------------------------------------------------------------------------------------------------------+
|                                        BROWSER / CLIENT RUNTIME                                         |
|                                                                                                         |
|   +--------------------------+  Signals & Observables  +--------------------------------------------+   |
|   |  Angular 21 Zoneless UI  | <=====================> |        Core State Services (Signals)       |   |
|   |  - PlayComponent (Main)  |                         |  - HostApiService (HTTP Client)            |   |
|   |  - Quick Panel Grid      |                         |  - EntityRegistryService (NPC Signal Store)|   |
|   |  - Codex Modal & Graph   |                         |  - VoiceNarrationService (Audio TTS)       |   |
|   |  - God System Glow Box   |                         |  - StoryMemoryService (Vector Context)     |   |
|   +--------------------------+                         +--------------------------------------------+   |
+---------------------------------------------------|-----------------------------------------------------+
                                                    | HTTP POST /api/* (JSON)
                                                    v
+---------------------------------------------------------------------------------------------------------+
|                                    EXPRESS SERVER RUNTIME (SSR / API)                                   |
|                                                                                                         |
|   +-------------------------------------------------------------------------------------------------+   |
|   | App Logic & Routing (src/server/app-logic.ts, src/server/controllers/*)                         |   |
|   | - TurnController: Turn execution endpoint router                                                |   |
|   | - GenesisController: Campaign creation, initial roster & difficulty computation                 |   |
|   | - CodexController: Lore, items, gene lock, and skill lookups                                    |   |
|   +-----------------------------------------------|-------------------------------------------------+   |
|                                                   |                                                     |
|         +-----------------------------------------+-----------------------------------------+           |
|         v                                                                                   v           |
|   +------------------------------------+                             +----------------------------------+
|   |    SIMULATION RUNTIME (PHASE 1)    |                             |    NARRATIVE RUNTIME (PHASE 2)   |
|   | - DifficultyEngineService          |                             | - ArchitectCoordinatorService    |
|   | - RelationshipEngineService        |                             | - NarrativeDirectorService       |
|   | - PersonalityEngineService (V2)    |                             | - StateDeltaExtractorService     |
|   | - VectorDbService & GenesisRag     |                             | - NarrativeValidatorService      |
|   | - PromptBuilderService             |                             | - NARRATIVE_WRITER_SYSTEM_PROMPT |
|   | - SimulationModelParser            |                             |                                  |
|   +------------------------------------+                             +----------------------------------+
|                                                   |                                                     |
|                                                   v                                                     |
|                               +---------------------------------------+                                 |
|                               |  Google Gemini API (Server Proxy)     |                                 |
|                               |  - @google/genai SDK (Server-Side)    |                                 |
|                               +---------------------------------------+                                 |
+---------------------------------------------------------------------------------------------------------+
```

---

## 3. Detailed File-by-File Code & Module Breakdown

### 3.1 Server Runtime (`src/server/`)

#### 1. `src/server.ts`
- **Role**: Express Server Entry Point.
- **Port/Host**: Binds to `0.0.0.0:3000`.
- **Functions**:
  - Middleware for JSON payload parsing (`limit: '10mb'`).
  - Angular Universal SSR rendering engine for initial HTML delivery.
  - Registers API routes:
    - `POST /api/turn` -> `TurnController.handleTurn`
    - `POST /api/genesis` -> `GenesisController.handleGenesis`
    - `GET /api/codex`, `POST /api/codex/unlock` -> `CodexController`
    - `POST /api/settings/test-connection` -> Provider connection validation

#### 2. `src/server/app-logic.ts`
- **Role**: Core Game Master Server Logic (`ServerAppLogic`).
- **Key Methods**:
  - `executeTurnCycle(campaign, playerAction, options)`: Orchestrates the two-phase simulation and narrative cycle.
  - `syncNpcRegistry(existingNpcs, turnResult, eventSummary, campaign, playerAction)`: Synchronizes NPC states, invokes `RelationshipEngineService.evaluateAction()`, updates 6D relationship vectors, recalculates discrete affection stages, and appends high-impact interaction memories.
  - `checkNarrativeStateChange(campaign, currentNpc, update, playerAction)`: Discrepancy detector preventing hallucinations in NPC state mutations.

#### 3. `src/server/controllers/turn.controller.ts`
- **Role**: Turn Request Handler (`POST /api/turn`).
- **Workflow**:
  - Unpacks campaign state, character attributes, gene lock state, inventory, and player input.
  - Enforces safety validations (no empty inputs, sanitization).
  - Delegates execution to `ServerAppLogic.executeTurnCycle()`.
  - Emits response payload: `{ success: true, narrative, statePatch, npcs, notifications, codexUnlocks, debug }`.

#### 4. `src/server/controllers/genesis.controller.ts`
- **Role**: Campaign Genesis Handler (`POST /api/genesis`).
- **Workflow**:
  - Computes 11 movie difficulty ratings using `DifficultyEngineService`.
  - Instantiates initial team roster:
    - **Veteran Guide (Trương Kiệt / Veteran)**: High combat capabilities, high caution.
    - **Newbies (Tân binh)**: Dynamically scaled based on difficulty rating (7 to 20 members).
  - Generates the opening survival scene with countdown barrier (1-minute entry rule).

#### 5. `src/server/controllers/codex.controller.ts`
- **Role**: Lore, Items, and Entity Encyclopedia Handler.
- **Workflow**:
  - Handles retrieval and dynamic unlocking of discovered entities, skills, items, and rules.

#### 6. `src/server/services/relationship-engine.service.ts`
- **Role**: Dynamic Psychological and Interpersonal Relationship Engine.
- **Key Calculations**:
  - Evaluates action intent, emotional impact, and context.
  - Calculates delta updates for all 6 relationship dimensions ($\Delta A, \Delta T, \Delta R_{sp}, \Delta At, \Delta F, \Delta Re$).
  - Evaluates personality multipliers using the 13D personality vector.
  - Applies resentment dampening and repetition anti-exploit decay.
  - Generates concise Vietnamese memory descriptions for significant interactions.

#### 7. `src/server/services/difficulty-engine.service.ts`
- **Role**: 11-Dimension Movie Difficulty Engine.
- **11 Threat Dimensions Evaluated**:
  1. Horror / Supernatural index (Chỉ số quỷ dị)
  2. Apocalypse / Environmental collapse (Thế cục tận thế)
  3. Mob lethality & density (Mật độ & độ nguy hiểm quái thường)
  4. Boss / High-tier entity power (Sức mạnh Boss & thực thể tối thượng)
  5. Psychological & mental pressure (Áp lực tâm lý & ăn mòn tinh thần)
  6. Information isolation & unknown rules (Mức độ cô lập thông tin & quy tắc ẩn)
  7. Technology / Weapon restrictions (Hạn chế công nghệ & vũ khí)
  8. Time pressure / Sudden countdowns (Áp lực thời gian & đếm ngược)
  9. Friendly fire / Team conflict risk (Rủi ro nội bộ & phản bội)
  10. Lord God mission complexity (Độ phức tạp nhiệm vụ Chủ Thần)
  11. Survival barrier & terrain danger (Hiểm trở địa hình & khu vực an toàn)

#### 8. `src/server/services/prompt-builder.service.ts`
- **Role**: Context Window and Prompt Assembly Engine.
- **Workflow**:
  - Packages active statuses, stamina/fatigue, gene lock state, inventory items, squad member profiles, relationship vectors, and environmental constraints into structured Gemini system and user prompts.

#### 9. `src/server/services/ai-provider-runner.service.ts`
- **Role**: Direct SDK Gateway for Google Gemini (`@google/genai`).
- **Workflow**:
  - Manages API calls, model selection (`gemini-2.5-flash`, `gemini-2.5-pro`, `gemini-3.7-flash`), temperature tuning, and structured JSON parsing.

#### 10. `src/server/services/vector-db.service.ts` & `legacy-rag-knowledge.service.ts`
- **Role**: In-Memory Semantic Memory & Canon Lore Index.
- **Workflow**:
  - Calculates cosine similarities over semantic embeddings for context retrieval during long-running campaigns.

#### 11. `src/server/prompts/prompt-templates.ts`
- **Role**: Core System Prompt Templates.
- **Includes**:
  - `SIMULATION_SYSTEM_PROMPT`: Deterministic simulation rules, tactical combat logic, state delta schema.
  - `NARRATIVE_WRITER_SYSTEM_PROMPT`: Cinematic literary guidelines, "Show, Don't Tell", atmosphere building, strictly prohibiting ending prompts with direct questions.

#### 12. `src/server/models/relationship.models.ts`
- **Role**: Type Definitions for Psychological Dynamics.
- **Key Models**:
  - `CharacterPersonality`: 13 continuous psychological traits (`kindness`, `patience`, `pride`, `trustfulness`, `suspicion`, `empathy`, `sociability`, `romanticism`, `jealousy`, `independence`, `generosity`, `honesty`, `forgiveness`).
  - `RelationshipState`: 6 continuous relationship variables (`affection`, `trust`, `respect`, `attraction`, `familiarity`, `resentment`).
  - `SemanticAffectionStage`: 11-stage affection ladder (Levels 0 to 10).

---

### 3.2 Client Runtime (`src/app/`)

#### 1. `src/app/app.ts` & `src/app/app.config.ts`
- **App Configuration**: Registers `provideExperimentalZonelessChangeDetection()` and `provideHttpClient(withFetch())`.
- **Root Component**: Hosts the root navigation container, global alert overlays, and `<router-outlet>`.

#### 2. `src/app/app.routes.ts`
- **Routes**:
  - `/` -> `HomeComponent` (Landing Page & Quick Campaign Selector)
  - `/new-campaign` -> `NewCampaignComponent` (Character Creation & Setup Form)
  - `/play` -> `PlayComponent` (Main Story Engine & Gameplay View)
  - `/saved-games` -> `SavedGamesComponent` (Campaign Save/Load & Export)
  - `/settings` -> `SettingsComponent` (AI Model, TTS Speed, Dev Tools)
  - `/user-guide` -> `UserGuideComponent` (Manual & Survival Lore)
  - `/general-info` -> `GeneralInfoComponent` (System & Version Information)

#### 3. `src/app/features/play/play.component.ts` (Core Gameplay View)
- **State Signals**:
  - `campaignState = signal<CampaignState | null>(null)`: Full current campaign state.
  - `isLoading = signal<boolean>(false)`: Turn execution state.
  - `storyParagraphs = signal<StoryParagraph[]>([])`: Narrative history log.
  - `activeDialog = signal<string>('none')`: Active modal dialog (`missions`, `codex`, `skills`, `status`, `inventory`, `npcs`, `context_inspector`, `save_exit`).
  - `popupMessage = signal<string | null>(null)`: Floating Lord God notification modal.
  - `isDevMode = signal<boolean>(false)`: Dev mode features (AI Audit State, Rewind 1 turn, Reset to Genesis, Narrative Inline Editor).
- **Key User Interactions**:
  - `sendAction()`: Submits player action, updates signals, triggers God System banner animations, and scrolls narrative log.
  - `toggleVoiceNarration(narrative, id)`: Toggles speech synthesis narration.
  - `openDialog(dialogKey)`: Opens full-screen modal overlays for missions, inventory, NPCs, codex, status, or skills.

#### 4. `src/app/features/play/components/character-profile/`
- Displays player attributes:
  - **Sức mạnh (Strength)**, **Thân pháp (Agility)**, **Thể chất (Constitution)**, **Trí lực (Intelligence)**, **Tinh thần (Spirit)**.
  - **Gene Lock Stage (Tầng mở khóa Gen 1 - 5)** with active mental backlash tracking.
  - **Điểm thưởng & Chi tiết phụ tuyến**.

#### 5. `src/app/features/play/components/codex-graph/`
- Implements interactive **D3.js force-directed graph** visualizing relationships between the player, squad members, and native characters, with dynamic link colors based on affection tiers.

#### 6. `src/app/core/models/NPC.ts`
- Unified client model matching server structures:
  - `NPCModel`, `NpcType` (`squad_teammate`, `film_native`, `enemy_entity`), `NpcStatus` (`active`, `injured`, `separated`, `deceased`).
  - Implements `getAffectionStage(score)` mapping scores 0-100 to semantic labels and color classes.

#### 7. `src/app/core/services/host-api.service.ts`
- Angular injectable service managing HTTP communication with Express endpoints (`/api/turn`, `/api/genesis`, `/api/codex`, `/api/settings`).

#### 8. `src/app/core/services/entity-registry.service.ts`
- Signal-based client repository tracking NPC roster changes, trust levels, and affection updates in real time.

#### 9. `src/app/core/services/voice-narration.service.ts`
- Client-side SpeechSynthesis integration providing natural Vietnamese text-to-speech for story paragraphs with speed controls (x0.5 to x6.0).

---

## 4. Current UI Layout & Component Architecture

### 4.1 Left Column: Narrative Reader & Action Composer
1. **Top Bar**:
   - Campaign title.
   - **Dev Mode Actions** (when enabled in Settings):
     - `🔄 AI Audit State`: Re-syncs inventory and missions with narrative history.
     - `⏪ Thu hồi lượt`: Opens modal to rewind 1 turn or reset state to Genesis.
   - `HELL MODE` badge (animated pulse if active).
   - Turn counter (`Lượt #X`).
2. **Narrative Reader Timeline**:
   - Scrollable historical list of all turns.
   - Turn headers with player action quote.
   - `🔊 Giọng đọc` (Voice Narration) toggle button.
   - `xN` quick narration speed button.
   - `✏️ Sửa` button (Dev Mode) with RAW JSON editor and Form GUI editor.
   - Literary narrative text with atmospheric typography.
   - Lord God glowing announcement boxes (`bg-black/85`, `border-l-4 border-l-emerald-500`, `shadow-[0_0_15px_rgba(16,185,129,0.12)]`).
3. **Action Composer**:
   - Multi-line textarea for player input.
   - Intent hint guidelines.
   - `Gửi hành động ➜` button with loading state.
4. **Game Over Overlay**:
   - Triggered when character status becomes `dead`.

### 4.2 Right Column: Sidebar Snapshot & Dialog Triggers
1. **Thời gian & Địa điểm (Time & Location)**:
   - Location label with status indicator.
   - In-game timestamp.
   - Active Mission Deadline countdown badge.
2. **Thông tin nhân vật & Sáu tố chất (Character Info & 6 Attributes)**:
   - Character name and public identity.
   - Dynamic **Thể Lực (Fatigue)** bar with smooth color transitions (Emerald -> Orange -> Red).
   - 6 Attributes Grid: Trí lực, Tinh thần lực, Phản xạ thần kinh, Sức mạnh cơ bắp, Tế bào hoạt lực, Miễn dịch lực.
3. **Tài sản (Assets)**:
   - Reward Points counter (`X Điểm`).
   - 8 Side Plot Detail badges: F, D, C, B, A, S, SS, SSS.
4. **Codex & Mạng quan hệ thực thể (Sidebar Section)**:
   - Hidden by default in sidebar (`*ngIf="false"`), accessible via modal dialog.
5. **Quick Panel Buttons (2-Column Grid)**:
   - `🎯 Nhiệm vụ (X)`: Opens Missions master-detail dialog.
   - `📖 Từ điển Codex`: Opens full-screen Codex and D3 relationship graph.
   - `⚡ Kỹ năng`: Opens confirmed skills dialog.
   - `❤️ Trạng thái`: Opens health, fatigue, and gene lock status dialog.
   - `🎒 Trang bị`: Opens inventory and equipment dialog.
   - `👥 NPC (X)`: Opens teammate and native NPC profiles dialog.
6. **Lưu & Thoát Button**:
   - Full-width `💾 Lưu & Thoát chiến dịch` button.

### 4.3 Dialog Modals (`activeDialog`)
- **🎯 Nhiệm vụ (Missions)**: Dual-pane master-detail view with progress bars, main/side tags, deadlines, and goal checklists.
- **📖 Từ điển Codex**: Full-screen encyclopedia with search, category filtering (All, Lore, NPC, Item, Quest, Location, Skill, God System, Status), and interactive D3 force-directed relationship graph.
- **⚡ Kỹ năng (Skills)**: Skill tiers, bloodline powers, and martial arts lookups.
- **❤️ Trạng thái (Status)**: Physical conditions, mental backlash, and Gene Lock activation level.
- **🎒 Trang bị (Inventory)**: Item list, ammo tracking, quest items, and equipment slots.
- **👥 NPC Profiles**: Detailed teammate dossier with 11-stage affection ladder, trust, respect, psychological traits, and relationship memory logs.
- **🔍 Context Engine Inspector**: AI prompt context and state delta inspector.
- **💾 Lưu & Thoát (Save & Exit)**: Campaign save, export JSON, and lobby return.

---

## 5. End-to-End Execution Trace (Turn Lifecycle)

```
=============================================================================================================
STAGE 1: USER INTERACTION & CLIENT DISPATCH
=============================================================================================================
1. User enters action in PlayComponent textarea (e.g., "Núp sau thùng hàng, nạp đạn MP5 và yểm trợ Trương Kiệt").
2. PlayComponent.sendAction() executes:
   - Sets isSubmitting.set(true).
   - Appends temporary pending user turn entry to narrative log.
   - Calls HostApiService.submitTurn(campaignId, actionText, currentCampaignState).
3. HostApiService sends HTTP POST to /api/turn.

=============================================================================================================
STAGE 2: SERVER ROUTING & VALIDATION
=============================================================================================================
4. Express routes request to TurnController.handleTurn() in src/server/controllers/turn.controller.ts.
5. TurnController validates payload integrity and passes data to ServerAppLogic.executeTurnCycle().

=============================================================================================================
STAGE 3: PHASE 1 - SIMULATION ENGINE EXECUTION
=============================================================================================================
6. ServerAppLogic.executeTurnCycle() compiles:
   - Player combat metrics, inventory, ammo count, gene lock state.
   - Teammate and NPC status roster (affection stages, psychological states, last actions).
   - Movie environment danger level, active timers, mission parameters.
7. Prompts Gemini Model (SIMULATION_SYSTEM_PROMPT).
8. Gemini returns structured JSON containing:
   - eventSummary: Factual overview of physical events.
   - actionConsequences: Damage dealt/received, stamina cost, ammunition consumed.
   - sidebarDelta: Item updates, health changes, mental state adjustments.
   - npcUpdates: Array of NPC behavioral reactions, tactical suggestions, and delta shifts.
   - relationshipInterpretations: Intent and emotional impact breakdown for each involved NPC.
9. SimulationModelParser.parseRaw() validates and normalizes output into SimulationTurnResultModel.

=============================================================================================================
STAGE 4: PHASE 2 - NARRATIVE DIRECTOR EXECUTION
=============================================================================================================
10. ServerAppLogic constructs resolvedTurnPacket combining verified simulation facts with atmosphere rules.
11. Prompts Gemini Model (NARRATIVE_WRITER_SYSTEM_PROMPT).
12. Gemini generates literary Vietnamese narrative:
    - Depicts combat, tactical maneuvers, character expressions, and sensory details.
    - Ends naturally with open tension; never asks trailing prompt questions.
13. NarrativeModelParser.parseRaw() sanitizes the narrative text.

=============================================================================================================
STAGE 5: STATE DELTA EXTRACTION & ENTITY SYNCHRONIZATION
=============================================================================================================
14. StateDeltaExtractorService extracts and validates state mutations.
15. ServerAppLogic.syncNpcRegistry() executes:
    - For each NPC in npcUpdates:
      a. Retrieves or initializes NPC record.
      b. Invokes RelationshipEngineService.evaluateAction().
      c. Multiplies delta by personality weights and repetition dampener:
         ΔAffection = baseDelta * PersonalityMod * ResentmentDampener * (1 / (1 + 0.6 * freq))
      d. Clamps resulting values to [0, 100].
      e. Appends high-impact interactions to relationshipMemories.
      f. Updates continuous relationship vector and discrete affection stage.
      g. Evaluates Long-Term Personality Shift & Trauma: If horror sanity loss, near-death, heroic salvation, or betrayal occurs, PersonalityEngineService.applyPersonalityShift() mutates traits, records shiftHistory, and etches traumaMarks.
      h. Synchronizes updated personality traits and profiles to both campaign.npcs and campaign.newbies.
16. Turn response packet is assembled and sent back to client.

=============================================================================================================
STAGE 6: CLIENT STATE REACTIVITY & UI RENDER
=============================================================================================================
17. PlayComponent receives response:
    - Updates campaignState signal with merged statePatch and synced NPC roster.
    - Appends synthesized literary prose to storyParagraphs.
    - If God System announcement is present, displays emerald glowing alert box.
    - Updates Quick Panel grid and recomputes relationship status indicators.
    - Sets isSubmitting.set(false).
```

---

## 6. Mathematical Formulations & Mechanics Reference

### 6.1 Multi-Dimensional Relationship Vector
$$\mathbf{R} = \begin{pmatrix} A \\ T \\ R_{sp} \\ At \\ F \\ Re \end{pmatrix} = \begin{pmatrix} \text{Affection (Thiện cảm: } [0, 100]\text{)} \\ \text{Trust (Tin cậy: } [0, 100]\text{)} \\ \text{Respect (Tôn trọng: } [0, 100]\text{)} \\ \text{Attraction (Thu hút: } [0, 100]\text{)} \\ \text{Familiarity (Thân thuộc: } [0, 100]\text{)} \\ \text{Resentment (Oán hận: } [0, 100]\text{)} \end{pmatrix}$$

### 6.2 Dynamic Personality Multiplier
Given a character's AI-generated personality $\mathbf{P} \in [0, 100]^{13}$:
$$\text{PersonalityMod} = 1.0 + \left(\frac{\mathbf{P}.\text{empathy} - 50}{100}\right) + \left(\frac{\mathbf{P}.\text{kindness} - 50}{100}\right) - \left(\frac{\mathbf{P}.\text{suspicion} - 50}{100}\right)$$

### 6.3 Resentment Dampening Factor
$$\text{ResentmentDampener} = \max\left(0.1, 1.0 - \frac{\mathbf{R}.Re}{120}\right)$$

### 6.4 Repetition Anti-Exploit Scaling
To prevent repetitive interaction spamming:
$$D(n) = \frac{1}{1.0 + 0.6 \times n}$$
where $n$ is the frequency of similar actions in recent turn history.

### 6.5 Final Delta Formula
$$\Delta A = \text{suggestedDelta} \times \text{PersonalityMod} \times \text{ResentmentDampener} \times D(n)$$
$$\mathbf{R}_{\text{new}}.A = \min(100, \max(0, \mathbf{R}_{\text{old}}.A + \Delta A))$$

### 6.6 Inter-NPC Social Dynamics & Long-Term Personality Shifts (Engine V2)
1. **Inter-NPC Observation Response**:
   When an interaction occurs between Actor $A$ and Target $B$, an observer NPC $O$ evaluates social sentiment based on active traits $\mathbf{P}_O$:
   - **Jealousy Reaction**: If $\mathbf{P}_O.\text{jealousy} \ge 60$ and $A$ favors $B$, emotional state mutates ($\text{anger} + 15$, $\text{stress} + 15$, $\text{affection}_A - 10$).
   - **Pride Reaction**: If $\mathbf{P}_O.\text{pride} \ge 65$, external dismissiveness masks internal insecurity ($\text{stress} + 10$).
   - **Empathy Reaction**: If $\mathbf{P}_O.\text{empathy} \ge 65$, altruism triggers positive ripples ($\text{trust}_A + 10$, $\text{respect}_A + 10$).
   - **Suspicion Reaction**: If $\mathbf{P}_O.\text{suspicion} \ge 65$, covert actions increase defensive wariness ($\text{stress} + 15$).
2. **Long-Term Personality Shift Mutation**:
   For severe traumatic milestones $M$ (horror sanity break, near-death experience, heroic salvation, betrayal) with severity weight $W(M) \in \{0.5, 1.0, 1.5\}$:
   $$\mathbf{P}_{\text{new}}.T_i = \text{clamp}_{[0, 100]}\left(\mathbf{P}_{\text{old}}.T_i + \Delta T_i \times W(M) \times (1 + 0.02 \times \text{SanityLost})\right)$$
   Persistent trauma marks (`traumaMarks`) are permanently recorded in the profile to guide subsequent narrative writing and behavioral boundaries.

---

## 7. 11-Stage Semantic Affection Ladder

| Level | Score Range | Stage Key | Vietnamese Label | UI Color Class | Behavioral Description |
|---|---|---|---|---|---|
| **0** | `0 - 9` | `enmity` | Tử Thù / Căm Hận (Cấp 0) | `text-red-500` | Sẵn sàng hạ sát hoặc phản bội đối phương khi có cơ hội. |
| **1** | `10 - 19` | `hostility` | Thù Địch / Ghét Bỏ (Cấp 1) | `text-rose-400` | Ác cảm sâu sắc, từ chối hỗ trợ trừ khi bị cưỡng chế. |
| **2** | `20 - 29` | `distrust` | Nghi Ngờ / Đề Phòng (Cấp 2) | `text-amber-500` | Không tin tưởng, liên tục giữ khoảng cách an toàn. |
| **3** | `30 - 39` | `neutral` | Bình Thường / Lãnh Đạm (Cấp 3) | `text-stone-400` | Coi như người xa lạ tình cờ chung hoạn nạn. |
| **4** | `40 - 49` | `acquaintance` | Quen Biết Sơ Giao (Cấp 4) | `text-blue-300` | Sẵn lòng trao đổi thông tin cơ bản, bắt đầu hợp tác. |
| **5** | `50 - 59` | `friendly` | Thân Thiện / Hòa Hợp (Cấp 5) | `text-sky-400` | Đồng đội tin cậy, chủ động bọc lót trong chiến đấu. |
| **6** | `60 - 69` | `close` | Thân Thiết / Tin Cậy (Cấp 6) | `text-teal-400` | Chia sẻ vật phẩm quan trọng, đề xuất chiến thuật phối hợp. |
| **7** | `70 - 79` | `attached` | Gắn Bó / Dựa Dẫm (Cấp 7) | `text-emerald-400` | Liên kết tinh thần sâu đậm, hỗ trợ vô điều kiện khi nguy cấp. |
| **8** | `80 - 89` | `deep_bond` | Tri Kỷ / Khăng Khít (Cấp 8) | `text-indigo-300` | Đặt an nguy đối phương lên trên bản thân, thấu hiểu ý đồ. |
| **9** | `90 - 99` | `devoted` | Tận Tụy / Sinh Tử Chi Giao (Cấp 9) | `text-purple-300` | Sẵn sàng hy sinh mạng sống để bảo vệ đối phương. |
| **10** | `100` | `exceptional_bond`| Liên Kết Tuyệt Đối (Cấp 10) | `text-fuchsia-300` | Mối liên kết tâm hồn bất diệt, vượt qua mọi rào cản sinh tử. |

---

## 8. Build, Compilation & Verification Standards

- **TypeScript Type Safety**: Strict type-checking with `noEmit: true` (`npm run lint`).
- **AOT & SSR Compilation**: Full build verification with `npm run build` producing optimized production bundles in `dist/`.
- **Zero Zone.js Footprint**: Full compliance with Angular 21 zoneless architecture.
