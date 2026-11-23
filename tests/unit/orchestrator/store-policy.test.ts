// @vitest-environment node
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { validate } from "../../../tools/orchestrator/schema";
import {
  loadBudgets,
  loadScopeControl,
  validateWithSchema,
} from "../../../tools/orchestrator/policy";
import { createRun } from "../../../tools/orchestrator/machine";
import {
  appendAudit,
  loadRun,
  readAudit,
  saveRun,
} from "../../../tools/orchestrator/store";
import { transitionRun } from "../../../tools/orchestrator/run";

const NOW = "2026-11-15T00:00:00.000Z";
let root: string;
beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "orch-"));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("schema validator", () => {
  it("báo thiếu trường, sai kiểu, sai enum, trường thừa", () => {
    const schema = {
      type: "object" as const,
      required: ["a"],
      additionalProperties: false,
      properties: { a: { type: "integer" as const }, b: { enum: ["x", "y"] } },
    };
    expect(validate(schema, { a: 1, b: "x" })).toEqual([]);
    expect(validate(schema, {})).toHaveLength(1);
    expect(validate(schema, { a: "1" })).toHaveLength(1);
    expect(validate(schema, { a: 1, b: "z" })).toHaveLength(1);
    expect(validate(schema, { a: 1, c: 2 })).toHaveLength(1);
  });
});

describe("schemas trong .ai/schemas", () => {
  const goodPlan = {
    version: 1,
    requirements_covered: ["REQ-1"],
    scope: { files: ["src/app/page.tsx"] },
    tasks: [{ id: "T-1", title: "Làm X", agent: "frontend-developer" }],
    risks: [{ description: "r", level: "low" }],
    out_of_scope: [],
  };

  it("plan hợp lệ qua, resolve $ref tới task.schema", () => {
    expect(validateWithSchema("plan.schema.json", goodPlan)).toEqual([]);
  });

  it("plan có task sai agent bị từ chối", () => {
    const bad = { ...goodPlan, tasks: [{ id: "T-1", title: "x", agent: "root" }] };
    expect(validateWithSchema("plan.schema.json", bad).length).toBeGreaterThan(0);
  });

  it("plan thiếu scope.files bị từ chối", () => {
    const bad = { ...goodPlan, scope: { files: [] } };
    expect(validateWithSchema("plan.schema.json", bad).length).toBeGreaterThan(0);
  });

  it("requirements thiếu acceptance_criteria bị từ chối", () => {
    const bad = { requirements: [{ id: "REQ-1", text: "x", acceptance_criteria: [] }] };
    expect(validateWithSchema("requirements.schema.json", bad).length).toBeGreaterThan(0);
  });

  it("approval: hash sai định dạng và checkpoint ngoài 1..6 bị từ chối", () => {
    const base = { run_id: "r", checkpoint: 1, artifact: "plan.json", artifact_sha256: "a".repeat(64), decision: "approve", approver: "me", at: NOW };
    expect(validateWithSchema("approval.schema.json", base)).toEqual([]);
    expect(validateWithSchema("approval.schema.json", { ...base, artifact_sha256: "zz" }).length).toBeGreaterThan(0);
    expect(validateWithSchema("approval.schema.json", { ...base, checkpoint: 7 }).length).toBeGreaterThan(0);
  });

  it("qa-report: severity ngoài P0..P2 bị từ chối", () => {
    const bad = { gates: [], findings: [{ id: "F1", severity: "P9", title: "t", in_scope: true }] };
    expect(validateWithSchema("qa-report.schema.json", bad).length).toBeGreaterThan(0);
  });
});

describe("policy", () => {
  it("nạp budgets và scope-control thật của repo", () => {
    expect(loadBudgets().max_remediation_rounds).toBe(3);
    expect(loadScopeControl().learning_content_paths).toContain("src/data/");
  });

  it("policy sai schema bị từ chối", () => {
    const aiDir = path.join(root, ".ai");
    const pol = path.join(aiDir, "policies");
    require("node:fs").mkdirSync(pol, { recursive: true });
    writeFileSync(path.join(pol, "budgets.json"), JSON.stringify({ max_retries_same_error: "3" }));
    expect(() => loadBudgets(aiDir)).toThrow(/không hợp lệ/);
  });
});

describe("store, audit và resume", () => {
  it("lưu và khôi phục state; resume giữ nguyên state", () => {
    const run = { ...createRun("r1", "t1", NOW), state: "TESTING" as const };
    saveRun(root, run);
    expect(loadRun(root, "r1").state).toBe("TESTING");
  });

  it("audit từ chối sự kiện sai schema", () => {
    expect(() =>
      appendAudit(root, { ts: "bad", runId: "r1", type: "transition", actor: "orchestrator" })
    ).toThrow(/không hợp lệ/);
  });

  it("transitionRun ghi audit cho cả thành công và bị từ chối; chỉ lưu khi thành công", () => {
    saveRun(root, createRun("r1", "t1", NOW));
    const bad = transitionRun(root, "r1", "TESTING", {}, "orchestrator", NOW);
    expect(bad.ok).toBe(false);
    expect(loadRun(root, "r1").state).toBe("CREATED");
    const good = transitionRun(root, "r1", "ANALYZING", {}, "orchestrator", NOW);
    expect(good.ok).toBe(true);
    expect(loadRun(root, "r1").state).toBe("ANALYZING");
    const types = readAudit(root, "r1").map((e) => e.type);
    expect(types).toEqual(["transition_rejected", "transition"]);
    const raw = readFileSync(path.join(root, "r1", "audit.jsonl"), "utf8");
    expect(raw.trim().split("\n")).toHaveLength(2);
  });
});
