import { parseOptions } from "./arguments.ts";
import { readConfig } from "../config/config.ts";
import { searchLogs } from "../logger/storage.ts";
import { loadProject } from "../openapi/loader.ts";
import { projectDirectory, initializeProject, listProjects } from "../project/directory.ts";
import { start } from "../server/server.ts";
import { issueCertificate } from "../server/tls.ts";
import { running, stopServer } from "../server/runtime.ts";
import { validateProject } from "../settings/loader.ts";
import { generateSettings } from "../settings/generator.ts";

type Options = ReturnType<typeof parseOptions>;

/**
 * 起動中のサーバーの情報と停止中のプロジェクト名を表示する。
 *
 * @throws 管理情報やプロジェクトの一覧を取得できない場合
 */
async function showStatus() {
  const active = await running();
  console.table(
    active.map((s) => ({
      project: s.project,
      port: s.port,
      pid: s.pid,
      seconds: Math.floor((Date.now() - s.since) / 1000),
    }))
  );
  for (const id of listProjects())
    if (!active.some((s) => s.project === id)) console.log(id, "停止中");
}

/**
 * 指定したサーバーに停止または再起動を要求する。
 *
 * @param command - stop、stop:all、restart のいずれか
 * @param options - 対象をプロジェクト名やポート番号で絞り込むオプション
 * @throws 対象を特定できない場合や、管理ポートへの要求に失敗した場合
 */
async function control(command: string, options: Options) {
  const { project, port } = options;
  const active = await running();

  // 停止先が指定されていない
  if (command !== "stop:all" && !project && !port)
    throw Error("--project または --port を指定してください");
  const targets = active.filter(
    (s) => (!project || s.project === project) && (!port || s.port === port)
  );

  // 停止先が複数選択されている
  if (command !== "stop:all" && targets.length !== 1)
    throw Error("停止対象を1つ指定してください。npm run status で確認できます");
  for (const target of targets) await stopServer(target, command === "restart");
}

/**
 * プロジェクトを一つ指定して実行するコマンドを振り分ける。
 *
 * @param command - 実行するコマンド名
 * @param options - 対象プロジェクトや起動条件などの指定
 * @returns ログ検索と起動では完了を待つ Promise、同期処理では undefined
 * @throws コマンドやプロジェクトの指定が不正な場合や、個別の処理に失敗した場合
 */
function runProject(command: string | undefined, options: Options) {
  const { project } = options;

  if (!project) throw Error("--project を指定してください");

  switch (command) {
    case "logs":
      // 保存したログを見る
      return searchLogs(projectDirectory(project), options);
    case "cert":
      // HTTPSを利用するための証明書を発行
      return issueCertificate(projectDirectory(project), options.ip);
    case "start":
      return start(project, options);
    case "create":
      initializeProject(project);
      console.log("プロジェクト作成:", project);
      console.log("openapi.yaml に API を追加した後、npm run generate -- --project " + project);
      return;
    case "generate":
      generateSettings(loadProject(projectDirectory(project), true));
      console.log("設定生成:", project);
      return;
    default:
      throw Error("不明なコマンド");
  }
}

/**
 * 引数の先頭をコマンド名として、一覧・検証・稼働管理・個別操作に振り分ける。
 *
 * @param commandLine - 先頭にコマンド名、続けてオプションを並べた引数の配列
 * @throws 引数の解析やコマンドの実行に失敗した場合
 */
export async function run(commandLine: string[]) {
  const [command, ...args] = commandLine;
  const options = parseOptions(args);
  const { project } = options;

  // npm run list
  if (command === "list") {
    // ポート番号を出力する
    for (const id of listProjects()) console.log(id, readConfig(projectDirectory(id)).port);
    return;
  }

  // npm run validate
  if (command === "validate") {
    // APIの数を出力する
    for (const id of project ? [project] : listProjects()) {
      const api = loadProject(projectDirectory(id));
      console.log(id, validateProject(api).size, "APIs");
    }
    return;
  }

  // npm run status
  // 現在の実行状況を出力する
  if (command === "status") return showStatus();

  // npm run stop
  // 起動中のサーバーを停止する
  if (command === "stop" || command === "stop:all" || command === "restart")
    return control(command, options);
  return runProject(command, options);
}
