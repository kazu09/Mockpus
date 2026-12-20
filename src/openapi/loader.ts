import { basename, dirname } from "node:path";
import { realpathSync } from "node:fs";
import type { Fields } from "../shared/types.ts";
import { loadDataFile, resolveLocalPath } from "../shared/utils/fileLoader.ts";
import { validateName, validateObject, validateText } from "../shared/utils/validator.ts";
import type { Project, Route } from "./types.ts";
import { readExamples } from "./parser.ts";

const HTTP_METHODS = ["get", "post", "put", "patch", "delete", "head", "options", "trace"];

/** 同じパスの GET、POST などで共有する情報。 */
type PathDefinition = {
  projectRoot: string;
  path: string;
  expressPath: string;
  operations: Fields;
  definitionDirectory: string;
  defaultGroup: string;
};

/**
 * openapi.yaml からプロジェクト内の API 一覧を作る。
 * 同じパスでも GET と POST は別々の Route として登録する。
 * ここで各 API のレスポンス候補を集め、どれを返すかはリクエスト時に決める。
 *
 * @param projectDirectory - openapi.yaml があるディレクトリ
 * @param createMissingJson - generate コマンドで不足しているレスポンス JSON を作成する場合に true
 * @returns プロジェクトの場所、タイトル、Express に登録する順に並べた API 一覧
 * @throws プロジェクトを読み込めない場合や、API 定義が不正または重複している場合
 */
export function loadProject(projectDirectory: string, createMissingJson = false): Project {
  const projectRoot = realpathSync(projectDirectory);
  const { title, paths } = readOpenApiDocument(projectRoot);
  const routes: Route[] = [];

  for (const [path, pathDefinition] of Object.entries(paths)) {
    const definition = readPathDefinition(projectRoot, path, pathDefinition);
    addRoutesForPath(routes, definition, createMissingJson);
  }
  if (!routes.length) throw Error("操作がありません");

  // /users/me が /users/{id} に先に一致しないよう、パス変数が少ない順に登録する。
  routes.sort((first, second) => first.path.split("{").length - second.path.split("{").length);
  return { root: projectRoot, title, routes };
}

/**
 * openapi.yaml のバージョンと必須項目を確認し、タイトルとパス定義を取り出す。
 *
 * @param projectRoot - 対象プロジェクトのルートディレクトリ
 * @returns API のタイトルとパスごとの定義
 * @throws ファイルを読み込めない場合や、OpenAPI 3.1 のバージョンや必須項目が不正な場合
 */
function readOpenApiDocument(projectRoot: string) {
  const file = resolveLocalPath(projectRoot, "openapi.yaml");
  const document = validateObject(loadDataFile(file), "openapi.yaml");

  // 3.1. の後に数字が1桁以上（\d+）ある形式だけを受け付ける。例は 3.1.0 や 3.1.12。
  if (!/^3\.1\.\d+$/.test(String(document.openapi))) throw Error("OpenAPI 3.1 が必要です");

  const info = validateObject(document.info, "info");
  validateText(info.version, "info.version");
  const title = validateText(info.title, "info.title");
  const paths = validateObject(document.paths, "paths");
  return { title, paths };
}

/**
 * 1つのパスに対応する定義を読み込む。
 * `$ref` があれば参照先の YAML を開き、なければ openapi.yaml 内の定義を使う。
 * レスポンスファイルの相対パスは、定義を書いた YAML の場所を基準に解決する。
 *
 * @param projectRoot - 対象プロジェクトのルートディレクトリ
 * @param path - OpenAPI の paths にあるパス
 * @param pathDefinition - そのパスに直接書かれた定義または参照先の指定
 * @returns メソッドごとの定義と、参照先を解決するためのディレクトリなどの共通情報
 * @throws パスや定義の形式が不正な場合、または参照先を読み込めない場合
 */
function readPathDefinition(projectRoot: string, path: string, pathDefinition: unknown): PathDefinition {
  const pathEntry = validateObject(pathDefinition, path);
  const pathInfo = { projectRoot, path, expressPath: convertToExpressPath(path) };
  if (!("$ref" in pathEntry)) {
    return {
      ...pathInfo,
      operations: pathEntry,
      definitionDirectory: projectRoot,
      defaultGroup: "default",
    };
  }

  const reference = validateText(pathEntry.$ref, "$ref");
  const file = resolveLocalPath(projectRoot, reference);
  const operations = validateObject(loadDataFile(file), file);
  // 設定のグループ名にはファイル名を使う。\. はドット、a? は省略可能な a、$ は末尾を表す。
  // users.yaml と users.yml はどちらも users になる。
  const defaultGroup = basename(file).replace(/\.ya?ml$/, "");
  return { ...pathInfo, operations, definitionDirectory: dirname(file), defaultGroup };
}

/**
 * 1つのパスに定義された HTTP メソッドごとに、レスポンス候補を含む Route を追加する。
 *
 * @param routes - これまでに読み込んだ API 一覧。重複チェックにも使う
 * @param definition - パスの定義と参照ファイルの読み込みに必要な情報
 * @param createMissingJson - 不足しているレスポンス JSON を生成するかどうか
 * @throws 対応するメソッドがない場合や、操作の重複または定義の不備がある場合
 */
function addRoutesForPath(
  routes: Route[],
  definition: PathDefinition,
  createMissingJson: boolean
) {
  const { path, expressPath, operations, defaultGroup } = definition;
  const methods = HTTP_METHODS.filter((method) => method in operations);
  if (!methods.length) throw Error("操作がありません: " + path);

  for (const methodName of methods) {
    const method = methodName.toUpperCase();
    const routeKey = method + " " + path;
    const operation = validateObject(operations[methodName], routeKey);
    const operationId = validateText(operation.operationId, routeKey + " operationId");
    ensureUniqueRoute(routes, routeKey, operationId);

    const responses = validateObject(operation.responses, operationId);
    const examples = readExamples(responses, {
      root: definition.projectRoot,
      base: definition.definitionDirectory,
      id: operationId,
      scaffold: createMissingJson,
    });
    const group = validateName(operation["x-group"] ?? defaultGroup);
    const summary = validateText(operation.summary ?? operationId, operationId);
    routes.push({ key: routeKey, id: operationId, path, method, expressPath, group, examples, summary });
  }
}

/**
 * operationId の重複と、同じ HTTP メソッドで同じ URL に一致するパスの重複を検出する。
 * たとえば GET /users/{id} と GET /users/{name} はどちらも GET /users/42 に一致する。
 *
 * @param routes - 登録済みの API 一覧
 * @param routeKey - 追加する HTTP メソッドとパスの組み合わせ
 * @param operationId - 追加する操作の operationId
 * @throws 同じ操作 ID または同じメソッドとパスの組み合わせが登録済みの場合
 */
function ensureUniqueRoute(routes: Route[], routeKey: string, operationId: string) {
  // [^}]+ は閉じ括弧までの名前。g ですべてのパス変数を {} に置き換えて比較する。
  /**
   * 比較のためにパス変数の名前を取り除く。
   *
   * @param key - HTTP メソッドとパスを結合した文字列
   * @returns パス変数をすべて `{}` に置き換えた文字列
   */
  const normalizeRouteKey = (key: string) => key.replace(/\{[^}]+\}/g, "{}");
  const normalizedKey = normalizeRouteKey(routeKey);
  const duplicate = routes.some(
    (route) => route.id === operationId || normalizeRouteKey(route.key) === normalizedKey
  );
  if (duplicate) throw Error("operationId またはパスの重複: " + routeKey + " " + operationId);
}

/**
 * OpenAPI のパスを Express にルート登録できる形式に変換する。
 * たとえば `/users/{id}` は `/users/:"id"` になる。
 * 変数名にハイフンやドットが含まれても一つの名前として扱えるように引用符で囲む。
 *
 * @param path - OpenAPI の `paths` に定義したパス
 * @returns Express に登録するパス
 * @throws パスが `/` で始まらない場合や、未対応の記法を含む場合
 */
function convertToExpressPath(path: string) {
  if (!path.startsWith("/")) throw Error("不正なパス: " + path);
  return path
    .split("/")
    .map((segment) => {
      // 区間全体（^ から $）が {id} などの形ならパス変数に変換する。中身は英数字・_・.・- が1文字以上（+）。
      if (/^\{[\w.-]+\}$/.test(segment)) return ':"' + segment.slice(1, -1) + '"';
      // 固定部分は英数字と . _ ~ - のみ許可する。* は0文字も含むので、先頭の / で生じる空の区間も通る。
      if (!/^[a-zA-Z0-9._~-]*$/.test(segment)) throw Error("未対応のパス: " + path);
      return segment;
    })
    .join("/");
}
