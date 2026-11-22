import path from "node:path";
import type { Ports } from "./engine";
import { runGate } from "./gates";
import {
  changedFiles,
  commitFiles,
  createWorktree,
  fingerprint,
  headSha,
  isBranchMerged,
  isClean,
} from "./worktree";

/** Cổng thật: git và lệnh gate chạy trên máy này. Worktree nằm ở ../<tên-repo>-wt/<task-id>. */
export function realPorts(repoRoot: string): Ports {
  const worktreesDir = path.join(
    path.dirname(repoRoot),
    `${path.basename(repoRoot)}-wt`
  );
  return {
    now: () => new Date().toISOString(),
    isRepoClean: () => isClean(repoRoot),
    createWorktree: (taskId) => createWorktree(repoRoot, worktreesDir, taskId),
    changedFiles,
    commit: commitFiles,
    headSha: (wt) => headSha(wt),
    fingerprint,
    runGate,
    isMerged: (branch, baseSha) => isBranchMerged(repoRoot, branch, baseSha),
  };
}
