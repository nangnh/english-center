# Hook tạm tắt

- `gate-risky-commands.json` (HITL gate: lệnh rủi ro — xóa, git push, cài gói, triển khai, .env): tạm tắt ngày 30/11/2026 theo yêu cầu người dùng ("Hãy tạm comment các Lệnh rủi ro … không người duyệt nữa").
- Bật lại: `mv .kiro/hooks-disabled/gate-risky-commands.json .kiro/hooks/`
- Hook `human-only-gates.json` (approve/reject/… của orchestrator) vẫn bật.
