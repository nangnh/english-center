import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { AI_DIR, validateWithSchema } from "./policy";

export interface AgentContract {
  name: string;
  role: string;
  independent_session?: boolean;
  mcp_tools?: "stitch"[];
  inputs: string[];
  outputs: string[];
  permissions: {
    read: boolean;
    write: "none" | "artifacts" | "allowlist";
    execute_tests: boolean;
    commit: false;
    push: false;
    merge: false;
    deploy: false;
    network: false;
  };
  constraints: string[];
}

/** Contract nằm trong khối ```json đầu tiên của file .ai/agents/<name>.md; phần còn lại là hướng dẫn. */
export function parseAgentFile(text: string, file = "agent"): AgentContract {
  const m = text.match(/```json\s*\n([\s\S]*?)\n```/);
  if (!m) throw new Error(`${file}: không có khối \`\`\`json chứa contract`);
  let data: unknown;
  try {
    data = JSON.parse(m[1]);
  } catch (e) {
    throw new Error(`${file}: contract không phải JSON (${(e as Error).message})`);
  }
  return data as AgentContract;
}

export function loadAgent(name: string, aiDir = AI_DIR): AgentContract {
  const file = path.join(aiDir, "agents", `${name}.md`);
  if (!existsSync(file)) throw new Error(`Không có agent ${name}`);
  const contract = parseAgentFile(readFileSync(file, "utf8"), file);
  const errors = validateWithSchema("agent.schema.json", contract, aiDir);
  if (errors.length > 0) {
    throw new Error(`Contract ${name} không hợp lệ:\n${errors.join("\n")}`);
  }
  if (contract.name !== name) {
    throw new Error(`Contract trong ${file} có name "${contract.name}" khác tên file`);
  }
  return contract;
}

export function loadAllAgents(aiDir = AI_DIR): AgentContract[] {
  const dir = path.join(aiDir, "agents");
  return readdirSync(dir)
    .filter((f) => f.endsWith(".md"))
    .map((f) => loadAgent(f.replace(/\.md$/, ""), aiDir));
}

/** Nội dung hướng dẫn (markdown) sau khối contract, đưa cho executor. */
export function agentBriefing(name: string, aiDir = AI_DIR): string {
  return readFileSync(path.join(aiDir, "agents", `${name}.md`), "utf8");
}
