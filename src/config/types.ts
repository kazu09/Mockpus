import type { LogOptions } from "../logger/types.ts";

/** config.yaml を検証し、省略項目を補完した結果。 */
export type ProjectConfig = {
  host: string;
  port: number;
  https: boolean;
  log: LogOptions;
  /** 全操作の既定の遅延時間（ミリ秒）。 */
  delay: number;
  scenario: string | undefined;
};
