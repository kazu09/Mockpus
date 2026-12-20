import { isDeepStrictEqual } from "node:util";
import { validateKeys, validateObject } from "../shared/utils/validator.ts";
import type { Fields } from "../shared/types.ts";

/** 条件分岐と入力補完で共通のリクエスト項目。 */
export const CONDITION_SOURCES = ["params", "query", "headers", "body", "files"] as const;

/** 通信から取得した条件判定用の値。 */
export type Context = Partial<Record<(typeof CONDITION_SOURCES)[number], unknown>>;

/** ルールの when に指定された期待値。 */
export type Condition = Partial<Record<(typeof CONDITION_SOURCES)[number], Fields>>;

/**
 * 条件の項目を検証し、ヘッダー名を小文字に揃える。
 *
 * @param whenClause - 設定ファイルの when に指定された条件
 * @returns 検証済みの比較条件
 * @throws 条件が空の場合や、未対応の項目または形式が含まれる場合
 */
export function parseCondition(whenClause: unknown): Condition {
  const raw = validateObject(whenClause, "when");
  validateKeys(raw, [...CONDITION_SOURCES], "when");
  if (!Object.keys(raw).length) throw Error("when に条件がありません");
  const result: Condition = {};
  for (const source of CONDITION_SOURCES) {
    if (!(source in raw)) continue;
    const fields = validateObject(raw[source], source);
    if (!Object.keys(fields).length) throw Error(source + " に条件がありません");
    result[source] =
      source === "headers"
        ? Object.fromEntries(Object.entries(fields).map(([k, v]) => [k.toLowerCase(), v]))
        : fields;
  }
  return result;
}

/**
 * 期待値がオブジェクトなら指定された項目を再帰的に比較する。
 *
 * @param expected - 設定に書かれた期待値
 * @param actual - 実際に受信した値
 * @param asText - 受信した文字列に合わせて期待値を文字列に変換するかどうか
 * @returns 指定された条件に一致する場合は true
 */
function matchesValue(expected: unknown, actual: unknown, asText: boolean): boolean {
  if (expected && typeof expected === "object" && !Array.isArray(expected)) {
    if (!actual || typeof actual !== "object") return false;
    return Object.entries(expected).every(
      ([key, expectedField]) =>
        Object.hasOwn(actual, key) && matchesValue(expectedField, (actual as Fields)[key], asText)
    );
  }
  return asText && typeof actual === "string"
    ? String(expected) === actual
    : isDeepStrictEqual(expected, actual);
}

/**
 * 指定された全項目を比較する。本文とファイルでは値の型も区別する。
 *
 * @param when - 検証済みの when 条件
 * @param context - リクエストから取得した比較対象
 * @returns すべての条件を満たす場合は true
 */
export function matchesCondition(when: Condition, context: Context) {
  return CONDITION_SOURCES.every(
    (source) =>
      !when[source] ||
      matchesValue(when[source], context[source], source !== "body" && source !== "files")
  );
}
