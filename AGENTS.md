# Infinite Terror Studio UI Preservation Guidelines

This document contains strict instructions for AI agents modifying this project. The user has explicitly requested to lock down the current UI state. Do NOT change or restructure any UI components or styling without prior explicit confirmation from the user.

## 0. UI Lock Directive
*   **STRICT UI LOCK**: The user has locked the current UI layout, styling, and visual elements. Do NOT modify, alter, rearrange, or redesign any UI components, layouts, or CSS styles without explicit confirmation from the user.

## 1. Locked UI Components & Layouts

*   **From "Từ điển & Quan hệ" (Codex & Relationships) Widget**:
    *   **STRICTLY HIDDEN**: The sidebar widget "Từ điển & Quan hệ" (which contains the category chips, search inputs, and the D3 relationship graph) must remain **hidden** (`*ngIf="false"`). Do NOT restore it.
    *   **STRICTLY VISIBLE**: The **📖 Từ điển Codex** button in the sidebar Quick Panel grid MUST remain active and visible. It allows players to search and view entries in a full-screen/modal dialogue.
*   **Quick Panel Grid Layout**:
    *   The Quick Panel grid in the sidebar must remain in its balanced 2-column configuration:
        *   Row 1: **🎯 Nhiệm vụ** (left), **📖 Từ điển Codex** (right).
        *   Row 2: **⚡ Kỹ năng** (left), **❤️ Trạng thái** (right).
        *   Row 3: **🎒 Túi đồ & Trang bị** (full-width col-span-2).
*   **Dice Roller**:
    *   The floating round Action Button for the Dice Roller at the bottom right corner of the screen must remain **hidden**.
*   **Entity Debugger**:
    *   The **🔬 Entity Debug** button from the top bar and the microscope button from the bottom sidebar next to "Lưu & Thoát" must remain **hidden**.
*   **Lưu & Thoát Button**:
    *   The **💾 Lưu & Thoát chiến dịch** button must command the full width of the bottom sidebar.

## 2. Notification Formatting (Chủ Thần / God System)

*   All system notification blocks (e.g., text matched as `[00:04:45]`, mission goals starting with "Nhiệm vụ chính", "Nhiệm vụ phụ", or referencing "Biệt thự Spencer") must use the specialized glow-effect template styling:
    *   Background: `bg-black/85`
    *   Border: `border border-emerald-500/30 border-l-4 border-l-emerald-500`
    *   Shadow: `shadow-[0_0_15px_rgba(16,185,129,0.12)]`
    *   Corner Badge: `Chủ Thần / God System` (monospace, uppercase, emerald tracking-widest)
    *   Indicator: `▶` (emerald-500, animated pulse)

Do not alter these aesthetic and visual decisions. Focus purely on story progression, game rules, and AI narration features.

## 3. Canon Independence Directive (STRICT REPO LAW)

*   **INDEPENDENT ORIGINAL CANON**: This project is an original conceptual universe and survival LitRPG engine. It is **STRICTLY INDEPENDENT and NOT RELATED to Zhttty's web novel "Vô Hạn Khủng Bố"**.
*   **DO NOT ASSUME ZHTTTY'S LORE**: Do NOT force plotlines, characters, or novel-specific tropes from Zhttty's work into this project.
*   **BASELINE STATS ARE 20 - 25**: Normal human baseline across all 6 canonical attributes is calibrated at **20 - 25**, not 100.
*   **ADRENALINE SURGE VS GENE UNLOCK**:
    *   **Adrenaline Surge**: Temporary physiological surge in life-or-death mortal crisis, giving momentary burst of physical/mental power, followed immediately by biological collapse and severe physical exhaustion.
    *   **Gene Unlock**: Permanent evolution breakthrough reached after surviving multiple adrenaline surges under true mortal peril.
*   **5-PILLAR CONSEQUENCE MATRIX**: Action feasibility, chances, risks, and consequences must ONLY be evaluated based on the 5 pillars:
    1. 6 Canonical Stats (calibrated to the 20-25 baseline)
    2. Environments (terrain, visibility, hazards)
    3. NPCs (presence, assistance, hostility)
    4. Tools/Items (weapon quality, ammo/durability remaining)
    5. Inner Abilities (God System upgrades, innate talents, self-created skills, Gene Lock)
*   **STAMINA PRESERVATION**: Stamina is strictly preserved as a living survival resource and end-goal metric across the system, but is NOT a decider in the 5-pillar consequence matrix.

