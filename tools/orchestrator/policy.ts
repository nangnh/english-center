import { readFileSync } from "node:fs";
import path from "node:path";
import { validate, type JsonSchema } from "./schema";

export const AI_DIR = path.resolve(__dirname, "../../.ai");

export function loadSchema(name: string, aiDir = AI_DIR): JsonSchema {
  const file = path.join(aiDir, "schemas", name);
  return JSON.parse(readFileSync(file, "utf8")) as JsonSchema;
}

/** Kiểm tra dữ liệu theo schema trong .ai/schemas; $ref trỏ tới file cùng thư mục. */
export function validateWithSchema(
  schemaFile: string,
  data: unknown,
  aiDir = AI_DIR
): string[] {
  return validate(loadSchema(schemaFile, aiDir), data, (ref) =>
    loadSchema(ref, aiDir)
  );
}

// ---- Policy ----

export interface Budgets {
  max_retries_same_error: number;
  max_remediation_rounds: number;
  max_stage_minutes: number;
  max_agent_calls_per_run: number;
  infra_retry: number;
}

export interface ScopeControl {
  learning_content_paths: string[];
  always_forbidden_paths: string[];
  on_violation: "BLOCKED";
}

const positiveInt: JsonSchema = { type: "integer", minimum: 0 };

const BUDGETS_SCHEMA: JsonSchema = {
  type: "object",
  additionalProperties: false,
  required: [
    "max_retries_same_error",
    "max_remediation_rounds",
    "max_stage_minutes",
    "max_agent_calls_per_run",
    "infra_retry",
  ],
  properties: {
    max_retries_same_error: positiveInt,
    max_remediation_rounds: positiveInt,
    max_stage_minutes: positiveInt,
    max_agent_calls_per_run: positiveInt,
    infra_retry: positiveInt,
  },
};

const stringArray: JsonSchema = { type: "array", items: { type: "string" } };

const SCOPE_SCHEMA: JsonSchema = {
  type: "object",
  additionalProperties: false,
  required: ["learning_content_paths", "always_forbidden_paths", "on_violation"],
  properties: {
    learning_content_paths: stringArray,
    always_forbidden_paths: stringArray,
    on_violation: { const: "BLOCKED" },
  },
};

function readJson(aiDir: string, rel: string): unknown {
  return JSON.parse(readFileSync(path.join(aiDir, rel), "utf8"));
}

function load<T>(rel: string, schema: JsonSchema, aiDir: string): T {
  const data = readJson(aiDir, rel);
  const errors = validate(schema, data);
  if (errors.length > 0) {
    throw new Error(`Policy ${rel} không hợp lệ:\n${errors.join("\n")}`);
  }
  return data as T;
}

export function loadBudgets(aiDir = AI_DIR): Budgets {
  return load<Budgets>("policies/budgets.json", BUDGETS_SCHEMA, aiDir);
}

export function loadScopeControl(aiDir = AI_DIR): ScopeControl {
  return load<ScopeControl>("policies/scope-control.json", SCOPE_SCHEMA, aiDir);
}

// ---- Model assignment (khuyến nghị) ----

export interface ModelPolicy {
  tiers: Record<string, string>;
  assignments: Record<string, string>;
  stitch?: { modelId?: string };
  warn_reviewer_same_model_as_implementer?: boolean;
}

const MODELS_SCHEMA: JsonSchema = {
  type: "object",
  required: ["tiers", "assignments"],
  properties: {
    note: { type: "string" },
    tiers: {
      type: "object",
      required: ["deep", "standard", "fast"],
      additionalProperties: { type: "string", minLength: 1 },
    },
    assignments: {
      type: "object",
      additionalProperties: { type: "string", minLength: 1 },
    },
    stitch: { type: "object" },
    warn_reviewer_same_model_as_implementer: { type: "boolean" },
  },
};

export function loadModels(aiDir = AI_DIR): ModelPolicy {
  const m = load<ModelPolicy>("policies/models.json", MODELS_SCHEMA, aiDir);
  for (const [agent, tier] of Object.entries(m.assignments)) {
    if (!(tier in m.tiers)) {
      throw new Error(`models.json: agent ${agent} dùng tier "${tier}" không có trong tiers`);
    }
  }
  return m;
}

/** Model khuyến nghị cho agent: tier và tên model cụ thể. */
export function modelFor(
  policy: ModelPolicy,
  agent: string
): { tier: string; model: string } {
  const tier = policy.assignments[agent];
  if (!tier) throw new Error(`models.json chưa gán model cho agent ${agent}`);
  return { tier, model: policy.tiers[tier] };
}
