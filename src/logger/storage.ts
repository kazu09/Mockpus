import type { LogEntry } from "./types.ts";
import { appendFileSync, createReadStream, existsSync, lstatSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";

/**
 * プロジェクトの通信ログの保存先を確認する。検索時にはディレクトリを作成しない。
 *
 * @param root - 対象プロジェクトのルートディレクトリ。
 * @param mode - 保存時のみ、存在しない logs ディレクトリを作成する。
 * @returns プロジェクト内の `logs/requests.jsonl` のパス。
 * @throws 保存先がシンボリックリンク、または想定外のファイル形式の場合。
 */
function logFile(root: string, mode: "read" | "append") {
  const directory = join(root, "logs");
  const directoryStat = lstatSync(directory, { throwIfNoEntry: false });

  if (directoryStat && !directoryStat.isDirectory()) throw Error("ログの保存先が不正です");

  if (!directoryStat && mode === "append") {
    mkdirSync(directory, { recursive: true, mode: 0o700 });
  }

  const file = join(directory, "requests.jsonl");
  const stat = lstatSync(file, { throwIfNoEntry: false });
  
  if (stat && !stat.isFile()) throw Error("ログの保存先が不正です");
  return file;
}

/**
 * 保存済みの通信を1行ずつ読み、全ての検索条件を満たす行を出力する。
 *
 * @param root - 対象プロジェクトのルートディレクトリ。
 * @param filters - HTTP メソッド、ステータス、検索文字列による絞り込み条件。
 * @throws 保存先が不正な場合や、ログの読み込みまたは JSON の解析に失敗した場合
 */
export async function searchLogs(
  root: string,
  filters: { method?: string; status?: string; search?: string }
) {
  const file = logFile(root, "read");
  if (!existsSync(file))
    return console.log("保存済みのログはありません。log.save を true にしてください。");
  const lines = createInterface({ input: createReadStream(file), crlfDelay: Infinity });
  for await (const line of lines) {
    if (!line.trim()) continue;
    const entry = JSON.parse(line);
    if (filters.method && entry.method !== filters.method.toUpperCase()) continue;
    if (filters.status && String(entry.status) !== filters.status) continue;
    if (filters.search && !line.toLowerCase().includes(filters.search.toLowerCase())) continue;
    console.log(line);
  }
}

/**
 * 検索用 JSONL に追記する。書き込みに失敗してもサーバーは継続する。
 *
 * @param root - 対象プロジェクトのルートディレクトリ。
 * @param entry - マスキング済みの通信記録。
 */
export function saveLog(root: string, entry: LogEntry) {
  const { meta, details, ...base } = entry;
  const record = { ...base, ...meta, details };
  try {
    const file = logFile(root, "append");
    appendFileSync(file, JSON.stringify(record) + "\n", { mode: 0o600 });
  } catch {
    console.warn("通信ログを保存できませんでした");
  }
}
