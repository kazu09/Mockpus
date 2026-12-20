import type { LogEntry, LogOptions } from "./types.ts";

const LABELS: Record<string, string> = {
  params: "Path Parameters",
  query: "Query Parameters",
  headers: "Headers",
  files: "Files",
  body: "Body",
};

/**
 * ログの各項目に改行とインデントを付ける。
 *
 * @param logContent - 表示するヘッダー、パラメーター、本文などの内容。
 * @returns ターミナル表示用の文字列。
 * @throws 内容を JSON 文字列に変換できない場合
 */
function formatValue(logContent: unknown) {
  // 表示だけ改行を復元し、文字列としてのバックスラッシュは保つ。
  return JSON.stringify(logContent, null, 2)
    .split("\n")
    .map((line) => {
      const indent = "    " + line.slice(0, line.length - line.trimStart().length);
      return (
        "    " +
        // JSON の \\、\r\n、\n を順に探す。先に \\ をまとめて扱うことで、文字として書いた \\n を改行に変えずに残す。
        line.replace(/\\(\\|r\\n|n)/g, (match, escape) =>
          escape === "\\" ? match : "\n" + indent + "  "
        )
      );
    })
    .join("\n");
}

/**
 * リクエストとレスポンスを見出しと項目ごとに整形する。
 *
 * @param details - マスキング済みの通信詳細
 * @returns 改行とインデントを付けた詳細ログ
 * @throws 各項目を JSON 文字列に変換できない場合
 */
function formatDetails(details: object) {
  const sections = [];
  for (const [key, data] of Object.entries(details)) {
    const lines = [key === "request" ? "▶ Request" : "◀ Response"];
    if (typeof data === "object" && data) {
      for (const [field, fieldContent] of Object.entries(data)) {
        if (fieldContent === undefined) continue;
        if (
          field !== "body" &&
          fieldContent &&
          typeof fieldContent === "object" &&
          !Object.keys(fieldContent).length
        )
          continue;
        lines.push("  " + LABELS[field] + "\n" + formatValue(fieldContent));
      }
    } else {
      lines.push(formatValue(data));
    }
    sections.push(lines.join("\n\n"));
  }
  return sections.join("\n\n");
}

/**
 * マスク済みの記録をログレベルに合わせてターミナル用に整形する。
 *
 * @param entry - 表示する通信記録
 * @param options - 色や時刻、リクエスト番号などの表示設定
 * @returns ターミナルに出力するログ文字列
 * @throws 詳細ログの項目を JSON 文字列に変換できない場合
 */
export function formatLog(entry: LogEntry, options: LogOptions) {
  const { status, time, id, method, path, duration, meta, details } = entry;
  const color = status === "aborted" ? 31 : [0, 0, 32, 36, 33, 31][Math.floor(status / 100)];
  const code =
    options.color && process.stdout.isTTY && !process.env.NO_COLOR
      ? "\x1b[" + color + "m" + status + "\x1b[0m"
      : String(status);

  const summary = [
    options.timestamp && time.toTimeString().slice(0, 8),
    options.requestId && "#" + id,
    method,
    path,
    code,
    duration + "ms",
    meta && [meta.pattern, meta.delay + "ms遅延", meta.bytes + "B", meta.ip].join(" "),
  ].filter(Boolean)
    .join(" ");
    
  return details && typeof details === "object"
    ? "─".repeat(60) + "\n" + summary + "\n\n" + formatDetails(details) + "\n"
    : summary;
}
