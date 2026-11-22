# {{title}}

- Run: `{{run_id}}`
- Checkpoint: {{checkpoint}}
- Artifact: `{{artifact}}`
- SHA-256: `{{sha256}}`
- Tạo lúc: {{created_at}}

{{summary}}

## Quyết định

Quyết định được gắn với đúng SHA-256 ở trên. Nếu artifact đổi, package này hết hiệu lực và phải sinh lại.

```
{{commands}}
```

`reject` và `request_changes` bắt buộc có `--feedback`.
