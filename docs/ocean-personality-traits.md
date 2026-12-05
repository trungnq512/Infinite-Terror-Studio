# Big Five (OCEAN) Personality Traits System Documentation

> **Reference Specification**: Based on character writing frameworks from [Novel Software Character Traits](https://www.novel-software.com/character-traits/) and adapted for the *Infinite Terror Studio* (Chủ Thần / God System) engine.

---

## 1. Overview & Purpose

In *Infinite Terror Studio*, NPCs (Non-Player Characters) are not static stat blocks. They are dynamic survival companions whose behaviors, combat choices, panic thresholds, monologue tone, and interpersonal dynamics are governed by the **Big Five (OCEAN) Personality Trait Model**.

### Core Principles
1. **Single Dominant Trait**: Each NPC possesses **exactly one primary dominant OCEAN dimension** (`Openness`, `Conscientiousness`, `Extraversion`, `Agreeableness`, or `Neuroticism`) at any point in time. This prevents conflicting or muddy prompt instructions when generating AI behavior.
2. **AI Action Grounding**: Gemini AI incorporates the active OCEAN profile into every decision prompt, ensuring character choices align strictly with their personality archetype.
3. **Silent Trauma Mutation**: Experiencing extreme trauma (e.g., squad mate death, mental breakdown under 30% stability, or near-fatal injuries) triggers a **silent background personality mutation**. Per system design directives, trait mutations occur seamlessly without displaying disruptive UI popups, toasts, or God System alerts.
4. **Visual Indicator**: The active dominant trait is rendered as a clean, thematic OCEAN badge on the NPC Detail panel in the Angular UI.

---

## 2. The 5 Core Dimensions (OCEAN) Breakdown

### 2.1. Openness to Experience (`O`) - Sáng Tạo & Mở Rộng
*Defines how open a character is to new ideas, unconventional survival tactics, foreign technologies, and horror anomalies.*

* **High Openness (Sáng tạo, Tò mò, Chấp nhận rủi ro)**:
  * *Behavior*: Fascinated by ancient artifacts, alien technology, and bio-mutations. Eager to explore unknown paths in Spencer Mansion or alien hives.
  * *AI Decision Tendency*: Prefers trying experimental weaponry, analyzing monster corpses, and proposing non-standard solutions.
  * *Stress Reaction*: Expresses intellectual curiosity even during dangerous encounters, but may over-analyze while immediate action is required.
* **Low Openness (Thực dụng, Cổ điển, Thận trọng)**:
  * *Behavior*: Relies strictly on proven weapons (e.g., standard firearms, combat knives). Rejects supernatural or alien concepts until forced.
  * *AI Decision Tendency*: Chooses safe, familiar tactics. Avoids touching unidentified objects or activating unknown machinery.

---

### 2.2. Conscientiousness (`C`) - Tận Tụy & Trật Tự
*Defines a character's level of discipline, planning, impulse control, and adherence to squad strategy.*

* **High Conscientiousness (Kỷ luật, Cẩn trọng, Nguyên tắc)**:
  * *Behavior*: Keeps strict inventory counts, double-checks ammunition, inspects rooms for ambushes, and follows squad orders precisely.
  * *AI Decision Tendency*: Prioritizes defensive coverage, tactical positioning, rationing supplies, and maintaining equipment.
  * *Stress Reaction*: Remains methodical under pressure, methodically executing evacuation protocols or reload routines.
* **Low Conscientiousness (Tùy hứng, Nông nổi, Hỗn loạn)**:
  * *Behavior*: Acts on impulse, fires without conserving ammo, ignores squad formations, and rushes into danger without scouting.
  * *AI Decision Tendency*: Takes high-risk aggressive maneuvers, neglects defensive cover, and leaves items behind in panic.

---

### 2.3. Extraversion (`E`) - Hướng Ngoại & Năng Lượng
*Defines a character's social energy, assertiveness, vocal communication, and leadership presence during squad crisis.*

* **High Extraversion (Hướng ngoại, Quyết đoán, Khuấy động)**:
  * *Behavior*: Vocal squad leader or cheerleader. Shouts tactical callouts during combat, boosts morale, and initiates conversations with the player.
  * *AI Decision Tendency*: Takes charge in combat, draws enemy attention to shield teammates, and initiates squad negotiations.
  * *Stress Reaction*: Shouts commands or frustration out loud, using vocal energy to push through fear.
* **Low Extraversion (Hướng nội, Trầm lặng, Quan sát)**:
  * *Behavior*: Quiet, observant, and concise. Speaks only when necessary, keeping emotions internalized.
  * *AI Decision Tendency*: Operates as a sniper, scout, or rear-guard support. Prefers covert movement over loud assault.

---

### 2.4. Agreeableness (`A`) - Hòa Nhã & Đồng Cảm
*Defines a character's empathy, cooperativeness, willingness to sacrifice for teammates, and trust in the player.*

* **High Agreeableness (Thấu cảm, Bác ái, Sẵn sàng hy sinh)**:
  * *Behavior*: Empathetic and altruistic. Shares medical sprays and ammunition willingly, tends to wounded teammates first.
  * *AI Decision Tendency*: Risks self to rescue fallen squad members, refuses to abandon civilians, and attempts non-lethal resolutions when possible.
  * *Stress Reaction*: Distressed by teammate suffering; puts squad survival ahead of personal safety.
* **Low Agreeableness (Hoài nghi, Tàn nhẫn, Thực dụng)**:
  * *Behavior*: Cynical, suspicious, and self-interested. Views teammates as disposable assets if survival is threatened.
  * *AI Decision Tendency*: Prioritizes own survival, hoards health items, and advocates abandoning incapacitated squad members in high-danger zones.

---

### 2.5. Neuroticism (`N`) - Nhạy Cảm & Dễ Hoảng Sợ
*Defines emotional stability, anxiety levels, vulnerability to psychological shocks, and panic behavior under horrific events.*

* **High Neuroticism (Dễ hoảng sợ, Nhạy cảm, Lo âu)**:
  * *Behavior*: Highly reactive to horror environments, visual gore, and psychological pressure. Trembles, panics easily, and hears ghost whispers.
  * *AI Decision Tendency*: Prone to panic fire, retreat commands, freezing in fear, or irrationally dumping ammo into shadows.
  * *Stress Reaction*: Rapid mental stability depletion when exposed to severe horror, requiring player reassurance or sedation items.
* **Low Neuroticism (Bình tĩnh, Kiên định, Thần kinh thép)**:
  * *Behavior*: Emotionally unflappable, cold, and composed even when facing grotesque mutated creatures or mass slaughter.
  * *AI Decision Tendency*: Maintains accuracy under fire, immune to psychological intimidation, and executes orders rationally.

---

## 3. System Architecture & Technical Integration

### 3.1. Data Model (`src/server/models/personality.models.ts`)
```typescript
export type OceanTraitType = 'O' | 'C' | 'E' | 'A' | 'N';

export interface NpcPersonalityProfile {
  dominantTrait: OceanTraitType;
  traitName: string;
  description: string;
  badgeCssClass: string;
  aiBehaviorDirective: string;
  mutationHistory?: Array<{
    previousTrait: OceanTraitType;
    newTrait: OceanTraitType;
    triggerEvent: string;
    timestamp: number;
  }>;
}
```

### 3.2. Personality Engine (`src/server/services/personality-engine.service.ts`)
The `PersonalityEngineService` initializes NPC profiles and manages silent trait mutations:

```typescript
@Injectable({ providedIn: 'root' })
export class PersonalityEngineService {
  /**
   * Evaluates extreme trauma events and mutates OCEAN trait silently if threshold met.
   * NO alerts, popups, or God System messages are triggered.
   */
  evaluateSilentMutation(npc: NpcState, event: TraumaEventContext): NpcState {
    if (event.isSquadMemberDeath || event.mentalStability < 30 || event.isCriticalTrauma) {
      const newTrait = this.calculateMutatedTrait(npc.personality.dominantTrait, event);
      return {
        ...npc,
        personality: this.buildProfileForTrait(newTrait, event.description)
      };
    }
    return npc;
  }
}
```

---

## 4. Silent Mutation Triggers & Guidelines

To maintain immersion and conform strictly to project requirements (**"do not alert anything related to personality trait"**), trait shifts occur silently in the background state:

1. **Triggers**:
   - **Squad Teammate Death**: High Agreeableness (`A`) may mutate to Low Agreeableness / High Neuroticism (`N`) due to grief.
   - **Mental Breakdown (< 30% Stability)**: Low Neuroticism mutates to High Neuroticism (`N`) or Low Conscientiousness (`C`).
   - **Critical Physical Trauma**: High Extraversion (`E`) may retreat to Low Extraversion (`E`) or High Conscientiousness (`C`).
2. **Execution**:
   - The state engine updates `npc.personality.dominantTrait`.
   - The UI badge on the NPC Detail panel updates automatically via Angular signals.
   - Subsequent Gemini AI prompts receive the updated `aiBehaviorDirective`.
   - **No popup dialogs, toasts, banner notifications, or God System logs are generated.**

---

## 5. Gemini AI Prompt Injection Matrix

When a turn action is processed, `PromptBuilderService` injects the active OCEAN profile into the prompt context:

```text
=== NPC SQUADMATE CONTEXT ===
Name: Team Member Alpha
Active OCEAN Trait: [High Neuroticism (N) - Nhạy cảm & Dễ hoảng sợ]
AI Directive: Character panics easily under gore/horror. Prefers defensive retreat or rapid spray fire when mental stability drops. Highly reactive to ambient shadows.
```

This guarantees that AI-generated story prose and NPC combat outcomes reflect the exact psychological profile of each squad member.

---

## 6. Angular Frontend Integration

The OCEAN personality trait badge is rendered inside the NPC Detail modal (`DialogModalsComponent`):

* **Badge Styling**:
  * **Openness (`O`)**: `bg-purple-950/80 text-purple-300 border-purple-500/40`
  * **Conscientiousness (`C`)**: `bg-blue-950/80 text-blue-300 border-blue-500/40`
  * **Extraversion (`E`)**: `bg-amber-950/80 text-amber-300 border-amber-500/40`
  * **Agreeableness (`A`)**: `bg-emerald-950/80 text-emerald-300 border-emerald-500/40`
  * **Neuroticism (`N`)**: `bg-rose-950/80 text-rose-300 border-rose-500/40`

---

## 7. Versioning & Maintenance

- **Document Version**: 1.0.0
- **Associated System Version**: v2.11.0
- **Location**: `/docs/ocean-personality-traits.md`
