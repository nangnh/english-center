import { spawnSync } from "node:child_process";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { AI_DIR } from "./policy";
import { validate, type JsonSchema } from "./schema";

export interface GateSpec {
  name: string;
  command: string | null;
  required: boolean;
  when?: "touches_user_journey" | "touches_learning_content";
  quick?: boolean;
  note?: string;
}

export interface GateResult {
  name: string;
  required: boolean;
  status: "pass" | "fail" | "skipped";
  exit_code?: number;
  duration_ms?: number;
  log?: string;
  timed_out?: boolean;
}

export interface Finding {
  id: string;
  severity: "P0" | "P1" | "P2";
  title: string;
  in_scope: boolean;
  resolved?: boolean;
  detail?: string;
}

export interface GateFlags {
  touches_user_journey?: boolean;
  touches_learning_content?: boolean;
}

const GATES_SCHEMA: JsonSchema = {
  type: "object",
  required: ["gates"],
  properties: {
    gates: {
      type: "array",
      minItems: 1,
      items: {
        type: "object",
        required: ["name", "command", "required"],
        additionalProperties: false,
        properties: {
          name: { type: "string", pattern: "^[a-z0-9-]+$" },
          command: { type: ["string", "null"] },
          required: { type: "boolean" },
          when: { enum: ["touches_user_journey", "touches_learning_content"] },
          quick: { type: "boolean" },
          note: { type: "string" },
        },
      },
    },
    severity: { type: "object" },
  },
};

export function loadGates(aiDir = AI_DIR): GateSpec[] {
  const file = path.join(aiDir, "policies", "quality-gates.json");
  const data = JSON.parse(readFileSync(file, "utf8"));
  const errors = validate(GATES_SCHEMA, data);
  if (errors.length > 0) {
    throw new Error(`quality-gates.json không hợp lệ:\n${errors.join("\n")}`);
  }
  return (data as { gates: GateSpec[] }).gates;
}

/** Chọn gate áp dụng theo cờ thay đổi. */
export function selectGates(
  specs: GateSpec[],
  flags: GateFlags,
  opts: { quickOnly?: boolean } = {}
): GateSpec[] {
  return specs.filter((g) => {
    if (opts.quickOnly && !g.quick) return false;
    if (g.when && !flags[g.when]) return false;
    return true;
  });
}

const SHELL_META = /[;&|<>$`\\(){}*?!~'"\n]/;

/** Tách lệnh thành argv. Từ chối ký tự shell: gate chạy không qua shell. */
export function parseCommand(command: string): string[] {
  if (SHELL_META.test(command)) {
    throw new Error(`Lệnh gate chứa ký tự shell không cho phép: ${command}`);
  }
  const parts = command.trim().split(/\s+/);
  if (parts.length === 0 || parts[0] === "") throw new Error("Lệnh gate rỗng");
  return parts;
}

const ENV_ALLOW = ["PATH", "HOME", "LANG", "TMPDIR", "SHELL", "USER"];

/** Môi trường tối thiểu: không chuyển biến môi trường chứa secret cho gate. */
export function minimalEnv(): NodeJS.ProcessEnv {
  const env: Record<string, string> = { CI: "1" };
  for (const k of ENV_ALLOW) {
    const v = process.env[k];
    if (v !== undefined) env[k] = v;
  }
  return env as NodeJS.ProcessEnv;
}

export function runGate(
  spec: GateSpec,
  cwd: string,
  timeoutMs: number,
  logDir: string
): GateResult {
  if (spec.command === null) {
    return { name: spec.name, required: spec.required, status: "skipped" };
  }
  const [cmd, ...args] = parseCommand(spec.command);
  const started = Date.now();
  const r = spawnSync(cmd, args, {
    cwd,
    env: minimalEnv(),
    encoding: "utf8",
    timeout: timeoutMs,
    maxBuffer: 64 * 1024 * 1024,
    shell: false,
  });
  const duration = Date.now() - started;
  const timedOut = r.error !== undefined && (r.error as NodeJS.ErrnoException).code === "ETIMEDOUT";
  const exit = typeof r.status === "number" ? r.status : -1;
  mkdirSync(logDir, { recursive: true });
  const logFile = path.join(logDir, `${spec.name}.log`);
  writeFileSync(
    logFile,
    `$ ${spec.command}\n(exit ${exit}${timedOut ? ", TIMEOUT" : ""})\n\n${r.stdout ?? ""}\n${r.stderr ?? ""}${r.error && !timedOut ? `\n${r.error.message}` : ""}`,
    "utf8"
  );
  const pass = exit === 0 && !r.error;
  return {
    name: spec.name,
    required: spec.required,
    status: pass ? "pass" : "fail",
    exit_code: exit,
    duration_ms: duration,
    log: logFile,
    ...(timedOut ? { timed_out: true } : {}),
  };
}

/** Gate bắt buộc thất bại → finding P1 trong scope. */
export function gateFindings(results: GateResult[]): Finding[] {
  return results
    .filter((r) => r.status === "fail")
    .map((r) => ({
      id: `GATE-${r.name}`,
      severity: "P1" as const,
      title: `Gate "${r.name}" thất bại${r.timed_out ? " (quá thời gian)" : ""}`,
      in_scope: true,
      detail: r.log,
    }));
}

/** Mọi gate bắt buộc đã chạy phải pass; gate bị bỏ qua do không áp dụng không tính. */
export function requiredGatesGreen(results: GateResult[]): boolean {
  return results
    .filter((r) => r.required && r.status !== "skipped")
    .every((r) => r.status === "pass");
}
