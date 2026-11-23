// @vitest-environment node
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { loadAllAgents, parseAgentFile } from "../../../tools/orchestrator/agents";
import { recordAgentCall, recordRetry, remediationExhausted, stageTimedOut } from "../../../tools/orchestrator/budget";
import {
  gateFindings,
  loadGates,
  minimalEnv,
  parseCommand,
  requiredGatesGreen,
  runGate,
  selectGates,
  type GateSpec,
} from "../../../tools/orchestrator/gates";
import { createRun, TRANSITIONS } from "../../../tools/orchestrator/machine";
import { loadBudgets, loadModels, loadScopeControl, modelFor, validateWithSchema } from "../../../tools/orchestrator/policy";
import { checkScope, matchesPath, touchesLearningContent } from "../../../tools/orchestrator/scope";
import { render } from "../../../tools/orchestrator/templates";
import { loadWorkflow } from "../../../tools/orchestrator/workflow";
import {
  changedFiles,
  commitFiles,
  createWorktree,
  fingerprint,
  headSha,
  isBranchMerged,
  isClean,
  removeWorktree,
} from "../../../tools/orchestrator/worktree";

const NOW = "2026-11-15T00:00:00.000Z";
let tmp: string;
beforeEach(() => {
  tmp = mkdtempSync(path.join(tmpdir(), "infra-"));
});
afterEach(() => rmSync(tmp, { recursive: true, force: true }));

describe("scope", () => {
  const scope = loadScopeControl();
  it("khớp thư mục (kết thúc /) hoặc đúng file", () => {
    expect(matchesPath("src/data/q.json", "src/data/")).toBe(true);
    expect(matchesPath("src/database.ts", "src/data/")).toBe(false);
    expect(matchesPath("src/a.ts", "src/a.ts")).toBe(true);
    expect(matchesPath("src/a.tsx", "src/a.ts")).toBe(false);
  });
  it("chặn file ngoài allowlist, file cấm và đường dẫn thoát", () => {
    const v = checkScope(["src/a.ts", "src/b.ts", ".env", "../x", "/etc/passwd", "next.config.mjs"], ["src/a.ts", ".env", "next.config.mjs"], scope);
    expect(v.map((x) => x.file).sort()).toEqual(["../x", "/etc/passwd", ".env", "next.config.mjs", "src/b.ts"].sort());
    expect(checkScope(["src/a.ts"], ["src/a.ts"], scope)).toEqual([]);
  });
  it("nhận diện nội dung học", () => {
    expect(touchesLearningContent(["src/data/questions.json"], scope)).toBe(true);
    expect(touchesLearningContent(["public/illustrations/cat.svg"], scope)).toBe(true);
    expect(touchesLearningContent(["src/app/page.tsx"], scope)).toBe(false);
  });
});

describe("budget", () => {
  const b = loadBudgets();
  const run = createRun("r", "t", NOW);
  it("giới hạn lượt gọi agent", () => {
    let r = run;
    for (let i = 0; i < b.max_agent_calls_per_run; i++) {
      const x = recordAgentCall(r, b);
      expect(x.ok).toBe(true);
      if (x.ok) r = x.run;
    }
    expect(recordAgentCall(r, b).ok).toBe(false);
  });
  it("đủ số lần lỗi giống nhau thì hết ngân sách; lỗi khác không bị tính chung", () => {
    let r = run;
    for (let i = 0; i < b.max_retries_same_error - 1; i++) {
      const x = recordRetry(r, "lint", b);
      expect(x.ok).toBe(true);
      if (x.ok) r = x.run;
    }
    expect(recordRetry(r, "lint", b).ok).toBe(false);
    expect(recordRetry(r, "unit", b).ok).toBe(true);
  });
  it("vòng remediation và thời gian stage", () => {
    expect(remediationExhausted({ ...run, remediationRounds: b.max_remediation_rounds }, b)).toBe(true);
    expect(remediationExhausted(run, b)).toBe(false);
    const later = new Date(Date.parse(NOW) + (b.max_stage_minutes + 1) * 60_000).toISOString();
    expect(stageTimedOut(run, later, b)).toBe(true);
    expect(stageTimedOut(run, NOW, b)).toBe(false);
  });
});

describe("gates", () => {
  it("quality-gates.json hợp lệ và có gate cần thiết", () => {
    const names = loadGates().map((g) => g.name);
    expect(names).toEqual(expect.arrayContaining(["build", "lint", "typecheck", "unit", "e2e", "content"]));
  });
  it("gate build không dùng npm run build (tránh prebuild gọi dịch vụ TTS ngoài)", () => {
    expect(loadGates().find((g) => g.name === "build")?.command).toBe("npx next build");
  });
  it("chọn gate theo cờ và theo quickOnly", () => {
    const g = loadGates();
    expect(selectGates(g, {}).map((x) => x.name)).not.toContain("e2e");
    expect(selectGates(g, { touches_user_journey: true }).map((x) => x.name)).toContain("e2e");
    expect(selectGates(g, { touches_user_journey: true }, { quickOnly: true }).map((x) => x.name).sort()).toEqual(["lint", "typecheck", "unit"]);
  });
  it("từ chối ký tự shell trong lệnh", () => {
    for (const bad of ["npm test; rm -rf /", "a && b", "a | b", "echo $HOME", "a `b`", "a > f", "a\\b"]) {
      expect(() => parseCommand(bad)).toThrow();
    }
    expect(parseCommand("npx next build")).toEqual(["npx", "next", "build"]);
  });
  it("môi trường gate không chứa secret", () => {
    process.env.MY_SECRET_TOKEN = "s3cret";
    const env = minimalEnv();
    delete process.env.MY_SECRET_TOKEN;
    expect(env.MY_SECRET_TOKEN).toBeUndefined();
    expect(env.CI).toBe("1");
  });
  it("chạy lệnh thật: pass, fail, timeout, bỏ qua; ghi log", () => {
    const spec = (name: string, command: string | null): GateSpec => ({ name, command, required: true });
    const logs = path.join(tmp, "logs");
    const ok = runGate(spec("ok", "node --version"), tmp, 20_000, logs);
    expect(ok.status).toBe("pass");
    expect(existsSync(path.join(logs, "ok.log"))).toBe(true);
    const bad = runGate(spec("bad", "node --no-such-flag-xyz"), tmp, 20_000, logs);
    expect(bad.status).toBe("fail");
    const slow = runGate(spec("slow", "sleep 5"), tmp, 200, logs);
    expect(slow.status).toBe("fail");
    expect(slow.timed_out).toBe(true);
    expect(runGate(spec("skip", null), tmp, 1000, logs).status).toBe("skipped");
    expect(requiredGatesGreen([ok, runGate(spec("skip", null), tmp, 1, logs)])).toBe(true);
    expect(requiredGatesGreen([ok, bad])).toBe(false);
    expect(gateFindings([ok, bad, slow]).map((f) => f.id)).toEqual(["GATE-bad", "GATE-slow"]);
    expect(validateWithSchema("qa-report.schema.json", { gates: [ok, bad, slow], findings: gateFindings([bad, slow]) })).toEqual([]);
  });
});

describe("worktree (repo git tạm)", () => {
  const git = (cwd: string, ...args: string[]) =>
    execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...args], { cwd, encoding: "utf8" });
  let repo: string;
  let wts: string;
  beforeEach(() => {
    repo = path.join(tmp, "repo");
    wts = path.join(tmp, "repo-wt");
    mkdirSync(repo);
    git(repo, "init", "-q", "-b", "main");
    writeFileSync(path.join(repo, "a.txt"), "a\n");
    mkdirSync(path.join(repo, "node_modules"));
    writeFileSync(path.join(repo, ".gitignore"), "node_modules\n");
    git(repo, "add", ".");
    git(repo, "commit", "-q", "-m", "init");
  });

  it("tạo worktree + branch ai/<id>, liên kết node_modules, từ chối khi bẩn hoặc id xấu", () => {
    const ws = createWorktree(repo, wts, "feat-1");
    expect(ws.branch).toBe("ai/feat-1");
    expect(existsSync(path.join(ws.path, "a.txt"))).toBe(true);
    expect(existsSync(path.join(ws.path, "node_modules"))).toBe(true);
    expect(git(repo, "branch", "--list", "ai/feat-1")).toMatch(/ai\/feat-1/);
    expect(() => createWorktree(repo, wts, "feat-1")).toThrow(/đã tồn tại/);
    expect(() => createWorktree(repo, wts, "../evil")).toThrow(/không hợp lệ/);
    expect(() => createWorktree(repo, wts, "a;b")).toThrow(/không hợp lệ/);
    writeFileSync(path.join(repo, "dirty.txt"), "x");
    expect(isClean(repo)).toBe(false);
    expect(() => createWorktree(repo, wts, "feat-2")).toThrow(/chưa sạch/);
    expect(existsSync(path.join(wts, "feat-2"))).toBe(false);
  });

  it("changedFiles thấy file sửa, mới, đổi tên; không thấy node_modules", () => {
    const ws = createWorktree(repo, wts, "feat-1");
    expect(changedFiles(ws.path)).toEqual([]);
    writeFileSync(path.join(ws.path, "a.txt"), "changed\n");
    mkdirSync(path.join(ws.path, "src"));
    writeFileSync(path.join(ws.path, "src", "new.ts"), "x");
    expect(changedFiles(ws.path)).toEqual(["a.txt", "src/new.ts"]);
  });

  it("fingerprint đổi khi nội dung đổi, kể cả file mới", () => {
    const ws = createWorktree(repo, wts, "feat-1");
    const f0 = fingerprint(ws.path);
    writeFileSync(path.join(ws.path, "n.txt"), "1");
    const f1 = fingerprint(ws.path);
    writeFileSync(path.join(ws.path, "n.txt"), "2");
    const f2 = fingerprint(ws.path);
    expect(new Set([f0, f1, f2]).size).toBe(3);
    expect(fingerprint(ws.path)).toBe(f2);
  });

  it("commitFiles chỉ commit file chỉ định; không đụng repo chính; phát hiện merge", () => {
    const ws = createWorktree(repo, wts, "feat-1");
    writeFileSync(path.join(ws.path, "a.txt"), "changed\n");
    writeFileSync(path.join(ws.path, "leftover.txt"), "không được commit");
    const mainBefore = headSha(repo);
    expect(isBranchMerged(repo, ws.branch, ws.baseSha)).toBe(false);
    const sha = commitFiles(ws.path, ["a.txt"], "feat: x");
    expect(sha).not.toBe(ws.baseSha);
    expect(git(ws.path, "show", "--name-only", "--format=", "HEAD").trim()).toBe("a.txt");
    expect(headSha(repo)).toBe(mainBefore);
    expect(isBranchMerged(repo, ws.branch, ws.baseSha)).toBe(false);
    git(repo, "merge", "-q", "--no-ff", "-m", "merge", ws.branch);
    expect(isBranchMerged(repo, ws.branch, ws.baseSha)).toBe(true);
    expect(readFileSync(path.join(repo, "a.txt"), "utf8")).toBe("changed\n");
    expect(existsSync(path.join(repo, "leftover.txt"))).toBe(false);
    expect(() => commitFiles(ws.path, [], "x")).toThrow();
  });

  it("removeWorktree gỡ thư mục nhưng giữ branch", () => {
    const ws = createWorktree(repo, wts, "feat-1");
    removeWorktree(repo, ws.path);
    expect(existsSync(ws.path)).toBe(false);
    expect(git(repo, "branch", "--list", "ai/feat-1")).toMatch(/ai\/feat-1/);
  });
});

describe("agent contract, workflow, template", () => {
  it("mọi agent có contract hợp lệ, không có quyền commit/push/merge/deploy/network", () => {
    const agents = loadAllAgents();
    expect(agents.map((a) => a.name).sort()).toEqual([
      "architect", "code-reviewer", "content-reviewer", "design-auditor",
      "frontend-developer", "product-analyst", "qa-engineer", "release-manager", "ui-designer",
    ]);
    for (const a of agents) {
      expect(a.permissions.commit).toBe(false);
      expect(a.permissions.push).toBe(false);
      expect(a.permissions.merge).toBe(false);
      expect(a.permissions.deploy).toBe(false);
      expect(a.permissions.network).toBe(false);
    }
  });
  it("reviewer chạy phiên độc lập và không có quyền ghi vào mã nguồn", () => {
    for (const a of loadAllAgents().filter((x) => x.name.endsWith("reviewer") || x.name === "design-auditor")) {
      expect(a.independent_session).toBe(true);
      expect(a.permissions.write).toBe("artifacts");
    }
  });
  it("contract cho phép commit bị từ chối", () => {
    const text = '```json\n' + JSON.stringify({
      name: "x", role: "r", inputs: ["a"], outputs: ["b"], constraints: ["c"],
      permissions: { read: true, write: "none", execute_tests: false, commit: true, push: false, merge: false, deploy: false, network: false },
    }) + "\n```";
    const errs = validateWithSchema("agent.schema.json", parseAgentFile(text));
    expect(errs.join()).toMatch(/commit/);
    expect(() => parseAgentFile("không có json")).toThrow();
  });
  it("workflow chỉ nhắc state có thật và agent có thật", () => {
    const wf = loadWorkflow();
    const states = new Set(TRANSITIONS.flatMap((t) => [t.from, t.to]));
    const names = new Set(loadAllAgents().map((a) => a.name));
    for (const s of wf.stages) {
      expect(states.has(s.state), s.state).toBe(true);
      for (const a of s.agents) expect(names.has(a), a).toBe(true);
    }
  });
  it("render báo lỗi khi thiếu giá trị placeholder", () => {
    expect(render("a {{x}} b", { x: "1" })).toBe("a 1 b");
    expect(() => render("{{y}}", {})).toThrow(/y/);
  });
});

describe("model assignment", () => {
  it("mọi agent có tier hợp lệ, và tier trỏ tới một model", () => {
    const m = loadModels();
    for (const a of loadAllAgents()) {
      const r = modelFor(m, a.name);
      expect(r.model.length, a.name).toBeGreaterThan(0);
      expect(m.tiers[r.tier], a.name).toBeDefined();
    }
  });
  it("không có assignment cho agent không tồn tại", () => {
    const names = new Set(loadAllAgents().map((a) => a.name));
    for (const k of Object.keys(loadModels().assignments)) expect(names.has(k), k).toBe(true);
  });
  it("tier không có trong tiers bị từ chối; agent chưa gán bị báo lỗi", () => {
    const aiDir = path.join(tmp, ".ai");
    mkdirSync(path.join(aiDir, "policies"), { recursive: true });
    writeFileSync(path.join(aiDir, "policies", "models.json"), JSON.stringify({
      tiers: { deep: "a", standard: "b", fast: "c" },
      assignments: { x: "ultra" },
    }));
    expect(() => loadModels(aiDir)).toThrow(/ultra/);
    expect(() => modelFor({ tiers: { deep: "a", standard: "b", fast: "c" }, assignments: {} }, "y")).toThrow(/chưa gán/);
  });
});
