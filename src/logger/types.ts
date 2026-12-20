import type { LOG_LEVEL } from "./constants.ts";

/** コンソールとファイルに共通の出力設定。 */
export type LogOptions = {
  level: (typeof LOG_LEVEL)[keyof typeof LOG_LEVEL];
  save: boolean;
  mask: string[];
  color: boolean;
  timestamp: boolean;
  requestId: boolean;
};

/** リクエスト完了時の記録。details にはマスク済みの内容のみを格納する。 */
export type LogEntry = {
  time: Date;
  id: number;
  method: string;
  path: string;
  status: number | "aborted";
  /** 受信から応答完了または切断までの時間（ミリ秒）。 */
  duration: number;
  meta:
    | { pattern: string | undefined; delay: number; bytes: number; ip: string | undefined }
    | undefined;
  details: unknown;
};
