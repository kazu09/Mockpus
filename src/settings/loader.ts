import { existsSync, readdirSync } from "node:fs";
import { loadDataFile, resolveLocalPath } from "../shared/utils/fileLoader.ts";
import { validateKeys, validateName, validateObject } from "../shared/utils/validator.ts";
import { readConfig } from "../config/config.ts";
import { resolveSteps } from "../response/resolver.ts";
import type { Plan } from "../response/types.ts";
import type { Project } from "../openapi/types.ts";
import type { Fields } from "../shared/types.ts";

/**
 * settings 配下の YAML をファイル名順に読み込む。
 *
 * @param root - プロジェクトのルートディレクトリ
 * @returns ファイル名をキーとする設定のマップ
 * @throws 設定ファイルの読み込みや解析に失敗した場合
 */
export function readSettingsFiles(root: string) {
  const files = new Map<string, Fields>();
  if (existsSync(root + "/settings")) {
    for (const file of readdirSync(resolveLocalPath(root, "settings")).sort()) {
      if (!file.endsWith(".yaml")) continue;
      files.set(
        file,
        validateObject(loadDataFile(resolveLocalPath(root, "settings/" + file)), file)
      );
    }
  }
  return files;
}

/**
 * YAML が未作成のプロジェクトのみ、旧形式の operationId 別設定を読み込む。
 *
 * @param root - プロジェクトのルートディレクトリ
 * @param files - 読み込み済みの YAML 設定
 * @returns 旧形式の設定、または移行対象がない場合は空のオブジェクト
 * @throws 旧設定の読み込みや解析に失敗した場合
 */
export function readLegacySettings(root: string, files: Map<string, Fields>): Fields {
  return !files.size && existsSync(root + "/settings.json")
    ? validateObject(loadDataFile(resolveLocalPath(root, "settings.json")), "settings.json")
    : {};
}

/**
 * 設定の重複と未定義の操作を検出する。
 *
 * @param files - ファイル名ごとの設定
 * @param knownKeys - 指定時に照合する登録済み API キーの集合
 * @returns API キーごとに統合した応答設定
 * @throws 設定の重複や未定義の API を検出した場合
 */
export function collectSettings(files: Map<string, Fields>, knownKeys?: Set<string>) {
  const base = new Map<string, unknown>();
  for (const [file, data] of files) {
    for (const [key, responseSetting] of Object.entries(data)) {
      if (base.has(key)) throw Error("設定の重複: " + key);
      if (knownKeys && !knownKeys.has(key)) throw Error(file + ": 未定義のAPI " + key);
      base.set(key, responseSetting);
    }
  }
  return base;
}

/**
 * 通常の応答設定を集め、旧形式の操作 ID は API キーに変換する。
 *
 * @param project - API 定義を読み込んだプロジェクト
 * @returns シナリオ適用前の API ごとの設定
 * @throws 設定を読み込めない場合や、重複または未定義の操作がある場合
 */
function baseSettings(project: Project) {
  const { root, routes } = project;
  const files = readSettingsFiles(root);
  const base = collectSettings(files, new Set(routes.map((r) => r.key)));
  const legacy = readLegacySettings(root, files);
  for (const [id, legacySetting] of Object.entries(legacy)) {
    const route = routes.find((r) => r.id === id);
    if (!route) throw Error("不明なoperationId: " + id);
    base.set(route.key, legacySetting);
  }
  return base;
}

/**
 * シナリオで指定された API の応答設定を上書きする。
 *
 * @param project - 対象プロジェクト
 * @param plan - 上書きする API ごとの応答設定
 * @param active - 適用するシナリオ名
 * @param delay - 既定の遅延時間（ミリ秒）
 * @throws シナリオを読み込めない場合や、設定が不正な場合
 */
function applyScenario(project: Project, plan: Plan, active: string, delay: number) {
  const { root, routes } = project;
  const data = validateObject(
    loadDataFile(resolveLocalPath(root, "scenarios/" + validateName(active) + ".yaml")),
    active
  );
  validateKeys(data, ["all", ...routes.map((r) => r.key)], active);
  for (const route of routes) {
    const scenarioSetting = data[route.key] ?? data.all;
    if (scenarioSetting !== undefined) plan.set(route.key, resolveSteps(route, scenarioSetting, delay));
  }
}

/**
 * 個別設定を検証後にシナリオを重ねる。
 *
 * @param project - 対象プロジェクト
 * @param scenario - 適用するシナリオ名。省略時は config.yaml を参照し、null で解除する
 * @returns 各 API の応答を実行順にまとめたマップ
 * @throws プロジェクト設定やシナリオの読み込み・検証に失敗した場合
 */
export function readPlan(project: Project, scenario?: string | null): Plan {
  const { root, routes } = project;
  const config = readConfig(root);
  const plan: Plan = new Map();
  const base = baseSettings(project);
  for (const route of routes)
    plan.set(
      route.key,
      resolveSteps(route, base.has(route.key) ? base.get(route.key) : {}, config.delay)
    );
  const active = scenario === undefined ? config.scenario : scenario;
  if (active) applyScenario(project, plan, active, config.delay);
  return plan;
}

/**
 * 未使用のシナリオも含めて検証し、現在の返却計画を返す。
 *
 * @param project - 検証するプロジェクト
 * @returns 現在有効なシナリオを反映した応答設定
 * @throws 設定ファイルやいずれかのシナリオに不備がある場合
 */
export function validateProject(project: Project) {
  const plan = readPlan(project);
  if (existsSync(project.root + "/scenarios")) {
    for (const file of readdirSync(resolveLocalPath(project.root, "scenarios"))) {
      if (file.endsWith(".yaml")) readPlan(project, file.slice(0, -5));
    }
  }
  return plan;
}
