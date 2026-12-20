/**
 * モックAPIツールの開発用スクリプト。
 *
 * src配下のTypeScriptファイルの変更を監視し、
 * 保存時にサーバーを自動で再起動する。
 */
import { fork, type ChildProcess } from "node:child_process";
import { watch } from "node:fs";
import { join } from "node:path";

const SOURCE_DIR = join(import.meta.dirname, "../src");
/** 連続した保存を1回の再起動にまとめるため、最後の変更から待つ時間（ミリ秒）。 */
const RESTART_DEBOUNCE_MS = 200;

let child: ChildProcess | undefined;
let restarting = false;
let timer: NodeJS.Timeout | undefined;

/**
 * 起動時の --project や --port を引き継ぎ、通常の start コマンドを子プロセスで実行する。
 *
 * @throws 子プロセスの起動処理で例外が発生した場合
 */
function launch() {
  child = fork(join(SOURCE_DIR, "index.ts"), ["start", ...process.argv.slice(2)], {
    stdio: "inherit",
  });
  child.once("exit", (code) => {
    child = undefined;
    if (restarting) {
      // 同じポートを使うため、前のサーバーが終了してから次を起動する。
      restarting = false;
      launch();
    } else if (code === 0) {
      // npm run stop などによる正常終了時は、監視も終了する。
      watcher.close();
      clearTimeout(timer);
    } else {
      // 起動に失敗しても監視を続け、次の保存時に再試行する。
      console.error("起動に失敗しました。ソースを修正するか Ctrl+C で停止してください。");
    }
  });
}

const watcher = watch(SOURCE_DIR, { recursive: true }, (_event, file) => {
  if (!file?.endsWith(".ts")) return;
  clearTimeout(timer);
  timer = setTimeout(() => {
    if (!child) return launch();
    // ここでは停止だけを要求し、再起動は上の exit イベントで行う。
    restarting = true;
    child.kill("SIGTERM");
  }, RESTART_DEBOUNCE_MS);
});

/**
 * Ctrl+C や終了シグナルを受けたら、再起動の予約を取り消して監視とサーバーを止める。
 *
 * @throws 子プロセスに停止シグナルを送れない場合
 */
function stop() {
  restarting = false;
  clearTimeout(timer);
  watcher.close();
  child?.kill("SIGTERM");
}

process.once("SIGINT", stop);
process.once("SIGTERM", stop);
launch();
