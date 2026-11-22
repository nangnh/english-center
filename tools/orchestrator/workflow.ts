import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { AI_DIR } from "./policy";
import { validate, type JsonSchema } from "./schema";
import type { State } from "./machine";

export interface Stage {
  state: State;
  agents: string[];
  outputs: string[];
  instruction: string;
}

export interface Workflow {
  name: string;
  stages: Stage[];
}

const WORKFLOW_SCHEMA: JsonSchema = {
  type: "object",
  required: ["name", "stages"],
  additionalProperties: false,
  properties: {
    name: { type: "string", pattern: "^[a-z0-9-]+$" },
    stages: {
      type: "array",
      minItems: 1,
      items: {
        type: "object",
        required: ["state", "agents", "outputs", "instruction"],
        additionalProperties: false,
        properties: {
          state: { type: "string", minLength: 1 },
          agents: { type: "array", minItems: 1, items: { type: "string" } },
          outputs: { type: "array", items: { type: "string" } },
          instruction: { type: "string", minLength: 1 },
        },
      },
    },
  },
};

export function loadWorkflow(name = "feature-development", aiDir = AI_DIR): Workflow {
  const file = path.join(aiDir, "workflows", `${name}.json`);
  if (!existsSync(file)) throw new Error(`Không có workflow ${name}`);
  const data = JSON.parse(readFileSync(file, "utf8"));
  const errors = validate(WORKFLOW_SCHEMA, data);
  if (errors.length > 0) {
    throw new Error(`Workflow ${name} không hợp lệ:\n${errors.join("\n")}`);
  }
  return data as Workflow;
}

export function stageFor(wf: Workflow, state: State): Stage | undefined {
  return wf.stages.find((s) => s.state === state);
}
