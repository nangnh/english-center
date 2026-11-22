import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, symlinkSync } from "node:fs";
import path from "node:path";
import { assertSafeId } from "./util";

// Mọi lệnh git dùng execFileSync (không qua shell) để tránh injection.
function git(cwd: string, args: string[]): string {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

export function isClean(repo: string): boolean {
  return git(repo, ["status", "--porcelain"]).trim() === "";
}

export function headSha(cwd: string, ref = "HEAD"): string {
  return git(cwd, ["rev-parse", ref]).trim();
}

export interface Workspace {
  path: string;
  branch: string;
  baseSha: string;
}

/**
 * Tạo worktree + branch ai/<taskId>. Từ chối nếu working tree chính chưa sạch (R4.2).
 * node_modules được liên kết (symlink) từ repo chính, không cài lại để khỏi cần mạng.
 */
export function createWorktree(
  repo: string,
  worktreesDir: string,
  taskId: string
): Workspace {
  assertSafeId(taskId, "taskId");
  if (!isClean(repo)) {
    throw new Error("Working tree chính chưa sạch: hãy commit hoặc stash trước");
  }
  const wtPath = path.join(worktreesDir, taskId);
  if (existsSync(wtPath)) throw new Error(`Worktree đã tồn tại: ${wtPath}`);
  const branch = `ai/${taskId}`;
  const baseSha = headSha(repo);
  mkdirSync(worktreesDir, { recursive: true });
  git(repo, ["worktree", "add", "-b", branch, wtPath, "HEAD"]);
  const nm = path.join(repo, "node_modules");
  if (existsSync(nm)) symlinkSync(nm, path.join(wtPath, "node_modules"), "dir");
  return { path: wtPath, branch, baseSha };
}

/** File đã đổi (kể cả chưa theo dõi) trong worktree, so với commit hiện tại. */
export function changedFiles(wt: string): string[] {
  const out = git(wt, ["status", "--porcelain=v1", "-uall"]);
  const files: string[] = [];
  for (const line of out.split("\n")) {
    if (line.trim() === "") continue;
    const rest = line.slice(3);
    const target = rest.includes(" -> ") ? rest.split(" -> ")[1] : rest;
    files.push(target.replace(/^"|"$/g, ""));
  }
  return files.sort();
}

/** Orchestrator tạo commit (R4.5): chỉ thêm đúng các file đã qua scope check. */
export function commitFiles(
  wt: string,
  files: string[],
  message: string
): string {
  if (files.length === 0) throw new Error("Không có file để commit");
  git(wt, ["add", "--", ...files]);
  git(wt, [
    "-c",
    "user.name=ai-orchestrator",
    "-c",
    "user.email=ai-orchestrator@localhost",
    "commit",
    "-m",
    message,
  ]);
  return headSha(wt);
}

/** Branch đã được merge vào HEAD của repo chính và có commit riêng (không chỉ là nhánh mới tạo). */
export function isBranchMerged(
  repo: string,
  branch: string,
  baseSha: string
): boolean {
  let tip: string;
  try {
    tip = headSha(repo, branch);
  } catch {
    return false;
  }
  if (tip === baseSha) return false;
  try {
    git(repo, ["merge-base", "--is-ancestor", tip, "HEAD"]);
    return true;
  } catch {
    return false;
  }
}

/** Gỡ worktree (không xóa branch). */
export function removeWorktree(repo: string, wtPath: string): void {
  git(repo, ["worktree", "remove", "--force", wtPath]);
}

/** Dấu vân tay nội dung chưa commit (đã theo dõi + chưa theo dõi), để biết agent có sửa thêm không. */
export function fingerprint(wt: string): string {
  const h = createHash("sha256");
  h.update(git(wt, ["diff", "HEAD"]));
  const untracked = git(wt, ["ls-files", "--others", "--exclude-standard"])
    .split("\n")
    .filter((f) => f !== "")
    .sort();
  for (const f of untracked) {
    h.update(f);
    h.update(readFileSync(path.join(wt, f)));
  }
  return h.digest("hex");
}
