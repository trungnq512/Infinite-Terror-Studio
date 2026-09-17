# AI Context Assembly & Token Optimization Architecture

## 1. Overview & Objectives

This architecture document specifies the **5-Layer Context Assembly Engine** for the Infinite Terror text RPG application, designed to support arbitrarily large canon, lore, codex entries, and campaign narratives on **Google Gemini free-tier rate limits (TPM / RPD)** while preserving 100% story consistency and physical realism.

### Core Objectives:
1. **Never send monolithic dumps**: Replace whole-database prompts with selective, ranking-based retrieval.
2. **Predictable Token Budgets**: Dynamically partition the input context across 5 distinct layers within strict per-model token ceilings (defaulting to 8,192 input tokens for Gemini 2.5 Flash).
3. **Gemini Context Caching Optimization**: Keep the Stable System Instruction (Layer 1) byte-for-byte identical across turns to maximize Gemini prefix caching hits and minimize TPM consumption.
4. **Hierarchical Story Memory**: Maintain recent turns verbatim (turns N-3 to N), structured semantic memory for key facts/NPCs, and compressed rolling summaries for historical context.
5. **Robust JSON Repair & Zero API Leakage**: Validate all structured state deltas with fallback JSON sanitization, guaranteeing no sensitive API keys ever enter saved campaign exports or browser logs.

---

## 2. The 5-Layer Context Pipeline

Each turn request is constructed strictly according to the following 5-layer hierarchy:

```
+-----------------------------------------------------------------------------------+
| LAYER 1: Stable System Instruction (Versioned, Cacheable, Byte-for-Byte Constant) |
| - Non-negotiable game loop contract                                              |
| - Physics realism, inventory enforcement, reward taxonomy (F->SSS, no forbidden terms) |
+-----------------------------------------------------------------------------------+
| LAYER 2: Current Authoritative State Snapshot (Single-Source-of-Truth)            |
| - Identity, Role & Identity Shield (NPCs recognise player by their world role)   |
| - In-world Time (e.g., 17:30 instead of real-world datetime)                      |
| - Exact Inventory Items Carried                                                   |
| - Confirmed Skills & Disciplines                                                  |
| - Status & Mind/Body State (Mental: Tỉnh táo/Choáng váng; Body: Khỏe/Chấn thương) |
| - Active Missions & Reward Targets                                                |
| - NPC Profiles (13 Traits, Affection Stages, Trauma Marks, Emotional States)      |
+-----------------------------------------------------------------------------------+
| LAYER 3: Relevant Retrieved Lore (Ranked Keyword & Semantic RAG)                  |
| - Hard Canon Rules (priority: critical)                                           |
| - World Mechanics & Scenario Hazards (Resident Evil, Grudge, Alien, etc.)         |
| - Discovered Codex Entities relevant to current player action                     |
+-----------------------------------------------------------------------------------+
| LAYER 4: Recent Conversation & Story Memory Window                                |
| - Verbatim Turns N-3 to N (Immediate momentum)                                    |
| - Compressed Historical Arc Summary (Milestones, key NPC relationships)           |
| - Structured Semantic Memory Records (Facts, oaths, flags, trauma shift records)  |
+-----------------------------------------------------------------------------------+
| LAYER 5: Current Player Action (Trimmed & Validated)                              |
| - Exact Player Action Input                                                       |
| - Output Contract Reminder (Strict single JSON response format)                   |
+-----------------------------------------------------------------------------------+
```

---

## 3. Token Budget Allocations

The `TokenBudgetService` calculates token consumption using a calibrated multilingual character heuristic (~3.8 to 4.0 characters per token for Vietnamese/English mixed text) and strictly enforces the following partitions:

| Layer | Section | Default Budget (Gemini 2.5 Flash) | Gemini 2.5 Pro Budget | Trimming / Overflow Strategy |
|---|---|---|---|---|
| **Layer 1** | Stable System Prompt | **1,500 tk** | 2,500 tk | Byte-for-byte static string (never trimmed dynamically). |
| **Layer 2** | Authoritative State | **1,200 tk** | 2,000 tk | Lists formatted compactly as key-value pairs; long descriptions truncated. |
| **Layer 3** | Retrieved Lore (RAG) | **1,800 tk** | 4,000 tk | Scored chunks sorted by priority/relevance; excess chunks discarded with reason logged. |
| **Layer 4** | Conversation & Memory | **2,500 tk** | 5,000 tk | Rolling window: last 3 turns verbatim; older turns compressed into rolling summary. |
| **Layer 5** | Player Action & Schema | **600 tk** | 1,000 tk | Action input bounded to 1,500 characters. |
| **Output** | Max Output Tokens | **1,500 tk** | 2,048 tk | Strict ceiling in `callAIProvider` to prevent runaway generation. |
| **Total** | **Full Context Budget** | **~8,192 tk** | **~16,384 tk** | **Guaranteed within free-tier rate limits.** |

---

## 4. RAG Retrieval & Scoring Algorithm

The `RagRetrievalService` evaluates candidate chunks from the master canon database, active world lore, and user codex using a multi-factor ranking formula:

$$\text{Score}(C, A, L, M) = W_{\text{prio}}(C) + W_{\text{kw}}(C, A) + W_{\text{loc}}(C, L) + W_{\text{mis}}(C, M)$$

1. **Priority Weight ($W_{\text{prio}}$)**:
   - `critical` (Physical realism, inventory constraints): **+100 points**
   - `high` (Active world primary hazards, laser grid, licker biology): **+50 points**
   - `medium` (Codex lore, NPC backstories): **+20 points**
   - `low` (General trivia): **+5 points**
2. **Action Keyword Overlap ($W_{\text{kw}}$)**: +15 points per matched keyword in the player's action.
3. **Location Relevance ($W_{\text{loc}}$)**: +25 points if chunk tags match the active scene location.
4. **Mission Goal Relevance ($W_{\text{mis}}$)**: +20 points if chunk mentions active mission objectives.

Chunks are sorted by descending score and added until the layer's token budget is reached. Any excluded chunks are logged with their exclusion reason (`token_budget_exceeded` or `low_relevance_score`) for real-time inspection in the **Context Inspector**.

---

## 5. Multi-Tiered Memory Architecture

```
[ Active Turn Action ]
        |
        v
[ Verbatim Buffer (Last 3 Turns) ]  ---> (Turns > 4) ---> [ Rolling Background Summarizer ]
        |                                                              |
        v                                                              v
[ Extracted Semantic Records ] <------------------------ [ Compressed History Summary ]
(Facts, Oaths, Character Claims)
```

1. **Working Memory (Verbatim Window)**: Holds the last 3-4 event sequence narratives verbatim to ensure literary flow and immediate contextual responsiveness.
2. **Structured Memory Records (`MemoryRecord`)**: Stores critical narrative flags (e.g., `NPC Alice trusts player`, `Laser code obtained: 4920`) with certainty scores and timestamped event sequences.
3. **Rolling Arc Summaries**: Triggered automatically when cumulative turns exceed 6, consolidating older history into dense 150-word summaries using the `StoryMemoryService`.

---

## 6. Context Inspector & Developer Tools

When `HostPreferencesService.devModeEnabled` is toggled on in the UI:
- A **🔍 Context Inspector** button appears in the play header showing real-time token metrics.
- Clicking the button opens a rich modal breakdown:
  - Total input tokens vs. maximum budget
  - Layer-by-layer token allocation
  - Gemini Cache Eligibility badge (verifying stable prefix hash)
  - Selected vs. Excluded RAG chunks with scores and reasons
  - Structured memory records
  - Sanitized Raw Assembled Prompt with a 1-click copy button (API keys permanently excluded).

---

## 7. Security, Privacy & Storage Architecture

- **No Remote Database**: All data is strictly persisted in browser `localStorage` and `IndexedDB`.
- **Zero API Key Leakage**: API keys reside solely in `HostPreferencesService` profiles and are sent directly to the local `/api/submit-turn` Express endpoint. They are **never** included in:
  - Saved Campaign JSON export files
  - Assembled Context prompts
  - Client-side console telemetry or DevTools Inspector previews.
