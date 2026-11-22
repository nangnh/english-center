// Bộ kiểm tra JSON Schema tối giản (không cần thư viện ngoài).
// Hỗ trợ: type, enum, const, required, properties, additionalProperties,
// items, minItems, minLength, pattern, minimum, maximum.

export interface JsonSchema {
  type?: JsonType | JsonType[];
  enum?: unknown[];
  const?: unknown;
  required?: string[];
  properties?: Record<string, JsonSchema>;
  additionalProperties?: boolean | JsonSchema;
  items?: JsonSchema;
  minItems?: number;
  minLength?: number;
  pattern?: string;
  minimum?: number;
  maximum?: number;
  [key: string]: unknown;
}

export type JsonType =
  | "object"
  | "array"
  | "string"
  | "number"
  | "integer"
  | "boolean"
  | "null";

function typeOf(value: unknown): JsonType {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  if (typeof value === "number") {
    return Number.isInteger(value) ? "integer" : "number";
  }
  if (typeof value === "string") return "string";
  if (typeof value === "boolean") return "boolean";
  return "object";
}

function matchesType(value: unknown, type: JsonType): boolean {
  const actual = typeOf(value);
  if (type === "number") return actual === "number" || actual === "integer";
  return actual === type;
}

/** Trả về danh sách lỗi; mảng rỗng nghĩa là hợp lệ. */
export type RefResolver = (ref: string) => JsonSchema;

export function validate(
  schema: JsonSchema,
  data: unknown,
  resolve?: RefResolver,
  path = "$"
): string[] {
  const errors: string[] = [];

  if (typeof schema.$ref === "string") {
    if (!resolve) return [`${path}: gặp $ref nhưng chưa có resolver`];
    return validate(resolve(schema.$ref), data, resolve, path);
  }

  if (schema.type !== undefined) {
    const types = Array.isArray(schema.type) ? schema.type : [schema.type];
    if (!types.some((t) => matchesType(data, t))) {
      errors.push(`${path}: cần kiểu ${types.join("|")}, nhận ${typeOf(data)}`);
      return errors;
    }
  }

  if (schema.const !== undefined && data !== schema.const) {
    errors.push(`${path}: phải bằng ${JSON.stringify(schema.const)}`);
  }

  if (schema.enum && !schema.enum.includes(data)) {
    errors.push(`${path}: phải thuộc ${JSON.stringify(schema.enum)}`);
  }

  if (typeof data === "string") {
    if (schema.minLength !== undefined && data.length < schema.minLength) {
      errors.push(`${path}: độ dài tối thiểu ${schema.minLength}`);
    }
    if (schema.pattern && !new RegExp(schema.pattern).test(data)) {
      errors.push(`${path}: không khớp mẫu ${schema.pattern}`);
    }
  }

  if (typeof data === "number") {
    if (schema.minimum !== undefined && data < schema.minimum) {
      errors.push(`${path}: nhỏ hơn ${schema.minimum}`);
    }
    if (schema.maximum !== undefined && data > schema.maximum) {
      errors.push(`${path}: lớn hơn ${schema.maximum}`);
    }
  }

  if (Array.isArray(data)) {
    if (schema.minItems !== undefined && data.length < schema.minItems) {
      errors.push(`${path}: cần ít nhất ${schema.minItems} phần tử`);
    }
    if (schema.items) {
      data.forEach((item, i) => {
        errors.push(...validate(schema.items as JsonSchema, item, resolve, `${path}[${i}]`));
      });
    }
  }

  if (typeOf(data) === "object") {
    const obj = data as Record<string, unknown>;
    for (const key of schema.required ?? []) {
      if (obj[key] === undefined) errors.push(`${path}.${key}: thiếu trường bắt buộc`);
    }
    const props = schema.properties ?? {};
    for (const [key, value] of Object.entries(obj)) {
      if (value === undefined) continue; // như JSON.stringify: bỏ qua undefined
      if (key in props) {
        errors.push(...validate(props[key], value, resolve, `${path}.${key}`));
      } else if (schema.additionalProperties === false) {
        errors.push(`${path}.${key}: trường không được phép`);
      } else if (
        typeof schema.additionalProperties === "object" &&
        schema.additionalProperties !== null
      ) {
        errors.push(
          ...validate(schema.additionalProperties, value, resolve, `${path}.${key}`)
        );
      }
    }
  }

  return errors;
}
