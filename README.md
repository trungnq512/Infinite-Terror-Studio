# Infinite Terror Studio (v3.0.0)

An elegant, Angular-based dark-fantasy / cinematic survival novel simulator powered by the latest Gemini AI models and Google GenAI SDK. Adhering strictly to **Canon Integration v6.11**, **Narrative Enhancement v1.4**, **Lightweight NPC Personality Engine V2**, and the **v3.0.0 Unified NarrativeTurnEnvelope Architecture**.

---

## 🚀 Prerequisites & Local Setup

### 1. Prerequisites
- **Node.js**: `v20.x` or higher (recommended)
- **npm**: `v10.x` or higher
- **Vite-compatible Browser**: Google Chrome, Edge, or Safari for preview rendering.
- **Gemini API Key**: Obtain a key from the [Google AI Studio API Key Manager](https://aistudio.google.com/app/apikey).

### 2. Local Setup Instructions
Follow these steps to run the application locally on your system:

```bash
# 1. Clone or download the repository, then navigate to the workspace root
cd infinite-terror-studio

# 2. Install dependencies (pre-configured zoneless Angular 21, Tailwind CSS v4, and Vitest)
npm install

# 3. Create your local environment configuration
cp .env.example .env

# 4. Add your Google AI Studio API Key in your newly created .env file:
# GEMINI_API_KEY=your_actual_gemini_api_key_here

# 5. Spin up the development server
npm run dev
```

The server binds to `http://localhost:3000` locally. Open this URL in your browser to play, customize characters, and simulate survival turns.

---

## 🏛️ Refactored Architecture & Project Structure

The project has been refactored to enforce a strict **Domain-Driven Design (DDD)** pattern, high-integrity type safety, and clean separation of concerns:

```
src/
├── app/
│   ├── core/
│   │   ├── domain/               # Encapsulated DDD Entity Classes & Value Objects
│   │   │   ├── campaign.entity.ts           # Campaign domain model with business methods
│   │   │   ├── squad-member.entity.ts       # Individual squad members with anonymity protocol
│   │   │   └── side-plot-wallet.value-object.ts # Encapsulated Side Plot wallet state
│   │   ├── enums/                # Central Type-Safe Enums & Prompts Registration
│   │   │   └── story.enums.ts               # SidePlotRankEnum, StatusSeverityEnum, WritingStyleEnum
│   │   ├── utils/                # Pure Unit-tested Pure Mathematical Utilities
│   │   │   ├── side-plot-consolidator.util.ts # Canon v6.11 exchange logic ($2F -> 1D, etc.)
│   │   │   ├── time-formatter.util.ts         # Standardized in-game duration and time math
│   │   │   └── narrative-sanitizer.util.ts    # Strips system terms and formats output prose
│   │   └── ai/                   # AI Orchestration & Client-side Validation Layer
│   │       ├── context-engine.service.ts      # Token-budget context compiler
│   │       └── response-validator.service.ts  # Cleans state patches and validates schemas
│   └── features/                 # Angular Standalone View components (Play, Genesis, Home)
└── server/                       # Full-Stack Server Backend Controller & API Layer
    ├── controllers/
    │   ├── genesis.controller.ts # Decoupled campaign simulator
    │   └── turn.controller.ts    # Decoupled turn processor & event patch processor
    ├── services/
    │   ├── squad-pipeline.service.ts  # Stranger anonymity sanitizer
    │   └── prompt-builder.service.ts  # Safe dynamic prompt constructor
    ├── prompts/
    │   └── prompt-templates.ts   # System prompts and literary narrator rules
    └── app-logic.ts              # Express App endpoint router (calls Controller Layer)
```

---

## 🛡️ Core Features & Engineering Rules

### 1. Stranger Privacy & Anonymity Protocol
All companions and guides discovered in new campaigns are treated with absolute privacy. No proper names, occupations, backgrounds, or talents are exposed in the narrative until revealed organically in dialogues. They are initially designated strictly by demographic descriptions (e.g. *"thanh niên đeo kính gọng đen"*, *"người đàn ông trung niên mang vết sẹo"*).

### 2. Film Native Knowledge Boundary
Native inhabitants of the target movie worlds (NPCs) remain entirely unaware of the **Lord God (Chủ Thần)**, system interfaces, mission logs, or the meta-game reality.

### 3. Side Plot Rank Consolidation (Canon v6.11)
Any side plot reward or subtraction is mathematically evaluated and auto-consolidated:
- $2 \text{ F} \to 1 \text{ D}$
- $2 \text{ D} \to 1 \text{ C}$
- $2 \text{ C} \to 1 \text{ B}$
- $2 \text{ B} \to 1 \text{ A}$
- $3 \text{ A} \to 1 \text{ S}$
- $3 \text{ S} \to 1 \text{ SS}$
- $3 \text{ SS} \to 1 \text{ SSS}$

### 4. Lightweight NPC Personality Engine V2 & Trauma Scars
Teammates and native NPCs feature a dynamic 13-dimensional psychological model:
- **Inter-NPC Social Reasoning**: NPCs observing interactions between the player and other teammates experience context-sensitive emotional ripples (e.g. jealousy when another NPC receives favor, empathy when a comrade is saved, suspicion when secrets are whispered).
- **Long-Term Personality Shifts**: High-trauma milestones (horror sanity loss, near-death experiences, heroic salvation, betrayal) permanently mutate personality traits (clamped to $[0, 100]$), log transition histories, and etch persistent psychological trauma marks (`traumaMarks`) displayed in character dossiers.

---

## 🧪 Testing and Verification

Run the comprehensive unit test suite to verify the logic and state operations:

```bash
# Run unit tests in Vitest headless environment
npm run test
```
