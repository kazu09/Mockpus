/**
 * プロジェクトごとの設定を読み込む。処理の入口はこのファイル末尾の readConfig。
 * YAML の値は型が保証されないため、各項目を検証してからアプリ内で使う型に変換する。
 */
import { existsSync } from "node:fs";
import { loadDataFile, resolveLocalPath } from "../shared/utils/fileLoader.ts";
import {
  validateInteger,
  validateKeys,
  validateName,
  validateObject,
} from "../shared/utils/validator.ts";
import { MAX_DELAY_MS } from "../response/constants.ts";
import { DEFAULT_CONFIG, LAN_HOST } from "./constants.ts";
import type { ProjectConfig } from "./types.ts";
import type { LogOptions } from "../logger/types.ts";
import { LOG_LEVEL } from "../logger/constants.ts";

/**
 * CLI と config.yaml に共通の待ち受けポート範囲を検証する。
 *
 * @param port - 数値に変換済みの `--port` 引数、または YAML の `server.port` の値。
 * @returns 検証済みのポート番号。
 * @throws 1〜65535 の整数でない場合。
 */
export function validatePort(port: unknown) {
  return validateInteger(port, "port", 1, 65535);
}

/**
 * config.yaml の server 欄から、サーバーの待ち受け設定を組み立てる。
 *
 * @param serverConfig - YAML から読み取った `server` の値。省略時は undefined。
 * @returns 待ち受けアドレス、ポート番号、HTTPS を使うかどうか。
 * @throws 未知の設定項目、許可されていないアドレス、不正な型やポート番号を検出した場合。
 */
function readServer(serverConfig: unknown) {
  // server 欄がない場合は空のオブジェクトとして扱い、項目ごとに既定値を使う。
  const server = validateObject(serverConfig ?? {}, "server");

  validateKeys(server, ["host", "port", "https"], "server");

  // 127.0.0.1 はこの PC 内だけ、0.0.0.0 は LAN からの接続も受け付ける。
  const host = server.host ?? DEFAULT_CONFIG.server.host;

  if (host !== DEFAULT_CONFIG.server.host && host !== LAN_HOST)
    throw Error("host は 127.0.0.1 または 0.0.0.0 を指定してください");
  if (server.https !== undefined && typeof server.https !== "boolean")
    throw Error("https は真偽値です");
  return {
    host,
    port: validatePort(server.port ?? DEFAULT_CONFIG.server.port),
    https: server.https ?? DEFAULT_CONFIG.server.https,
  };
}

/**
 * config.yaml の log 欄から、通信ログの表示・保存・マスキング設定を組み立てる。
 *
 * @param logConfig - YAML から読み取った `log` の値。省略時は undefined。
 * @returns 省略した項目を既定値で補ったログ設定。
 * @throws 未知の設定項目、不正なログレベル、設定値の型の誤りを検出した場合。
 */
function readLog(logConfig: unknown): LogOptions {
  const log = validateObject(logConfig ?? {}, "log");
  validateKeys(log, Object.keys(DEFAULT_CONFIG.log), "log");
  const level = log.level ?? DEFAULT_CONFIG.log.level;

  if (level !== LOG_LEVEL.MINIMAL && level !== LOG_LEVEL.NORMAL && level !== LOG_LEVEL.VERBOSE)
    throw Error("不正なログレベル");

  /**
   * ログの各機能が有効かどうかを読み取る。
   *
   * @param key - 真偽値で指定するログ設定の項目名。
   * @returns 未指定なら項目ごとの既定値、明示的な null は true、それ以外は指定した真偽値。
   * @throws 真偽値以外の値が指定された場合（null を除く）。
   */
  function flag(key: "color" | "timestamp" | "requestId" | "save") {
    const enabled = log[key] === undefined ? DEFAULT_CONFIG.log[key] : log[key] ?? true;
    if (typeof enabled !== "boolean") throw Error(key + " は真偽値で指定してください");
    return enabled;
  }

  const mask = log.mask ?? [];

  if (!Array.isArray(mask) || mask.some((key) => typeof key !== "string"))
    throw Error("mask はキー名の配列です");
  return {
    level,
    // ログ出力時に大文字と小文字を区別せず照合できるよう、項目名を小文字に揃える。
    mask: mask.map((key) => key.toLowerCase()),
    save: flag("save"),
    color: flag("color"),
    timestamp: flag("timestamp"),
    requestId: flag("requestId"),
  };
}

/**
 * プロジェクト直下の config.yaml を読み込み、各項目を検証する。
 * 設定ファイルが存在しない場合も既定値を補って返す。
 *
 * @remarks
 * この関数はファイルの設定までを扱う。起動時の `--port` や `--verbose` は
 * server.ts の `effectiveConfig` がこの戻り値に適用する。
 *
 * @param root - 対象プロジェクトのディレクトリ。例は `projects/sample-user-management`。
 * @returns サーバー設定、ログ設定、全体の遅延時間（ミリ秒）、シナリオ名。
 * @throws ファイルを読み込めない場合や、未知のキー・不正な設定値を検出した場合。
 */
export function readConfig(root: string): ProjectConfig {
  const config = existsSync(root + "/config.yaml")
    ? validateObject(loadDataFile(resolveLocalPath(root, "config.yaml")), "config")
    : {};

  // 設定名のタイプミスを見逃さないよう、各階層で使えるキーを確認する。
  validateKeys(config, ["server", "log", "global", "scenario"], "config");
  const global = validateObject(config.global ?? {}, "global");
  validateKeys(global, ["delay"], "global");
  return {
    // server.port などは ProjectConfig の直下に展開し、config.port として参照できるようにする。
    ...readServer(config.server),
    log: readLog(config.log),
    delay: validateInteger(global.delay ?? DEFAULT_CONFIG.global.delay, "delay", 0, MAX_DELAY_MS),
    // シナリオ名の省略と「scenario: null」はどちらもシナリオ未指定として扱う。
    scenario: config.scenario == null ? undefined : validateName(config.scenario),
  };
}
