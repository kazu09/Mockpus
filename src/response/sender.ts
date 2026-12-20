import type { Response } from "express";
import type { Step } from "./types.ts";
import { relative } from "node:path";
import { readFile } from "node:fs/promises";
import { setTimeout as sleep } from "node:timers/promises";
import { loadDataFile, resolveLocalPath } from "../shared/utils/fileLoader.ts";

/**
 * 選択した本文を送信するか、指定された通信障害を再現する。
 *
 * @param root - プロジェクトのルートディレクトリ
 * @param res - 送信先の Express レスポンス
 * @param step - 本文やステータス、障害を含む応答設定
 * @throws 本文の読み込みや解析、送信に失敗した場合
 */
async function sendReply(root: string, res: Response, step: Step) {
  if (step.fault === "disconnect") {
    res.socket?.destroy();
    return;
  }

  res.status(step.status).set("Cache-Control", "no-store").set(step.headers);
  if (step.fault === "invalidJson") {
    res.locals.body = '{"invalid":';
    res.type("application/json").send(res.locals.body);
    return;
  }

  const file = step.file && resolveLocalPath(root, relative(root, step.file));
  
  if (step.mediaType) res.type(step.mediaType);
  if (file && step.mediaType && !step.mediaType.endsWith("+json")) {
    const bytes = await readFile(file);
    res.locals.body = { type: step.mediaType, bytes: bytes.length };
    res.send(bytes);
    return;
  }

  const body = file
    ? loadDataFile(file)
    : step.body === undefined
    ? undefined
    : JSON.parse(step.body);
  res.locals.body = body;
  if (body === undefined) res.end();
  else res.json(body);
}

/**
 * 指定時間だけ送信を待ち、接続が閉じたら待機を打ち切る。
 *
 * @param res - 切断を監視するレスポンス
 * @param delay - 待機時間（ミリ秒）
 * @throws 切断による中止以外の理由で待機に失敗した場合
 */
async function waitForReply(res: Response, delay: number) {
  if (!delay) return;

  const controller = new AbortController();
  
  res.once("close", () => controller.abort());
  try {
    await sleep(delay, undefined, { signal: controller.signal });
  } catch (error) {
    if (!controller.signal.aborted) throw error;
  }
}

/**
 * 指定した遅延の後に応答を送信する。待機中に切断された場合は送信を中止する。
 *
 * @param root - プロジェクトのルートディレクトリ
 * @param res - 送信先の Express レスポンス
 * @param step - 今回選ばれた応答設定
 * @throws 待機や本文の読み込み、送信に失敗した場合
 */
export async function sendResponse(root: string, res: Response, step: Step) {
  await waitForReply(res, step.delay);
  if (!res.destroyed) await sendReply(root, res, step);
}
