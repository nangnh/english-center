# AI Workflow Guide

How to run a feature through the orchestrator (`tools/orchestrator/`, config in `.ai/`).
Design details: `.kiro/specs/ai-workflow-platform/design.md`.

The orchestrator does not call agents. It checks their output, enforces the rules, and stops at your approval points. You (or Kiro) do each agent step.

## 1. Before you start

- Commit or stash all changes. A dirty working tree blocks worktree creation at `PREPARING`.
- Always put a standalone `--` after the script name, or npm swallows your flags:

```bash
npm run ai -- new ui-v2 --request path/to/request.md     # correct
npm run ai new ui-v2 --request path/to/request.md        # WRONG: "Thiếu --request"
```

- `<feature-id>`: lowercase letters, digits, hyphens only, at most 49 characters (`daily-streak`). Run id = `<date>-<feature-id>`, for example `2026-11-15-daily-streak`. Commands after `new` take the run id.
- The request file should describe what the feature must do, not a list of implementation tasks.

## 2. Commands

| Command | What it does |
|---|---|
| `new <feature-id> --request <file.md>` | Create a run and copy the request into it |
| `status [run-id]` | List runs, or show one run's state and next step (does not count as an agent call) |
| `next <run-id> [--model <name>] [--json]` | Print the instructions, contract and recommended model for the agent at the current step. `--model` records the model you actually used in the audit log. `--json` (put it last) prints machine-readable output with `kind`, `parallel`, `waves`, `checkpoint` |
| `advance <run-id>` | Run all automatic steps until an agent, a checkpoint, or the end |
| `approve <run-id> --checkpoint <1-6> --by <name>` | Approve a checkpoint (checkpoint 5 = design, also needs `--design <id>`; 6 = accept release) |
| `request-changes <run-id> --checkpoint <1-5> --by <name> --feedback "..."` | Send the work back |
| `reject <run-id> --checkpoint <1-5> --by <name> --feedback "..."` | Reject; usually cancels the run |
| `resume <run-id> --by <name>` | Continue a `BLOCKED` run from where it stopped |
| `cancel <run-id> --by <name>` | Cancel the run |
| `confirm-merged <run-id> --by <name>` | Tell the orchestrator you merged the branch |
| `cleanup <run-id>` | Remove the worktree of a finished run (the branch stays) |

`request-changes` and `reject` require `--feedback`. After any decision the CLI runs `advance` for you.

## 3. The flow

```
new → advance
  ANALYZING   agent: product-analyst   → requirements.json (has_ui true/false)
  DESIGNING   agent: ui-designer       → ≥2 Stitch designs      (only if has_ui)
  ▶ Checkpoint D (5): you pick a design with --design <id>
  PLANNING    agent: architect         → plan.json (file allowlist, risk flags)
  ▶ Checkpoint 1: you approve the plan
  PREPARING   worktree + branch ai/<feature-id>, baseline gates
  IMPLEMENTING  agents: frontend-developer, qa-engineer (inside the worktree)
              → lint / typecheck / unit run automatically
  ▶ Checkpoint 2: only if learning content, storage schema, or dependencies changed
  TESTING     all gates (build, e2e when UI changed)
  REVIEWING   independent reviewers: code-reviewer (+ design-auditor, content-reviewer when relevant)
  TRIAGE / REMEDIATING   fix P0/P1 findings, then TESTING again
  ▶ Checkpoint 3: only if a finding is outside the approved scope
  ▶ Checkpoint 4: verify output (PR summary, gate evidence, known issues)
  RELEASING   agent: release-manager   → release.json + release-notes.md (local only, no deploy)
  ▶ Checkpoint 6: accept release
  READY_TO_MERGE → you merge ai/<feature-id> → confirm-merged → COMPLETED
```

## 3b. Autopilot mode (Kiro runs the loop)

Instead of running `next` and `advance` yourself, send Kiro a feature request, for example "Chạy team cho tính năng: ..." (or write `.ai/requests/<id>.md` with the `feature-request` skill). Kiro activates the `team-conductor` skill and:

1. runs `new`, then loops `advance` → `next <run-id> --json`,
2. gives each agent step to a sub-agent (reviewers in parallel, each in a fresh session; tasks of the same plan `wave` in parallel),
3. stops at human gates: design (5), plan (1), verify output (4), accept release (6), plus conditional gates 2 and 3,
4. runs your decision (`approve` etc.) only after you state it in chat. A hook asks you to confirm again.

Parallel tasks: `plan.json` tasks may carry `wave` and `files`. Tasks in one wave must not share files; the orchestrator rejects the plan otherwise.

## 4. A typical session

```bash
npm run ai -- new daily-streak --request request.md
npm run ai -- advance 2026-11-15-daily-streak       # waits for requirements.json
npm run ai -- next    2026-11-15-daily-streak       # instructions for the agent
```

Give the `next` output to Kiro, for example:

> Run `npm run ai -- next <run-id>`, act as the agent it describes, write the artifact it asks for, then run `npm run ai -- advance <run-id>`.

Repeat `next` → agent → `advance` until the run stops at a checkpoint. Then:

1. Read `.ai/runs/<run-id>/approvals/<n>-package.md` (for checkpoint 5, also view the images in `artifacts/designs/`).
2. Decide:
```bash
npm run ai -- approve 2026-11-15-daily-streak --checkpoint 5 --by nang --design B
npm run ai -- approve 2026-11-15-daily-streak --checkpoint 1 --by nang
```

Your decision is tied to the artifact's hash. If the artifact changes after the package was generated, run `advance` to regenerate the package, then decide again.

Reviewers must run in separate sessions from the agent that implemented the work.

## 5. Where things live

```
.ai/runs/<run-id>/
├── state.json            current state, remediation rounds, counters
├── audit.jsonl           every transition, decision, gate, retry, timeout, budget stop
├── approvals/            <n>-package.md/.json, <n>-decision-<k>.json
└── artifacts/
    ├── request.md, requirements.json, plan.json
    ├── designs.json, designs/<id>/*.png, selected-design.json
    ├── workspace.json    worktree path, branch, base and commit sha
    ├── baseline-report.json, implementation-report.json, qa-report.json
    ├── reviews/<agent>.json   (old rounds in reviews-history/)
    ├── remediation-plan.md, pr-summary.md, merged.json
    └── logs/<gate>.log
```

The worktree is at `../ioe-grade2-wt/<feature-id>`. `.ai/runs/` is git-ignored.

## 6. Model assignment

`.ai/policies/models.json` assigns each agent a tier (`deep`, `standard`, `fast`), and each tier maps to a model name. `next` prints the recommended model per agent.

| Tier | Agents (default) |
|---|---|
| deep | architect, code-reviewer, content-reviewer |
| standard | product-analyst, ui-designer, frontend-developer, qa-engineer, design-auditor, release-manager |

- All three tiers default to `auto` (the tool picks). Replace them with real model names you have, for example `"deep": "<your strongest model>"`.
- This is a recommendation. The orchestrator never calls a model, so it cannot force one. Select the model in Kiro (or your agent tool) yourself.
- Run `next <run-id> --model <name>` to record which model you used. If a reviewer uses the same model as the implementation step, `next` prints a warning (switch off with `warn_reviewer_same_model_as_implementer`).
- The `stitch.modelId` field is for Stitch's own model parameter; leave it empty for Stitch's default.

## 7. What stops a run

A run becomes `BLOCKED` (state.json has `blockedReason`) when:

| Cause | Default limit |
|---|---|
| File changed outside the plan's allowlist, or a forbidden path (`.env`, `.github/workflows/`, `next.config.mjs`) | none |
| Same gate failure repeats | 3 |
| Remediation rounds used up | 3 |
| A stage the orchestrator runs itself (PREPARING, IMPLEMENTATION_CHECK, TESTING, TRIAGE) takes too long. Stages that wait for an agent or for you are not timed; they are limited by agent calls and repeated errors | 30 min |
| Agent calls (`next`) in one run | 40 |
| Baseline gates already red before any change | none |
| UI files changed although `has_ui` is false | none |

Fix the cause, then run `resume`, or `cancel`. Limits are in `.ai/policies/budgets.json`. `resume` restarts the stage timer.

Other waiting messages: "working tree chính chưa sạch" means commit or stash and run `advance` again; "chưa có thay đổi mới" in remediation means the agent has not changed anything since the last test.

## 8. Rules the orchestrator enforces

- No checkpoint can be skipped. Approve only works on the exact artifact version you read.
- Agents never commit, push, merge, or deploy. The orchestrator commits to the feature branch only after scope and gates pass, and never merges or deploys.
- P0/P1 findings block delivery. P2 findings are listed as known issues in the PR summary.
- The build gate runs `npx next build`, not `npm run build`, so the `prebuild` audio generation (which may call an external TTS service) is not triggered.
- Gate commands run without a shell and with a minimal environment (no secrets).

## 9. Current limits

- Never run on a real feature yet. Tests use fake git and gates, and one real CLI run stopped correctly at `PREPARING` on a dirty tree.
- Stitch has not been called yet.
- Agent permissions are not enforced by an OS sandbox. Enforcement is the separate worktree, the allowlist, and the diff check. Whether the executor (Kiro) actually respects each agent's contract is not checked.
- Reviewer independence (separate session) is declared in the contract but not verified. Model use is only what you report with `--model`.
- Content correctness relies on the `content-reviewer` agent plus your checkpoint 2 approval.

## 10. Related files

- `README.md`: short version of this guide
- `.ai/agents/*.md`: agent contracts and briefings
- `.ai/policies/`: budgets, scope control, quality gates, models
- `.ai/schemas/`: artifact formats
- `.kiro/specs/ai-workflow-platform/`: requirements, design, tasks
- `.kiro/steering/agent-workflow.md`: rules for ordinary Kiro sessions
- `.kiro/steering/team-autopilot.md`, `.kiro/skills/team-conductor/`, `.kiro/skills/feature-request/`: autopilot rules and skills
- `.kiro/hooks/human-only-gates.json`: asks you before any approve/reject/resume/cancel command
