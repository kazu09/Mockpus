import { createServer as createSecureServer } from "node:https";
import { loadCredentials } from "./tls.ts";
import { createServer } from "node:http";
import { networkInterfaces } from "node:os";
import packageInfo from "../../package.json" with { type: "json" };
import { readConfig } from "../config/config.ts";
import { loadProject } from "../openapi/loader.ts";
import { createApp } from "./router.ts";
import { listen, manage } from "./runtime.ts";
import { projectDirectory } from "../project/directory.ts";
import { LAN_HOST } from "../config/constants.ts";
import type { ProjectConfig } from "../config/types.ts";
import { LOG_LEVEL } from "../logger/constants.ts";
import type { StartOptions } from "./types.ts";
import {
  SHUTDOWN_TIMEOUT_MS,
  SETTINGS_REFRESH_INTERVAL_MS,
  ANDROID_EMULATOR_HOST,
} from "./constants.ts";

type Server = ReturnType<typeof createServer> | ReturnType<typeof createSecureServer>;

/**
 * プロジェクトの設定に起動オプションを反映する。
 *
 * @param root - プロジェクトのルートディレクトリ
 * @param options - 起動時に指定したオプション
 * @returns サーバーが実際に使う設定
 * @throws プロジェクト設定の読み込みや検証に失敗した場合
 */
function effectiveConfig(root: string, options: StartOptions): ProjectConfig {
  const config = readConfig(root);
  if (options.verbose) config.log.level = LOG_LEVEL.VERBOSE;
  return {
    ...config,
    host: options.lan ? LAN_HOST : config.host,
    port: options.port ?? config.port,
    https: options.https || config.https,
    scenario: options.scenario ?? config.scenario,
  };
}

/**
 * LAN 内の端末から接続できる IPv4 アドレスごとに URL を表示する。
 *
 * @param scheme - 区切り文字を含む http:// または https://
 * @param port - API の待ち受けポート番号
 * @throws ネットワーク情報を取得できない場合
 */
function printLanUrls(scheme: string, port: number) {
  console.warn("全IPv4インターフェースに公開中");
  for (const ip of Object.values(networkInterfaces()).flat()) {
    if (ip && !ip.internal && ip.family === "IPv4")
      console.log("LAN " + scheme + ip.address + ":" + port);
  }
}

/**
 * 接続先と現在の設定を起動ログに表示する。
 *
 * @param projectName - 起動したプロジェクト名
 * @param config - 起動オプションを反映した設定
 * @param count - 登録済みの API 数
 * @throws LAN 公開時にネットワーク情報を取得できない場合
 */
function printStartup(projectName: string, config: ProjectConfig, count: number) {
  const { host, port } = config;
  const scheme = config.https ? "https://" : "http://";
  const url = scheme + "localhost:" + port;
  const divider = "━".repeat(48);
  console.log(
    [
      divider,
      "      .-----.",
      "     /       \\",
      "    (  o   o  )    Mockpus",
      "   _/    O    \\_   v" + packageInfo.version,
      " (/(/(/(/ \\)\\)\\)\\)",
      divider,
      " Project           " + projectName,
      " Server            " + url,
      " Swagger           " + url + "/__docs",
      " iOS Simulator     " + url,
      " Android Emulator  " + scheme + ANDROID_EMULATOR_HOST + ":" + port,
      " APIs              " + count,
      " Log Level         " + config.log.level,
      " Scenario          " + (config.scenario ?? "none"),
      divider,
    ].join("\n")
  );
  if (host === LAN_HOST) printLanUrls(scheme, port);
  if (config.log.level === LOG_LEVEL.VERBOSE)
    console.warn("詳細ログにヘッダー・本文が含まれます。ダミーデータ専用です。");
  console.log("\nWaiting for requests...\n");
}

/**
 * API の待ち受けを開始し、管理ポートを登録する。
 *
 * @param server - 起動する HTTP または HTTPS サーバー
 * @param config - 待ち受け先を含む起動設定
 * @param projectName - 管理情報に記録するプロジェクト名
 * @param shutdown - 停止や再起動の要求を処理する関数
 * @returns 管理ポートを閉じて登録を解除する関数
 * @throws ポートが使用中の場合や、管理情報の登録に失敗した場合
 */
async function bind(
  server: Server,
  config: ProjectConfig,
  projectName: string,
  shutdown: (restart: boolean) => void
) {
  const { port, host } = config;
  try {
    await listen(server, port, host);
    return await manage(projectName, port, shutdown);
  } catch (error) {
    server.close();
    if ((error as NodeJS.ErrnoException).code === "EADDRINUSE") {
      throw Error(
        "ポート " + port + " は使用中です。npm run status で確認し、--port で変更してください"
      );
    }
    throw error;
  }
}

/**
 * 新しい接続の受付を止め、猶予時間を過ぎた接続を切断する。
 *
 * @param server - 停止する API サーバー
 * @param done - 停止完了時に呼び出す関数
 */
function closeServer(server: Server, done: () => void) {
  const timeout = setTimeout(() => server.closeAllConnections(), SHUTDOWN_TIMEOUT_MS);
  timeout.unref();
  server.close(() => {
    clearTimeout(timeout);
    done();
  });
}

/**
 * 同じ起動オプションでサーバーを起動し直し、失敗時はエラーを表示する。
 *
 * @param projectName - 再起動するプロジェクト名
 * @param options - 引き継ぐ起動オプション
 */
function restartServer(projectName: string, options: StartOptions) {
  start(projectName, options).catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
}

/**
 * 待ち受けを開始し、設定の定期更新と停止・再起動の処理を登録する。
 *
 * @param server - 管理する API サーバー
 * @param projectName - 対象プロジェクト名
 * @param config - 待ち受け先を含む起動設定
 * @param options - 再起動時に引き継ぐオプション
 * @param refresh - 応答設定を再読み込みする関数
 * @throws 待ち受けの開始や管理情報の登録に失敗した場合
 */
async function manageLifecycle(
  server: Server,
  projectName: string,
  config: ProjectConfig,
  options: StartOptions,
  refresh: () => void
) {
  let closing = false;
  /**
   * プロセスの終了シグナルを受けてサーバーを停止する。
   */
  const onSignal = () => shutdown(false);
  const unregister = await bind(server, config, projectName, shutdown);
  const timer = setInterval(refresh, SETTINGS_REFRESH_INTERVAL_MS);
  process.once("SIGINT", onSignal);
  process.once("SIGTERM", onSignal);
  /**
   * 設定の監視と待ち受けを一度だけ停止し、必要に応じて再起動する。
   *
   * @param restart - 停止後に同じプロジェクトを再起動するかどうか
   */
  function shutdown(restart: boolean) {
    if (closing) return;
    closing = true;
    clearInterval(timer);
    unregister();
    process.off("SIGINT", onSignal);
    process.off("SIGTERM", onSignal);
    closeServer(server, () => {
      console.log("停止:", projectName, config.port);
      if (restart) restartServer(projectName, options);
    });
  }
}

/**
 * 設定を読み込み、HTTP または HTTPS サーバーと管理ポートを起動する。
 *
 * @param projectName - 起動するプロジェクト名
 * @param options - ポートやシナリオなどの起動オプション
 * @throws 定義や証明書の読み込み、設定の検証、待ち受けの開始に失敗した場合
 */
export async function start(projectName: string, options: StartOptions) {
  const project = loadProject(projectDirectory(projectName));
  const config = effectiveConfig(project.root, options);
  const { app, selector } = createApp(project, config.log, options.scenario);
  const server = config.https
    ? createSecureServer(loadCredentials(project.root), app)
    : createServer(app);
  await manageLifecycle(server, projectName, config, options, selector.refresh);
  printStartup(projectName, config, project.routes.length);
}
