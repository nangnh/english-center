import type { ScopeControl } from "./policy";

export interface ScopeViolation {
  file: string;
  reason: string;
}

function normalize(file: string): string {
  return file.replace(/\\/g, "/").replace(/^\.\//, "");
}

/** Mục kết thúc bằng "/" khớp theo thư mục; ngược lại khớp đúng file. */
export function matchesPath(file: string, entry: string): boolean {
  const f = normalize(file);
  const e = normalize(entry);
  return e.endsWith("/") ? f.startsWith(e) : f === e;
}

export function touchesLearningContent(
  changed: string[],
  scope: ScopeControl
): boolean {
  return changed.some((f) =>
    scope.learning_content_paths.some((p) => matchesPath(f, p))
  );
}

/** So danh sách file đổi với allowlist của plan đã duyệt (R4.3). */
export function checkScope(
  changed: string[],
  allowlist: string[],
  scope: ScopeControl
): ScopeViolation[] {
  const violations: ScopeViolation[] = [];
  for (const raw of changed) {
    const file = normalize(raw);
    if (file.split("/").includes("..") || file.startsWith("/")) {
      violations.push({ file, reason: "đường dẫn thoát khỏi worktree" });
      continue;
    }
    if (scope.always_forbidden_paths.some((p) => matchesPath(file, p))) {
      violations.push({ file, reason: "đường dẫn luôn bị cấm" });
      continue;
    }
    if (!allowlist.some((p) => matchesPath(file, p))) {
      violations.push({ file, reason: "ngoài allowlist của plan" });
    }
  }
  return violations;
}
