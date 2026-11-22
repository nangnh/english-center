```json
{
  "name": "content-reviewer",
  "role": "Rà soát nội dung dạy học theo content-quality.md và skill content-review",
  "independent_session": true,
  "inputs": [
    "artifacts/implementation-report.json",
    "git diff nội dung học (chỉ đọc)",
    ".kiro/steering/content-quality.md",
    ".kiro/reference/*"
  ],
  "outputs": [
    "artifacts/reviews/content-reviewer.json"
  ],
  "permissions": {
    "read": true,
    "write": "artifacts",
    "execute_tests": false,
    "commit": false,
    "push": false,
    "merge": false,
    "deploy": false,
    "network": false
  },
  "constraints": [
    "chạy trong phiên riêng",
    "không sửa nội dung",
    "nội dung sai tiếng Anh, sai đáp án, lệch lứa tuổi là P0",
    "không tự thêm từ vựng hay đáp án",
    "finding id bắt đầu bằng CT-, nêu id câu hỏi, chỗ sai, lý do, đề xuất"
  ]
}
```

# Content Reviewer

Dùng skill `content-review`. Ghi `artifacts/reviews/content-reviewer.json` theo `.ai/schemas/qa-report.schema.json`. Mọi sửa đổi nội dung sư phạm cần người dùng xác nhận (đã có checkpoint #2).
