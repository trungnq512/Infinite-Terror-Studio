# 🔒 LOCKED UI SPECIFICATION - Current Implementation

**Last Updated**: 2026-09-06  
**Repository**: trungnq512/Infinite-Terror-Studio  
**Component**: PlayComponent (`src/app/features/play/play.component.ts|html`)

---

## Overview

The **Locked UI** refers to the fixed, user-facing gameplay interface in the Play Page. These elements **MUST NOT** be modified by AI agents or system patches, ensuring consistent player experience while narrative, state, and AI logic evolve.

---

## ✅ UI STRUCTURE

### **Layout Grid (Responsive)**

```
┌────────────────────────────────────────────────────────────────┐
│ max-w-7xl mx-auto · grid grid-cols-1 lg:grid-cols-12 gap-6    │
│ lg:h-[calc(100vh-4.5rem)] · lg:min-h-[650px]                 │
└────────────────────────────────────────────────────────────────┘
        │
        ├─ LEFT (8 cols) ┬─ Narrative Timeline
        │                ├─ Action Composer
        │                └─ Game Over Overlay
        │
        └─ RIGHT (4 cols) ─ Sidebar Snapshot + Dialog Triggers
                            ├─ Scene Context (Time & Location)
                            ├─ Character & Attributes
                            ├─ Assets Wallet
                            ├─ Quick Panel Grid (2×2 + 2×1)
                            └─ Save & Exit Button
```

---

## 📖 SECTION 1: NARRATIVE READER (LEFT COLUMN)

### **1.1 Top Bar**
**File**: `play.component.html` lines 12–42  
**CSS Classes**: `flex items-center justify-between p-3.5 bg-[var(--surface)] border border-[var(--border)] rounded-2xl shrink-0`

**Elements** (Left to Right):
| Element | Content | Lock Status |
|---------|---------|------------|
| Campaign Name | `{{ campaign()?.name }}` | 🔒 Locked |
| Dev Mode Buttons | "🔄 AI Audit State" + "⏪ Thu hồi lượt" | ⚠️ Dev Only (Hidden in Production) |
| Hell Mode Badge | `HELL MODE` (pulsing red) | 🔒 Locked |
| Event Sequence | `Lượt #{{ campaign()?.eventSeq }}` | 🔒 Locked |

**Not Removable**:
- Campaign name heading (font-bold, text-base, font-serif)
- Event sequence tracker (emerald-950/40 badge, font-mono)
- Hell Mode indicator (conditional, red-950/60 with pulse animation)

---

### **1.2 Narrative Timeline**
**File**: `play.component.html` lines 157–365  
**CSS**: `flex-1 min-h-0 bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-4 sm:p-6 overflow-y-auto custom-scrollbar space-y-6`

#### **Narrative Entry Structure** (per turn):
```html
┌─ Entry Container (space-y-3 pb-6 border-b)
│  ├─ Action Header (Lượt #N + Player Action + Voice Controls)
│  ├─ Voice Narration Button (⏸️/🔊 "Giọng đọc")
│  ├─ Speed Control Chip (x0.5...x6)
│  ├─ Dev Edit Button (✏️ "Sửa") [DEV MODE ONLY]
│  │
│  └─ Standard Display (if not editing)
│     ├─ Narrative Beats (✦ chips, indigo)
│     └─ Narrative Text Body (story-narrative-text)
│        ├─ Plain text (serif)
│        ├─ Dialog spans (sky-300/90 italic)
│        ├─ Codex highlights (codex-highlight, clickable)
│        ├─ Notification boxes (zinc-950/40 border)
│        └─ Lord God Announcements (emerald-500/30 border, emerald badge)
```

#### **🔒 LOCKED Display Elements**:

| Element | HTML Reference | Purpose | Lock Status |
|---------|------------------|---------|------------|
| Lượt Badge | `px-2 py-0.5 rounded bg-[var(--surface-hover)] border border-[var(--border)]` | Turn counter | 🔒 Locked |
| Voice Button | Lines 175–189 | Narration playback control | 🔒 Locked |
| Speed Chip | Lines 192–200 | Speech rate cycling | 🔒 Locked |
| Narrative Text | Lines 329–360 | Story content rendering | 🔒 Locked (readonly) |
| Dialog Styling | `text-sky-300/90 italic` | NPC/Character speech | 🔒 Locked |
| Codex Highlight | `codex-highlight` class + click handler | Linked entity refs | 🔒 Locked |
| God System Notice | Lines 349–358 | `emerald-500/30 border-l-4`, emerald badge | 🔒 Locked |
| Notification Box | Lines 340–346 | `zinc-950/40 border` style | 🔒 Locked |

#### **⚠️ DEV MODE ONLY (Hidden Production)**:
- Edit Narrative Button (✏️ "Sửa", lines 204–211)
- Narrative Editor Modal (lines 216–313)
  - JSON Mode (raw edit textarea)
  - Form Mode (player action + narrative text inputs)

---

### **1.3 Action Composer**
**File**: `play.component.html` lines 372–403  
**CSS**: `bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-4 space-y-3 shrink-0`

#### **Elements**:
```html
┌─ Action Composer Container
│  ├─ Character Counter ({{ actionText.length }}/1000)
│  ├─ Textarea Input
│  │  placeholder: "Viết nhân vật của bạn làm, nói, nghĩ hoặc quan sát điều gì..."
│  │  maxlength: 1000
│  │  [disabled]="isSubmitting()"
│  │  (keydown)="onKeyDown($event)"  [Ctrl+Enter to submit]
│  │
│  └─ Submit Row
│     ├─ Hint Text (💡 Nêu ý định và quan sát...)
│     └─ Send Button ("Gửi hành động ➜")
│        [disabled]="!actionText.trim() || isSubmitting()"
│        bg-[var(--accent)] (emerald)
│        text-white hover:opacity-90
```

**🔒 LOCKED Constraints**:
- Character limit: **1000 max**
- Placeholder text is exact
- Disabled state during submission
- Keystroke shortcut: **Ctrl+Enter** triggers submit
- Button text styling: font-medium, text-sm
- Hint emoji and message cannot change

---

### **1.4 Game Over Overlay**
**File**: `play.component.html` lines 405–415  
**CSS**: `bg-red-950/40 border border-red-900/50 rounded-2xl p-8 flex flex-col items-center justify-center gap-4 text-center backdrop-blur-sm shrink-0`

**Condition**: `*ngIf="campaign()?.status === 'dead'"`

**🔒 LOCKED Elements**:
- Skull emoji (💀) in 3xl circle
- Title: "TRÒ CHƠI KẾT THÚC" (font-bold, red-100)
- Description text (red-300/80)
- Button: "Quay lại sảnh chờ" (red-800/hover:red-700)

---

## 📊 SECTION 2: SIDEBAR SNAPSHOT (RIGHT COLUMN)

**File**: `play.component.html` lines 419–792  
**Layout**: `lg:col-span-4 flex flex-col h-full min-h-0 space-y-3 overflow-y-auto custom-scrollbar pr-1`

### **2.1 Scene Context Panel**
**Lines**: 421–435  
**Header**: "Thời gian & Địa điểm" (uppercase, tracking-wider, muted)

**🔒 LOCKED Display**:
```
📍 {{ campaign()?.sidebar?.sceneContext?.locationLabel || 'The Hive' }}
⏳ {{ campaign()?.sidebar?.sceneContext?.timeLabel || '20:00' }}
⏱️ Deadline: {{ mainMissionDeadline() }} [animated red badge if exists]
```

---

### **2.2 Character & Attributes Panel**
**Lines**: 438–496  
**Header**: Character name + public identity (occupation)

**🔒 LOCKED Display**:
1. **Fatigue Bar** (Lines 450–468)
   - Label: "Thể Lực (Fatigue)"
   - Display: `{{ current }}/{{ max }}`
   - Bar color:
     - ✅ ≥50%: emerald-500
     - ⚠️ <50%: orange-500
     - 🔴 <20%: red-600
   - Width: `(current/max) * 100%`

2. **Six Attributes Grid** (Lines 470–495)
   - Grid: `grid-cols-2 gap-2`
   - Each stat box: `p-2 bg-[var(--surface-hover)] rounded-lg`
   - Format: Label (smaller, muted) + Value (bold, larger)
   - **Exact Order**:
     1. Trí lực (Intelligence)
     2. Tinh thần lực (Mental Force)
     3. Phản xạ thần kinh (Neural Reflex)
     4. Sức mạnh cơ bắp (Muscle Strength)
     5. Tế bào hoạt lực (Cell Vitality)
     6. Miễn dịch lực (Immunity)

---

### **2.3 Assets Wallet Panel**
**Lines**: 498–517  
**Header**: "Tài sản" + Reward Points in emerald accent

**🔒 LOCKED Display**:
```
Điểm Thưởng: {{ campaign()?.sidebar?.assets?.rewardPoints || 0 }} Điểm

Chi Tiết Phụ Tuyến Grid (4-col):
┌─────────┬─────────┬─────────┬─────────┐
│ F: ### │ D: ### │ C: ### │ B: ### │
├─────────┼─────────┼─────────┼─────────┤
│ A: ### │ S: ### │ SS: ### │ SSS: ### │
└─────────┴─────────┴─────────┴─────────┘
```
- Each rank in `p-1.5 bg-[var(--surface-hover)] rounded`
- Exact order: F→D→C→B→A→S→SS→SSS (left-to-right, top-to-bottom)

---

### **2.4 Codex Widget (CONDITIONALLY HIDDEN)**
**Lines**: 520–758  
**Display**: `*ngIf="false"` – **Currently Disabled**

> ⚠️ This entire section is hidden from production view but remains in code for dev/future use.

---

### **2.5 Quick Panel Buttons Grid**
**Lines**: 763–782  
**Layout**: `grid grid-cols-2 gap-2`

**🔒 LOCKED Buttons** (Exact):

| Button | Icon + Label | Purpose | Data |
|--------|--------------|---------|------|
| 1 | 🎯 Nhiệm vụ | Open Missions Dialog | `{{ activeMissions().length }}` |
| 2 | 📖 Từ điển Codex | Open Codex Dialog | (no count) |
| 3 | ⚡ Kỹ năng | Open Skills Dialog | (no count) |
| 4 | ❤️ Trạng thái | Open Status Dialog | (no count) |
| 5 | 🎒 Trang bị | Open Inventory Dialog | (no count) |
| 6 | 👥 NPC | Open NPCs Dialog | `{{ squadTeammates().length + nativeNpcs().length }}` |

**Styling** (all identical):
```
p-2.5 rounded-xl
bg-[var(--surface)] border border-[var(--border)]
hover:bg-[var(--surface-hover)]
text-xs font-medium text-[var(--foreground)]
transition-all cursor-pointer
```

---

### **2.6 Save & Exit Button**
**Lines**: 785–792  
**CSS**: `flex-1 py-3 rounded-xl bg-[var(--surface-hover)] border border-[var(--border)] hover:border-[var(--accent)] text-sm font-medium`

**Label**: "💾 Lưu & Thoát chiến dịch"

**Action**: `(click)="openDialog('save_exit')"`

---

## 🎭 SECTION 3: DIALOG MODALS

**File**: `play.component.html` lines 796–end (truncated in output)

### **3.1 Dialog Container**
**Structure**:
```html
<div *ngIf="activeDialog() !== 'none'" 
     class="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
  <div class="bg-[var(--surface)] border border-[var(--border)] rounded-2xl 
              w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden transition-all"
       [ngClass]="dynamicWidthClass">
    <!-- Dialog Header -->
    <!-- Dialog Body -->
  </div>
</div>
```

### **3.2 Dialog Types** (activeDialog signal):

#### **'missions'** (Lines 829–985)
- **Width**: 90% on mobile, limited max-w on desktop
- **Height**: min-h-[400px], max-h-[70vh]
- **Layout**: 2-pane (left: mission list, right: detail view)
- **Left Pane**: Mission cards in column, scrollable
  - Show: Title (line-clamp-2) + tags (Main/Side/Deadline/Status) + progress bar
- **Right Pane**: Full mission details
  - Show: Title + description + goal + reward + failure penalty
  - Placeholder when no selection

#### **'npcs'** (Lines 988–...)
- **Layout**: Tab switcher ("🛡️ Đồng Đội" vs "👥 Native NPCs")
- **Content**: Character profiles with stats, trust, affection
- **Status**: activeNpcTab signal

#### **'codex'** (Lines mentioned in switch)
- Full-screen searchable codex with graph/list view toggle
- D3 graph or searchable list mode

#### **'skills'** (Lines mentioned in switch)
- List of learned abilities, categorized by type

#### **'status'** (Lines mentioned in switch)
- Active debuffs, injuries, temporary buffs with duration

#### **'inventory'** (Lines mentioned in switch)
- Equipment and consumables, carrying capacity display

#### **'save_exit'** (Lines mentioned in switch)
- Save checkpoint + exit to home confirmation

#### **'context_inspector'** [DEV]
- Shows AI context token budget breakdown (system, state, lore, memory, etc.)

#### **'entity_debugger'** [DEV]
- Entity extraction audit log, confidence scoring, merge history

#### **'dice_roller'** [DEV]
- Random number generator (currently not visible)

---

## 🎨 STYLING CONSTANTS

### **Color Scheme** (from `index.css`):
```css
--background: #05060b;           /* Deepest black */
--foreground: #e2e8f0;           /* Light gray text */
--surface: #0a0c16;              /* Panel background */
--surface-hover: #121422;        /* Hover state */
--surface-strong: #0f121d;       /* Strong emphasis */
--muted: #64748b;                /* Dimmed text */
--border: rgba(139, 92, 246, 0.25);  /* Purple-tinted border */
--accent: #10b981;               /* Emerald (primary action) */
--accent-hover: #34d399;         /* Lighter emerald */
--brand: #8b5cf6;                /* Purple secondary */
--brand-strong: #a78bfa;         /* Lighter purple */
--shadow: rgba(0, 0, 0, 0.8);    /* Drop shadow */
```

### **Tailwind Utilities** (used throughout):
- Border radius: `rounded-2xl` (primary), `rounded-xl` (secondary), `rounded-lg` (tertiary)
- Spacing: `p-3.5`, `p-4`, `gap-3`, `space-y-3` (consistent 12px grid)
- Fonts: `font-serif` (narrative), `font-mono` (labels/data), `font-sans` (body)
- Animations: `animate-pulse` (danger/attention), `animate-fade-in` (modals), `transition-all` (interactions)

### **Story Narrative Text** (`.story-narrative-text`):
```css
font-family: var(--font-serif);
line-height: 1.75;
letter-spacing: 0.005em;
word-break: break-word;
overflow-wrap: break-word;
```

---

## 🔐 IMMUTABLE ELEMENTS

### **DO NOT MODIFY**:
1. ✅ Campaign name heading layout and styling
2. ✅ Event sequence badge (Lượt #N)
3. ✅ Hell Mode indicator presence and red styling
4. ✅ Narrative entry action header format (Lượt + Player Action + Controls)
5. ✅ Voice narration button and speed control chip
6. ✅ Narrative text body typography (serif font, whitespace-pre-wrap)
7. ✅ Dialog span color for NPC speech (sky-300/90 italic)
8. ✅ Lord God Announcement styling (emerald-500/30, animated bullet)
9. ✅ Notification box styling (zinc-950/40)
10. ✅ Action composer textarea placeholder and size limit (1000 chars)
11. ✅ Send button text ("Gửi hành động ➜") and emerald styling
12. ✅ Ctrl+Enter keyboard shortcut
13. ✅ Scene context layout (📍 Location + ⏳ Time + ⏱️ Deadline)
14. ✅ Character name + identity display format
15. ✅ Fatigue bar color gradation (emerald→orange→red)
16. ✅ Six attributes grid layout (2×3) and order
17. ✅ Reward Points label and emerald accent color
18. ✅ Side Plot rank grid (4-col, F→D→C→B→A→S→SS→SSS)
19. ✅ Quick Panel button grid (2-col, 6 buttons)
20. ✅ Save & Exit button styling and placement

### **CAN MODIFY (Content Only)**:
- Text content inside narrative prose
- Dialog content in modals (data display)
- Attribute values (state-driven)
- Mission/NPC data in dialogs
- Codex entry descriptions
- Error messages and user-facing text

### **DEV-ONLY (Hidden Production)**:
- AI Audit State button (top bar)
- Thu hồi lượt button (top bar)
- Narrative edit modal and controls
- Context Inspector dialog
- Entity Debugger dialog
- Dice Roller dialog

---

## 🔧 COMPONENT SIGNALS & STATE

### **Display Signals** (PlayComponent):
```typescript
readonly campaign = signal<CampaignSnapshot | null>(null);
readonly activeDialog = signal<ActiveDialog>('none');  // Dialog type
readonly isSubmitting = signal(boolean);               // Action processing
readonly popupMessage = signal<string | null>(null);   // Notification modal
readonly rewindModalOpen = signal(boolean);            // Dev rewind modal
readonly isDevMode = signal(boolean);                  // Dev features toggle
readonly editingNarrativeIndex = signal<number>(-1);  // Active edit row
readonly selectedMissionId = signal<string>('');       // Selected mission
readonly fearMeter = computed(() => {...});           // Fear level indicator
readonly mainMissionDeadline = computed(() => {...}); // Mission deadline
```

### **Active Dialog Types** (Type):
```typescript
type ActiveDialog = 'none' | 'skills' | 'status' | 'inventory' 
                 | 'codex' | 'missions' | 'npcs' | 'save_exit' 
                 | 'context_inspector' | 'dice_roller' | 'entity_debugger';
```

---

## 📱 RESPONSIVE BREAKPOINTS

| Breakpoint | Width | Layout Behavior |
|-----------|-------|-----------------|
| Mobile | <768px | `lg:col-span-12` (stacked) |
| Tablet | 768–1024px | `lg:col-span-8/4` (partial side-by-side) |
| Desktop | ≥1024px | `lg:col-span-8/4` (full 8/4 split) |
| Extra Large | ≥1536px | Constrained by `max-w-7xl` |

**Key CSS**:
- `lg:col-span-8` (narrative) / `lg:col-span-4` (sidebar)
- `lg:h-[calc(100vh-4.5rem)] lg:min-h-[650px]`
- Sidebar scrolls independently: `overflow-y-auto custom-scrollbar`

---

## 🚀 MODIFICATION GUIDELINES

### **✅ SAFE TO MODIFY**:
- Narrative prose content (player-facing story text)
- Attribute display values
- Dialog modal content (missions, NPCs, codex)
- Error messages and validation hints
- Toast/popup notification text
- Codex entry data and descriptions

### **⚠️ REQUIRES CAUTION**:
- Adding new dialog types (update `activeDialog` union type)
- Changing narrator voice playback (affects UX)
- Modifying story text formatting (could break readability)

### **🚫 NEVER MODIFY**:
- Narrative reader layout or scrolling behavior
- Action composer textarea constraints (1000 char limit, Ctrl+Enter)
- Sidebar grid structure (2×2 + 2×1 buttons)
- Dialog container dimensions (max-h-[85vh])
- Button styling and colors (emerald accent)
- Font choices (serif for narrative, mono for data)
- Lord God announcement styling (emerald border, badge)
- Fatigue bar gradation (emerald→orange→red)

---

## 📋 CHECKLIST FOR LOCKED UI COMPLIANCE

Before submitting any changes:

- [ ] Narrative reader still occupies left 8-col span
- [ ] Sidebar occupies right 4-col span
- [ ] Top bar shows campaign name + Hell Mode + Lượt #N
- [ ] Action composer has 1000-char limit and Ctrl+Enter works
- [ ] Textarea placeholder text is unchanged
- [ ] Send button text is "Gửi hành động ➜" in emerald
- [ ] Fatigue bar colors correctly (emerald→orange→red)
- [ ] Six attributes display in correct order (same as list above)
- [ ] Side Plot ranks display in 4-col grid (F through SSS)
- [ ] Quick Panel has 6 buttons in 2×3 grid
- [ ] Lord God announcements have emerald-500/30 border + animated bullet
- [ ] Dialog modals respect max-h-[85vh] constraint
- [ ] Save & Exit button is at bottom of sidebar
- [ ] Dev-mode buttons only show when `isDevMode()` is true
- [ ] All color accents use `--accent` CSS variable (emerald)

---

## 📚 References

- **Component**: `src/app/features/play/play.component.ts` (68+ lines)
- **Template**: `src/app/features/play/play.component.html` (1000+ lines)
- **Styles**: `src/index.css` (CSS variables + Tailwind v4)
- **Theme Service**: `src/app/core/services/theme.service.ts`
- **State Model**: `CampaignSnapshot` (types/index.ts)
