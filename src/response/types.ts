import type { Example } from "../openapi/types.ts";
import type { Condition } from "./conditions.ts";

/** 遅延・通信障害・分岐条件を付けた応答例。 */
export type Step = Example & {
  /** 固定遅延またはランダム遅延の下限（ミリ秒）。 */
  delay: number;
  /** 指定時はこの値を含む範囲から毎回抽選する（ミリ秒）。 */
  maxDelay?: number;
  fault?: "disconnect" | "invalidJson";
  rules?: { when: Condition; then: Step }[];
};

/** 操作ごとの応答順。最後の応答に達した後はそのまま維持する。 */
export type Plan = Map<string, Step[]>;
