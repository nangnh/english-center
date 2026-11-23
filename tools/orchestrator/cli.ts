/* CLI của orchestrator. Chạy: npm run ai -- <lệnh> ... */
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { recordDecision, type Checkpoint } from "./approval";
import { advance, nextAction, type Ctx } from "./engine";
import { loadGates } from "./gates";
import { createRun, type Decision } from "./machine";
import { AI_DIR, loadBudgets, loadScopeControl } from "./policy";
import { realPorts } from "./ports";
import { transitionRun } from "./run";
import { appendAudit, loadRun, saveRun } from "./store";
import { artifactPath, assertSafeId, writeJson } from "./util";
import { removeWorktree } from "./worktree";

const REPO = path.resolve(__dirname, "../..");
const RUNS = path.join(AI_DIR, "runs");

function parseArgs(argv: string[]): { pos: string[]; opt: Record<string, string> } {
  const pos: string[] = [];
  const opt: Record<string, string> = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const next = argv[i + 1];
      if (next === undefined || next.startsWith("--")) opt[a.slice(2)] = "true";
      else {
        opt[a.slice(2)] = next;
        i++;
      }
    } else pos.push(a);
  }
  return { pos, opt };
}

function makeCtx(): Ctx {
  return {
    root: RUNS,
    aiDir: AI_DIR,
    ports: realPorts(REPO),
    budgets: loadBudgets(),
    scope: loadScopeControl(),
    gates: loadGates(),
  };
}

const USAGE = `Dùng: npm run ai -- <lệnh>

  new <feature-id> --request <file.md>   Tạo run mới từ file yêu cầu
  status [run-id]                         Xem trạng thái (hoặc liệt kê run)
  next <run-id> [--model <tên>] [--json]  Việc kế tiếp, hướng dẫn và model khuyến nghị cho agent
                                          (--model: ghi model bạn thực sự dùng vào audit;
                                           --json: dạng máy đọc, có parallel/waves/checkpoint)
  advance <run-id>                        Chạy các bước tự động đến điểm dừng
  approve|request-changes|reject <run-id> --checkpoint <1-6> --by <tên> [--feedback "..."]
                                          Checkpoint 5 = chọn thiết kế (approve cần --design <id>), 6 = chấp nhận phát hành
  resume <run-id> --by <tên>              Tiếp tục run BLOCKED
  cancel <run-id> --by <tên>              Hủy run
  confirm-merged <run-id> --by <tên>      Xác nhận PR đã merge (sau khi bạn merge)
  cleanup <run-id>                        Gỡ worktree của run đã kết thúc`;

function need(opt: Record<string, string>, key: string): string {
  const v = opt[key];
  if (!v || v === "true") throw new Error(`Thiếu --${key}`);
  return v;
}

function runIdArg(pos: string[]): string {
  const id = pos[1];
  if (!id) throw new Error("Thiếu run-id");
  if (!/^[a-z0-9][a-z0-9-]{0,80}$/.test(id)) throw new Error("run-id không hợp lệ");
  return id;
}

function main(argv: string[]): number {
  const { pos, opt } = parseArgs(argv);
  const cmd = pos[0];

  switch (cmd) {
    case "new": {
      const feature = pos[1];
      if (!feature) throw new Error("Thiếu feature-id");
      assertSafeId(feature, "feature-id");
      const request = path.resolve(need(opt, "request"));
      if (!existsSync(request)) throw new Error(`Không thấy file yêu cầu: ${request}`);
      const now = new Date().toISOString();
      const runId = `${now.slice(0, 10)}-${feature}`;
      if (existsSync(path.join(RUNS, runId))) throw new Error(`Run đã tồn tại: ${runId}`);
      saveRun(RUNS, createRun(runId, feature, now));
      mkdirSync(artifactPath(RUNS, runId, ""), { recursive: true });
      copyFileSync(request, artifactPath(RUNS, runId, "request.md"));
      appendAudit(RUNS, { ts: now, runId, type: "transition", actor: "human", to: "CREATED", reason: "tạo run" });
      console.log(`Đã tạo run ${runId}. Chạy: npm run ai -- advance ${runId}`);
      return 0;
    }

    case "status": {
      if (!pos[1]) {
        const ids = existsSync(RUNS) ? readdirSync(RUNS).sort() : [];
        if (ids.length === 0) console.log("Chưa có run nào.");
        for (const id of ids) {
          const r = loadRun(RUNS, id);
          console.log(`${id}\t${r.state}`);
        }
        return 0;
      }
      const run = loadRun(RUNS, runIdArg(pos));
      console.log(JSON.stringify(run, null, 2));
      const na = nextAction(makeCtx(), run.runId, { record: false });
      console.log(`\nViệc kế tiếp: [${na.kind}] ${na.message}`);
      return 0;
    }

    case "next": {
      const model = opt.model && opt.model !== "true" ? opt.model : undefined;
      const na = nextAction(makeCtx(), runIdArg(pos), { model });
      if (opt.json === "true") {
        // Dạng máy đọc cho conductor: bỏ briefing dài, chỉ giữ tên agent và đường dẫn contract.
        const brief = na.agents.map(({ name, tier, model: m }) => ({ name, tier, model: m, contract: `.ai/agents/${name}.md` }));
        console.log(JSON.stringify({ ...na, agents: brief }, null, 2));
        return 0;
      }
      console.log(`State: ${na.state} (${na.kind})\n${na.message}`);
      for (const w of na.warnings) console.log(`CẢNH BÁO: ${w}`);
      for (const a of na.agents) {
        console.log(`\n===== Agent: ${a.name} · model khuyến nghị: ${a.model} (tier ${a.tier}) =====\n${a.briefing}`);
      }
      return 0;
    }

    case "advance": {
      const r = advance(makeCtx(), runIdArg(pos));
      for (const l of r.log) console.log(l);
      console.log(`State hiện tại: ${r.state}`);
      if (r.waitingFor) console.log(`Đang chờ: ${r.waitingFor}`);
      return 0;
    }

    case "approve":
    case "request-changes":
    case "reject": {
      const runId = runIdArg(pos);
      const decision = (cmd === "approve" ? "approve" : cmd === "reject" ? "reject" : "request_changes") as Decision;
      const cp = Number(need(opt, "checkpoint"));
      if (![1, 2, 3, 4, 5, 6].includes(cp)) throw new Error("--checkpoint phải từ 1 đến 6 (5 = chọn thiết kế, 6 = chấp nhận phát hành)");
      const res = recordDecision(RUNS, runId, {
        checkpoint: cp as Checkpoint,
        decision,
        approver: need(opt, "by"),
        feedback: opt.feedback && opt.feedback !== "true" ? opt.feedback : undefined,
        design: opt.design && opt.design !== "true" ? opt.design : undefined,
      });
      if (!res.ok) {
        console.error(`Không ghi nhận được: ${res.error}`);
        return 1;
      }
      console.log(`Đã ghi quyết định. State: ${res.state}`);
      const r = advance(makeCtx(), runId);
      for (const l of r.log) console.log(l);
      if (r.waitingFor) console.log(`Đang chờ: ${r.waitingFor}`);
      return 0;
    }

    case "resume": {
      const runId = runIdArg(pos);
      const run = loadRun(RUNS, runId);
      if (run.state !== "BLOCKED" || !run.blockedFrom) throw new Error("Run không ở trạng thái BLOCKED");
      need(opt, "by");
      const r = transitionRun(RUNS, runId, run.blockedFrom, { humanAction: "resume" }, "human");
      console.log(r.ok ? `Đã resume về ${r.run.state}` : `Không resume được: ${r.reason}`);
      return r.ok ? 0 : 1;
    }

    case "cancel": {
      const runId = runIdArg(pos);
      need(opt, "by");
      const r = transitionRun(RUNS, runId, "CANCELLED", { humanAction: "cancel" }, "human");
      console.log(r.ok ? "Đã hủy run." : `Không hủy được: ${r.reason}`);
      return r.ok ? 0 : 1;
    }

    case "confirm-merged": {
      const runId = runIdArg(pos);
      const by = need(opt, "by");
      const run = loadRun(RUNS, runId);
      if (run.state !== "READY_TO_MERGE") throw new Error("Run chưa ở READY_TO_MERGE");
      writeJson(artifactPath(RUNS, runId, "merged.json"), { by, at: new Date().toISOString() });
      appendAudit(RUNS, { ts: new Date().toISOString(), runId, type: "approval", actor: "human", reason: `xác nhận đã merge (${by})` });
      const r = advance(makeCtx(), runId);
      console.log(`State: ${r.state}`);
      return 0;
    }

    case "cleanup": {
      const runId = runIdArg(pos);
      const run = loadRun(RUNS, runId);
      if (!["COMPLETED", "CANCELLED", "FAILED"].includes(run.state)) {
        throw new Error("Chỉ gỡ worktree của run đã kết thúc");
      }
      const wsFile = artifactPath(RUNS, runId, "workspace.json");
      if (!existsSync(wsFile)) throw new Error("Run không có worktree");
      const ws = JSON.parse(readFileSync(wsFile, "utf8")) as { path: string };
      removeWorktree(REPO, ws.path);
      console.log(`Đã gỡ worktree ${ws.path} (branch giữ nguyên).`);
      return 0;
    }

    default:
      console.log(USAGE);
      return cmd ? 1 : 0;
  }
}

try {
  process.exitCode = main(process.argv.slice(2));
} catch (e) {
  console.error(`Lỗi: ${(e as Error).message}`);
  process.exitCode = 1;
}
