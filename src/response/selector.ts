import { isDeepStrictEqual } from "node:util";
import { randomInt } from "node:crypto";
import { readPlan } from "../settings/loader.ts";
import type { Project } from "../openapi/types.ts";
import { matchesCondition, type Context } from "./conditions.ts";
import type { Step, Plan } from "./types.ts";

/**
 * 応答の順序や遅延を設定変更ログ向けに整形する。
 *
 * @param steps - 一つの API に設定された応答の配列
 * @returns 応答を矢印でつないだ文字列
 */
const formatSteps = (steps: Step[]) =>
  steps
    .map((s) =>
      [
        s.status,
        s.pattern,
        (s.maxDelay === undefined ? s.delay : s.delay + "〜" + s.maxDelay) + "ms",
        s.fault,
        s.rules && s.rules.length + "条件",
      ]
        .filter(Boolean)
        .join(" ")
    )
    .join(" → ");

/**
 * 設定が変わった API の応答順を先頭に戻し、変更内容を表示する。
 *
 * @param plan - 変更前の応答設定
 * @param next - 再読み込みした応答設定
 * @param counters - API ごとの次の応答位置を保持するマップ
 */
function resetChangedCounters(plan: Plan, next: Plan, counters: Map<string, number>) {
  for (const [key, steps] of next) {
    const old = plan.get(key)!;
    if (!isDeepStrictEqual(old, steps)) {
      counters.delete(key);
      console.info("[設定変更]", key, formatSteps(old), "→", formatSteps(steps));
    }
  }
}

/**
 * 最初に一致した条件を適用し、遅延に幅がある場合は今回の待ち時間を決める。
 *
 * @param base - 条件に一致しない場合に使う応答と分岐ルール
 * @param context - 条件判定に使うリクエスト情報
 * @returns 今回送信する応答と確定した遅延時間
 */
function chooseResponse(base: Step, context: Context) {
  const chosen = base.rules?.find((rule) => matchesCondition(rule.when, context))?.then ?? base;
  return chosen.maxDelay === undefined
    ? chosen
    : {
        ...chosen,
        delay: randomInt(chosen.delay, chosen.maxDelay + 1),
      };
}

/**
 * サーバーごとに応答順を管理する。設定が壊れた場合は直前の正常な設定を維持する。
 *
 * @param project - API 定義を読み込んだプロジェクト
 * @param scenario - 起動時に指定するシナリオ名
 * @returns 設定を再読み込みする refresh と応答を選ぶ select
 * @throws 初回の設定読み込みに失敗した場合
 */
export function createSelector(project: Project, scenario?: string) {
  let plan = readPlan(project, scenario);
  const counters = new Map<string, number>();
  let warning = "";
  /**
   * 設定を再読み込みし、失敗時は直前の正常な設定を維持する。
   */
  function refresh() {
    try {
      const next = readPlan(project, scenario);
      resetChangedCounters(plan, next, counters);
      plan = next;
      if (warning) console.info("設定が正常に戻りました");
      warning = "";
    } catch (error) {
      if (String(error) !== warning) console.warn("直前の設定を維持します", String(error));
      warning = String(error);
    }
  }
  /**
   * 応答を一つ選び、順次応答の最後に達したらその位置を維持する。
   *
   * @param key - HTTP メソッドとパスを結合した登録済みの API キー
   * @param context - 条件判定に使うパラメーターや本文など
   * @returns 今回のリクエストに適用する応答設定
   * @throws 未登録の API キーを渡した場合
   */
  function select(key: string, context: Context = {}) {
    refresh();
    const steps = plan.get(key)!;
    const index = counters.get(key) ?? 0;
    counters.set(key, Math.min(index + 1, steps.length - 1));
    const base = steps[index]!;
    return chooseResponse(base, context);
  }
  return { refresh, select };
}
