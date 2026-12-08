# Agent Skills

This section documents the reusable agent skills stored under `.github/skills/`.

These pages are a lightweight operator reference. The source of truth remains each skill's `SKILL.md` file.

## Coverage

| Skill | Purpose | Source |
|------|------|------|
| auth-wechat-miniprogram | CloudBase-backed WeChat Mini Program authentication guidance | [../../.github/skills/auth-wechat-miniprogram/SKILL.md](../../.github/skills/auth-wechat-miniprogram/SKILL.md) |
| miniprogram-development | General WeChat Mini Program build, debug, preview, and publish workflows | [../../.github/skills/miniprogram-development/SKILL.md](../../.github/skills/miniprogram-development/SKILL.md) |
| spec-workflow | Requirements, design, planning, and phased implementation workflow | [../../.github/skills/spec-workflow/SKILL.md](../../.github/skills/spec-workflow/SKILL.md) |
| ui-design | High-fidelity frontend and mini-program UI design rules | [../../.github/skills/ui-design/SKILL.md](../../.github/skills/ui-design/SKILL.md) |

## How To Use This Section

- Start from the summary page when you need routing guidance quickly.
- Open the linked `SKILL.md` when you need the exact operating instructions, examples, or constraints.
- Treat these skills as agent workflow references, not app or server runtime modules.

## Notes

- `miniprogram-development` is the only skill in this set with additional reference docs.
- `auth-wechat-miniprogram` is explicitly CloudBase-specific and should not be applied to generic WeChat auth flows.
- `spec-workflow` is process-oriented and expects explicit user confirmation between phases.
- `ui-design` defines strict visual constraints and should be consulted before writing interface code.

## Additional References

- [../../.github/skills/miniprogram-development/references/cloudbase-integration.md](../../.github/skills/miniprogram-development/references/cloudbase-integration.md)
- [../../.github/skills/miniprogram-development/references/devtools-debug-preview.md](../../.github/skills/miniprogram-development/references/devtools-debug-preview.md)