import { createServer, type Server } from "node:http";
import { mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { once } from "node:events";

import { RUNTIME_DIR } from "../config/paths.ts";
import type { RecordInfo } from "./types.ts";
import { CONTROL_TIMEOUT_MS } from "./constants.ts";

/**
 * API のポート番号から管理情報の保存先を決める。
 *
 * @param port - API の待ち受けポート番号
 * @returns 管理用 JSON ファイルの絶対パス
 */
const file = (port: number) => resolve(RUNTIME_DIR, port + ".json");

/**
 * 待ち受け開始を待ち、実際に割り当てられたポート番号を返す。
 *
 * @param server - 待ち受けを開始するサーバー
 * @param port - 希望するポート番号。0 なら自動割り当て
 * @param host - 待ち受けるホスト名または IP アドレス
 * @returns 実際に割り当てられたポート番号
 * @throws 待ち受けを開始できない場合や、アドレスを取得できない場合
 */
export async function listen(
  server: Server | import("node:https").Server,
  port: number,
  host: string
) {
  server.listen(port, host);
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw Error("アドレスを取得できません");
  return address.port;
}

/**
 * トークンを確認して稼働確認、停止、再起動を受け付ける。
 *
 * @param token - 管理要求の照合に使うトークン
 * @param stop - 再起動の要否を受け取る停止処理
 * @returns 待ち受け開始前の管理用 HTTP サーバー
 */
function createControlServer(token: string, stop: (restart: boolean) => void) {
  return createServer((req, res) => {
    if (req.headers.authorization !== "Bearer " + token) return res.writeHead(403).end();
    if (req.method === "GET" && req.url === "/status") return res.end(token);
    if (req.method === "POST" && (req.url === "/stop" || req.url === "/restart")) {
      res.setHeader("Connection", "close");
      res.end("stopping", () => stop(req.url === "/restart"));
      return;
    }
    res.writeHead(404).end();
  });
}

/**
 * ループバック専用の管理ポートを登録し、終了時に呼ぶ解除関数を返す。
 *
 * @param project - 管理対象のプロジェクト名
 * @param port - API の待ち受けポート番号
 * @param stop - 再起動の要否を受け取る停止処理
 * @returns 管理ポートを閉じて自分の管理ファイルを削除する関数
 * @throws 管理ポートの確保や管理ファイルの作成に失敗した場合
 */
export async function manage(project: string, port: number, stop: (restart: boolean) => void) {
  const token = randomUUID();
  const server = createControlServer(token, stop);
  const control = await listen(server, 0, "127.0.0.1");
  try {
    mkdirSync(RUNTIME_DIR, { recursive: true, mode: 0o700 });
    writeFileSync(
      file(port),
      JSON.stringify({ project, port, pid: process.pid, since: Date.now(), control, token }),
      { mode: 0o600 }
    );
  } catch (error) {
    server.close();
    throw error;
  }
  return () => {
    server.close();
    server.closeAllConnections();
    try {
      if (JSON.parse(readFileSync(file(port), "utf8")).token === token) unlinkSync(file(port));
    } catch {
      /* 手動削除済み */
    }
  };
}

/**
 * 専用ポートで照合に成功した稼働中のサーバーのみを返す。
 *
 * @returns 稼働を確認できたサーバーの管理情報一覧
 * @throws 管理ディレクトリの作成や読み取りに失敗した場合
 */
export async function running() {
  mkdirSync(RUNTIME_DIR, { recursive: true, mode: 0o700 });
  const result: RecordInfo[] = [];
  for (const filename of readdirSync(RUNTIME_DIR)) {
    // 3000.json のように数字が1桁以上（\d+）続き、.json で終わる管理ファイルだけを読み込む。
    if (!/^\d+\.json$/.test(filename)) continue;
    try {
      const info: RecordInfo = JSON.parse(readFileSync(resolve(RUNTIME_DIR, filename), "utf8"));
      if (!Number.isInteger(info.control) || !info.token || filename !== info.port + ".json")
        continue;
      const res = await contact(info, "status");
      if (res === info.token) result.push(info);
    } catch {
      /* 異常終了後に残った記録は無視する */
    }
  }
  return result;
}

/**
 * ローカルの管理ポートにトークンを付けて要求を送る。
 *
 * @param info - 接続先とトークンを含む管理情報
 * @param action - 管理操作の名前（status、stop、restart）
 * @returns 管理サーバーが返した本文の文字列
 * @throws タイムアウトや通信エラーで応答を取得できない場合
 */
async function contact(info: RecordInfo, action: string) {
  const res = await fetch("http://127.0.0.1:" + info.control + "/" + action, {
    method: action === "status" ? "GET" : "POST",
    redirect: "error",
    signal: AbortSignal.timeout(CONTROL_TIMEOUT_MS),
    headers: { authorization: "Bearer " + info.token },
  });
  return res.text();
}

/**
 * 管理ポート経由で停止または再起動を要求する。完了は待たない。
 *
 * @param info - 対象サーバーの管理情報
 * @param restart - 停止後に再起動を要求するかどうか
 * @throws 管理サーバーと通信できない場合や、要求が受理されなかった場合
 */
export async function stopServer(info: RecordInfo, restart = false) {
  if ((await contact(info, restart ? "restart" : "stop")) !== "stopping")
    throw Error("停止に失敗しました");
  console.log(restart ? "再起動要求:" : "停止要求:", info.project, info.port);
}
