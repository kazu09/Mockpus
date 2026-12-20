import { CONDITION_SOURCES } from "../response/conditions.ts";
import { MAX_DELAY_MS } from "../response/constants.ts";
import type { Route } from "../openapi/types.ts";

/**
 * 一回分の応答の入力候補と制約を組み立てる。
 *
 * @param route - 対象 API の定義
 * @returns ステータス、パターン、詳細設定、遅延のスキーマ
 */
function stepSchema(route: Route) {
  const codes = [...new Set(route.examples.map((e) => e.status))];
  const patterns = [...new Set(route.examples.map((e) => e.pattern))];
  const status = { type: "integer", enum: codes };
  const pattern = { type: "string", enum: patterns };
  const ms = { type: "integer", minimum: 0, maximum: MAX_DELAY_MS };
  const delay = {
    anyOf: [ms, { type: "array", items: ms, minItems: 2, maxItems: 2 }],
    description: "遅延時間（ミリ秒）または [最小, 最大]",
  };
  const fault = { enum: ["disconnect", "invalidJson"] };
  const entry = {
    type: "object",
    additionalProperties: false,
    properties: { status, pattern, delay, fault },
    allOf: codes.map((code) => ({
      if: { required: ["status"], properties: { status: { const: code } } },
      then: {
        properties: {
          pattern: { enum: route.examples.filter((e) => e.status === code).map((e) => e.pattern) },
        },
      },
    })),
  };
  return { status, pattern, entry, ms };
}

/**
 * 条件分岐の when と then の入力形式を定義する。
 *
 * @param steps - 条件を満たす場合に選べる応答のスキーマ
 * @returns 一つの分岐ルールのスキーマ
 */
function ruleSchema(steps: object) {
  const when = {
    type: "object",
    minProperties: 1,
    additionalProperties: false,
    properties: Object.fromEntries(
      CONDITION_SOURCES.map((key) => [key, { type: "object", minProperties: 1 }])
    ),
  };
  return {
    type: "object",
    required: ["when", "then"],
    additionalProperties: false,
    properties: { when, then: steps },
  };
}

/**
 * 操作ごとに利用できるステータスとパターンに絞った補完用スキーマを返す。
 *
 * @param route - 補完候補の元になる API 定義
 * @returns 単一応答、順次応答、条件分岐に対応する JSON Schema
 */
export function buildOperationSchema(route: Route) {
  const { status, pattern, entry, ms } = stepSchema(route);
  const steps = { anyOf: [status, pattern, entry] };
  const sequence = {
    type: "object",
    required: ["sequence"],
    additionalProperties: false,
    properties: { delay: ms, sequence: { type: "array", minItems: 1, items: steps } },
  };
  const rule = ruleSchema(steps);
  const conditional = {
    ...entry,
    required: ["rules"],
    properties: { ...entry.properties, rules: { type: "array", items: rule, minItems: 1 } },
  };
  return { description: route.summary, anyOf: [...steps.anyOf, sequence, conditional] };
}
