# INFINITE TERROR — DATA FORMAT VALIDATION CONTRACT v1.0

> Trạng thái: **companion kỹ thuật, structural gate**. File này khóa hình dạng, version, checksum và liên kết tham chiếu của dữ liệu đi qua Host API/local persistence.

- Strict JSON parse and format checking (`CharacterSetupJson`, `InfiniteTerrorSaveFile`, `StatePatch`, `SidebarSnapshot`).
- Checksum verification using Canonical JSON SHA-256.
- Invariant validation for entities, facts, rosters, and operational groups.
