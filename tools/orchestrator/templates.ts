import { readFileSync } from "node:fs";
import path from "node:path";
import { AI_DIR } from "./policy";

/** Thay {{khóa}} bằng giá trị. Thiếu giá trị là lỗi, không để sót placeholder. */
export function render(template: string, vars: Record<string, string>): string {
  const out = template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
    if (!(key in vars)) throw new Error(`Template thiếu giá trị cho {{${key}}}`);
    return vars[key];
  });
  return out;
}

export function renderTemplate(
  name: string,
  vars: Record<string, string>,
  aiDir = AI_DIR
): string {
  const text = readFileSync(path.join(aiDir, "templates", name), "utf8");
  return render(text, vars);
}
