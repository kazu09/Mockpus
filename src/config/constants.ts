import { LOG_LEVEL } from "../logger/constants.ts";

/** 利用者が上書きできる新規プロジェクトの初期設定。 */
export const DEFAULT_CONFIG = {
  server: { port: 3000, host: "127.0.0.1", https: false },
  log: {
    level: LOG_LEVEL.NORMAL,
    color: true,
    timestamp: true,
    requestId: true,
    save: false,
    mask: [],
  },
  global: { delay: 0 },
  scenario: null,
} as const;

/** LAN公開時のIPv4待ち受けアドレス。 */
export const LAN_HOST = "0.0.0.0";
