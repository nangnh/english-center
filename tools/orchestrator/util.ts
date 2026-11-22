import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";

export function runPath(root: string, runId: string): string {
  return path.join(root, runId);
}

export function artifactsDir(root: string, runId: string): string {
  return path.join(runPath(root, runId), "artifacts");
}

export function artifactPath(root: string, runId: string, name: string): string {
  return path.join(artifactsDir(root, runId), name);
}

/** Đọc JSON; trả undefined nếu file chưa có, ném lỗi nếu JSON hỏng. */
export function readJson<T = unknown>(file: string): T | undefined {
  if (!existsSync(file)) return undefined;
  try {
    return JSON.parse(readFileSync(file, "utf8")) as T;
  } catch (e) {
    throw new Error(`JSON hỏng: ${file} (${(e as Error).message})`);
  }
}

export function writeJson(file: string, data: unknown): void {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(data, null, 2) + "\n", "utf8");
}

export function writeText(file: string, text: string): void {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, text, "utf8");
}

export function sha256File(file: string): string {
  return createHash("sha256").update(readFileSync(file)).digest("hex");
}

/** Id an toàn dùng cho tên nhánh, thư mục, run: chỉ [a-z0-9-]. */
export function assertSafeId(id: string, what = "id"): void {
  if (!/^[a-z0-9][a-z0-9-]{0,48}$/.test(id)) {
    throw new Error(
      `${what} không hợp lệ: chỉ dùng a-z, 0-9 và dấu gạch ngang (tối đa 49 ký tự)`
    );
  }
}
