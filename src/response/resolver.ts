import { parseCondition } from "./conditions.ts";
import {
  validateInteger,
  validateKeys,
  validateObject,
  validateText,
} from "../shared/utils/validator.ts";
import type { Route, Example } from "../openapi/types.ts";
import type { Fields } from "../shared/types.ts";
import type { Step } from "./types.ts";
import { MAX_DELAY_MS } from "./constants.ts";
import { NO_BODY_STATUSES } from "../shared/constants.ts";

/**
 * ステータスとパターンでレスポンス候補を絞り、未指定なら成功応答と normal を優先する。
 *
 * @param route - 対象 API の定義
 * @param raw - エラー表示に使う元の設定
 * @param choice - ステータスやパターンを含む選択条件
 * @returns 条件に合うレスポンス例
 * @throws 指定が不正な場合や、候補がない場合、パターン名だけで一意に決まらない場合
 */
function chooseExample(route: Route, raw: unknown, choice: Fields): Example {
  const status =
    "status" in choice ? validateInteger(choice.status, "status", 200, 599) : undefined;
  const pattern = "pattern" in choice ? validateText(choice.pattern, "pattern") : undefined;
  const options = route.examples.filter(
    (e) => (status === undefined || status === e.status) && (!pattern || e.pattern === pattern)
  );
  if (!options.length || (pattern && options.length > 1)) {
    throw Error(
      route.key +
        " の設定を確認してください " +
        JSON.stringify(raw) +
        " 候補: " +
        route.examples.map((e) => e.status + "/" + e.pattern).join(", ")
    );
  }
  const code =
    status ??
    options.find((e) => e.status === 200)?.status ??
    options.find((e) => e.status < 300)?.status ??
    options[0]!.status;
  return (
    options.find((e) => e.status === code && e.pattern === "normal") ??
    options.find((e) => e.status === code)!
  );
}

/**
 * 固定値または最小値と最大値の組を遅延設定に変換する。
 *
 * @param timing - ミリ秒で指定した delay の値
 * @returns 固定の遅延時間、または遅延時間の下限と上限
 * @throws 形式、範囲、上下限の順序が不正な場合
 */
function parseDelay(timing: unknown) {
  const delay = validateInteger(
    Array.isArray(timing) ? timing[0] : timing,
    "delay",
    0,
    MAX_DELAY_MS
  );
  if (!Array.isArray(timing)) return { delay };
  if (timing.length !== 2) throw Error("delay は [最小, 最大] で指定してください");
  return { delay, maxDelay: validateInteger(timing[1], "delay", delay, MAX_DELAY_MS) };
}

/**
 * 一回分のレスポンスに遅延と通信障害の設定を適用する。
 *
 * @param route - 対象 API の定義
 * @param raw - ステータス番号、パターン名、または詳細設定
 * @param fallback - 遅延を省略した場合のミリ秒数
 * @returns 送信内容と遅延、障害の設定
 * @throws 候補が決まらない場合や、遅延や障害の指定が不正な場合
 */
function resolveStep(route: Route, raw: unknown, fallback: number): Step {
  const choice: Fields =
    typeof raw === "number"
      ? { status: raw }
      : typeof raw === "string"
      ? { pattern: raw }
      : validateObject(raw, route.key);
  validateKeys(choice, ["status", "pattern", "delay", "fault"], route.key);
  const selected = chooseExample(route, raw, choice);
  const result: Step = { ...selected, ...parseDelay(choice.delay ?? fallback) };
  if (choice.fault !== undefined) {
    if (choice.fault !== "disconnect" && choice.fault !== "invalidJson")
      throw Error("不明な fault");
    if (
      choice.fault === "invalidJson" &&
      ((selected.mediaType && !selected.mediaType.endsWith("+json")) ||
        NO_BODY_STATUSES.includes(selected.status) ||
        route.method === "HEAD")
    ) {
      throw Error("invalidJson は本文を返すJSON操作で指定してください");
    }
    result.fault = choice.fault;
  }
  return result;
}

/**
 * 単一指定・条件分岐・順次応答を検証し、1件以上の応答に変換する。
 *
 * @param route - 対象 API の定義
 * @param raw - 設定ファイルから読み取った応答の指定
 * @param delay - 既定の遅延時間（ミリ秒）
 * @returns 実行順に並べた応答設定の配列
 * @throws レスポンス候補、条件分岐、順次応答などの指定に不備がある場合
 */
export function resolveSteps(route: Route, raw: unknown, delay: number): Step[] {
  if (raw && typeof raw === "object" && "rules" in raw) {
    const { rules, ...fallback } = validateObject(raw, route.key);
    if (!Array.isArray(rules) || !rules.length)
      throw Error("rules は空でない配列で指定してください");
    const base = resolveStep(route, fallback, delay);
    base.rules = rules.map((rawRule) => {
      const rule = validateObject(rawRule, "rule");
      validateKeys(rule, ["when", "then"], "rule");
      return { when: parseCondition(rule.when), then: resolveStep(route, rule.then, delay) };
    });
    return [base];
  }
  if (raw && typeof raw === "object" && "sequence" in raw) {
    const sequenceConfig = validateObject(raw, route.key);
    validateKeys(sequenceConfig, ["sequence", "delay"], route.key);
    if (!Array.isArray(sequenceConfig.sequence) || !sequenceConfig.sequence.length)
      throw Error(route.key + ": sequence は空にできません");
    const ms = validateInteger(sequenceConfig.delay ?? delay, "delay", 0, MAX_DELAY_MS);
    return sequenceConfig.sequence.map((item) => resolveStep(route, item, ms));
  }
  return [resolveStep(route, raw, delay)];
}
