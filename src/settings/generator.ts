import { mkdirSync, writeFileSync, lstatSync } from "node:fs";
import { join } from "node:path";
import { resolveLocalPath } from "../shared/utils/fileLoader.ts";
import { resolveSteps } from "../response/resolver.ts";
import { collectSettings, readSettingsFiles, readLegacySettings } from "./loader.ts";
import { buildOperationSchema } from "./schema.ts";
import type { Route, Project } from "../openapi/types.ts";
import type { Fields } from "../shared/types.ts";
import { stringify } from "yaml";

/**
 * 出力先がシンボリックリンクでないことを確認して設定を書き込む。
 *
 * @param file - 出力先のパス
 * @param data - 書き込む YAML または JSON の文字列
 * @throws 出力先がリンクの場合や書き込みに失敗した場合
 */
function save(file: string, data: string) {
  if (lstatSync(file, { throwIfNoEntry: false })?.isSymbolicLink())
    throw Error("リンク先には書き込めません: " + file);
  writeFileSync(file, data);
}

/**
 * API の説明と選択できる応答をコメントにして設定 YAML に追記する。
 *
 * @param route - 対象 API の定義
 * @param responseSetting - 保存する応答の選択内容
 * @param previous - 同じファイルに出力する作成済みの YAML 文字列
 * @returns 今回の API 設定を追加した YAML 文字列
 * @throws 設定を YAML に変換できない場合
 */
function renderSettings(route: Route, responseSetting: unknown, previous?: string) {
  const { key, summary, examples } = route;
  const head =
    previous ??
    "# yaml-language-server: $schema=../settings.schema.json\n# delay はミリ秒。省略時は config.yaml の global.delay。sequence は最後の応答を維持します。\n";
  const notes = [summary, ...examples.map((e) => e.status + " " + e.pattern + " — " + e.summary)];
  return (
    head +
    "\n" +
    // 説明文の改行（\r と \n）をすべて（g）空白に置換し、次の行が YAML の設定として解釈されるのを防ぐ。
    notes.map((s) => "# " + s.replace(/[\r\n]/g, " ")).join("\n") +
    "\n" +
    stringify({ [key]: responseSetting })
  );
}

/**
 * 既存の選択内容を引き継ぎ、書き込み前に設定を検証する。
 *
 * @param project - 設定を生成するプロジェクト
 * @returns ファイルごとの YAML 文字列と API ごとの補完用スキーマ
 * @throws 既存の設定が不正な場合や、削除された API の設定などが残っている場合
 */
function prepareSettings(project: Project) {
  const { root, routes } = project;
  const files = readSettingsFiles(root);
  const legacy = readLegacySettings(root, files);
  const saved = collectSettings(files);
  const next = new Map<string, string>();
  const properties: Fields = Object.create(null);
  for (const route of routes) {
    const { key } = route;
    properties[key] = buildOperationSchema(route);
    const raw = saved.get(key) ?? legacy[route.id] ?? {};
    const first = resolveSteps(route, raw, 0)[0]!;
    const responseSetting = saved.has(key) ? raw : { status: first.status, pattern: first.pattern };
    const file = route.group + ".yaml";
    next.set(file, renderSettings(route, responseSetting, next.get(file)));
    saved.delete(key);
  }
  if (saved.size)
    throw Error("削除済みのAPI設定を確認してください: " + [...saved.keys()].join(", "));
  for (const file of files.keys())
    if (!next.has(file)) throw Error("不要な設定ファイルを確認してください: " + file);
  return { next, properties };
}

/**
 * 検証を終えてから選択値を保持した YAML と JSON Schema を書き出す。
 *
 * @param project - 設定を生成するプロジェクト
 * @throws 設定の検証やファイルの作成・更新に失敗した場合
 */
export function generateSettings(project: Project) {
  const { root } = project;
  const { next, properties } = prepareSettings(project);
  mkdirSync(join(root, "settings"), { recursive: true });
  const dir = resolveLocalPath(root, "settings");
  for (const [file, body] of next) save(join(dir, file), body);
  save(
    join(root, "settings.schema.json"),
    JSON.stringify(
      {
        $schema: "http://json-schema.org/draft-07/schema#",
        type: "object",
        additionalProperties: false,
        properties,
      },
      null,
      2
    ) + "\n"
  );
}
