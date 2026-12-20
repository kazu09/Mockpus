import type { Request, Response, RequestHandler } from "express";
import type { LogOptions, LogEntry } from "../logger/types.ts";
import { LOG_LEVEL } from "../logger/constants.ts";
import { maskSensitiveFields } from "../logger/masking.ts";
import { formatLog } from "../logger/formatter.ts";
import { saveLog } from "../logger/storage.ts";

/**
 * 詳細ログ用にリクエストとレスポンスの機密項目を伏せる。
 *
 * @param req - 受信したリクエスト
 * @param res - 送信したレスポンス
 * @param options - ログレベルとマスキングの設定
 * @returns マスキング済みの詳細情報。詳細表示が無効なら undefined
 */
function requestDetails(req: Request, res: Response, options: LogOptions) {
  if (options.level !== LOG_LEVEL.VERBOSE) return;
  return maskSensitiveFields(
    {
      request: {
        params: res.locals.params,
        query: req.query,
        headers: req.headers,
        files: res.locals.files,
        body: typeof req.body === "string" || Buffer.isBuffer(req.body) ? "[text]" : req.body,
      },
      response: { headers: res.getHeaders(), body: res.locals.body },
    },
    options.mask
  );
}

/**
 * 通信ログに表示する応答パターン、遅延、サイズ、接続元を集める。
 *
 * @param req - 受信したリクエスト
 * @param res - 送信したレスポンス
 * @param options - ログレベルを含む表示設定
 * @returns 通信の補足情報。最小表示なら undefined
 */
function requestMetadata(req: Request, res: Response, options: LogOptions) {
  if (options.level === LOG_LEVEL.MINIMAL) return;
  return {
    pattern: res.locals.pattern,
    delay: res.locals.delay ?? 0,
    bytes: req.method === "HEAD" ? 0 : Number(res.getHeader("content-length") ?? 0),
    ip: req.ip,
  };
}

/**
 * リクエストごとに完了と切断のうち、先に発生したイベントだけを記録する。
 *
 * @param options - ログの表示・保存設定
 * @param root - ログを保存するプロジェクトのルートディレクトリ
 * @returns 通信ごとにログ出力を予約する Express ミドルウェア
 */
export function requestLogger(options: LogOptions, root: string): RequestHandler {
  let counter = 0;
  return (req, res, next) => {
    const started = performance.now();
    const time = new Date();
    const id = ++counter;
    let finished = false;
    /**
     * 通信の完了または切断を一度だけ記録し、保存が有効ならファイルにも追記する。
     *
     * @throws 通信内容を表示用の文字列に変換できない場合
     */
    function log() {
      if (finished) return;
      finished = true;

      const entry: LogEntry = {
        id,
        time,
        method: req.method,
        path: req.path,
        status: res.writableFinished ? res.statusCode : "aborted",
        duration: Math.round(performance.now() - started),
        meta: requestMetadata(req, res, options),
        details: requestDetails(req, res, options),
      };
      console.info(formatLog(entry, options));
      if (options.save) saveLog(root, entry);
    }
    res.on("finish", log);
    res.on("close", log);
    next();
  };
}
