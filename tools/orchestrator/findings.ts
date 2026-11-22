import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import type { Findings } from "./machine";
import type { Finding } from "./gates";
import { validateWithSchema } from "./policy";
import { artifactPath, readJson } from "./util";

export interface QaReport {
  gates: unknown[];
  findings: Finding[];
}

export interface SourcedFinding extends Finding {
  source: string;
}

/** Đọc một báo cáo theo qa-report.schema; ném lỗi nếu hỏng để không bỏ sót im lặng. */
export function readReport(file: string, aiDir?: string): QaReport | undefined {
  const data = readJson(file);
  if (data === undefined) return undefined;
  const errors = validateWithSchema("qa-report.schema.json", data, aiDir);
  if (errors.length > 0) {
    throw new Error(`${path.basename(file)} không hợp lệ:\n${errors.join("\n")}`);
  }
  return data as QaReport;
}

export function reviewFiles(root: string, runId: string): string[] {
  const dir = artifactPath(root, runId, "reviews");
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => path.join(dir, f));
}

/** Gộp finding từ qa-report.json và reviews/*.json. */
export function collectFindings(
  root: string,
  runId: string,
  aiDir?: string
): SourcedFinding[] {
  const out: SourcedFinding[] = [];
  const qa = readReport(artifactPath(root, runId, "qa-report.json"), aiDir);
  for (const f of qa?.findings ?? []) out.push({ ...f, source: "qa-report" });
  for (const file of reviewFiles(root, runId)) {
    const rep = readReport(file, aiDir);
    for (const f of rep?.findings ?? []) {
      out.push({ ...f, source: path.basename(file, ".json") });
    }
  }
  return out;
}

export function summarize(findings: Finding[]): Findings {
  const open = findings.filter((f) => !f.resolved);
  return {
    openP0: open.filter((f) => f.severity === "P0").length,
    openP1: open.filter((f) => f.severity === "P1").length,
    openP2: open.filter((f) => f.severity === "P2").length,
    allInScope: open.every((f) => f.in_scope),
  };
}

export function loadFindingSummary(
  root: string,
  runId: string,
  aiDir?: string
): Findings {
  return summarize(collectFindings(root, runId, aiDir));
}
