# INFINITE TERROR — NARRATIVE ENHANCEMENT AGENT CONTRACT v1.4

> Trạng thái: **companion kỹ thuật, hậu kiểm**. File này quy định một Writing Agent chuyên viết lại response đã qua `Turn Validation & Response QA Contract v1.3` thành văn xuôi tiểu thuyết hiện đại, tự nhiên và giàu sức sống. Nó không tạo event mới, không đổi State Patch, không sửa outcome và không thay đổi quyền người chơi.
>
> Mục tiêu mặc định cho mỗi response narrative hợp lệ: từ **1.500 đến 3.000 từ tiếng Việt hiển thị**.

## 1. Vị trí trong pipeline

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

## 2. Truth Packet bất biến

Truth Packet là nguồn sự thật duy nhất của agent, giữ nguyên toàn bộ ordered facts, observation, authoritative fact guard, official roster projection và open scene handoff.
