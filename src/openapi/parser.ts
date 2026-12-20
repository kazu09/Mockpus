import { dirname, resolve, sep } from "node:path";
import { validateHeaderName, validateHeaderValue } from "node:http";
import { existsSync, realpathSync, mkdirSync, writeFileSync } from "node:fs";
import { loadDataFile, resolveLocalPath } from "../shared/utils/fileLoader.ts";
import { validateObject, validateText } from "../shared/utils/validator.ts";
import type { Fields } from "../shared/types.ts";
import type { Example } from "./types.ts";
import { NO_BODY_STATUSES } from "../shared/constants.ts";

type ParseContext = { root: string; base: string; id: string; scaffold: boolean };

/**
 * レスポンスヘッダーの example を送信用の文字列に変換する。
 *
 * @param headerDefinitions - OpenAPI の headers の定義
 * @returns ヘッダー名と送信する値の組み合わせ
 * @throws サーバーが管理するヘッダーや不正な名前、値、example の欠落を検出した場合
 */
function headersOf(headerDefinitions: unknown) {
  const headers: Record<string, string> = Object.create(null);
  for (const [key, raw] of Object.entries(validateObject(headerDefinitions ?? {}, "headers"))) {
    const { example } = validateObject(raw, key);
    if (
      !["string", "number", "boolean"].includes(typeof example) ||
      // サーバーが管理するヘッダーの上書きを防ぐ。| で並べた名前のどれかに完全一致するか、大文字小文字を区別せず（i）調べる。
      /^(connection|content-length|transfer-encoding|content-type)$/i.test(key)
    ) {
      throw Error("不正なヘッダーまたは example 未指定: " + key);
    }
    validateHeaderName(key);
    validateHeaderValue(key, String(example));
    headers[key] = String(example);
  }
  return headers;
}

/**
 * 親ディレクトリを用意し、空の JSON オブジェクトを新規保存する。
 *
 * @param target - 作成する JSON ファイルの絶対パス
 * @throws リンクを経由する場合や、既存ファイルとの衝突などで作成できない場合
 */
function createMissingJson(target: string) {
  let parent = dirname(target);
  while (!existsSync(parent)) parent = dirname(parent);
  if (realpathSync(parent) !== parent) throw Error("リンク先には生成できません");
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, "{}\n", { flag: "wx" });
}

/**
 * 外部レスポンスの参照先を検証し、生成時に限り不足する JSON を作る。
 *
 * @param context - プロジェクトの場所と参照元、生成モードを含む解析設定
 * @param ref - externalValue に書かれた相対パス
 * @param isJson - JSON として内容を検証するかどうか
 * @returns 応答の送信時に読み込むファイルの実パス
 * @throws 参照先が許可範囲外の場合や、ファイルの作成・読み込み・検証に失敗した場合
 */
function resolveExampleFile(context: ParseContext, ref: string, isJson: boolean) {
  const { root, base, scaffold } = context;
  const target = resolve(base, ref);
  if (
    isJson &&
    scaffold &&
    !existsSync(target) &&
    target.startsWith(root + sep + "responses" + sep) &&
    target.endsWith(".json") &&
    !ref.startsWith("/") &&
    !ref.includes("#")
  ) {
    createMissingJson(target);
  }
  const file = resolveLocalPath(root, ref, base);
  if (isJson) {
    if (!file.endsWith(".json")) throw Error("JSONファイルを指定してください: " + file);
    loadDataFile(file);
  } else if (!file.startsWith(root + sep + "responses" + sep)) {
    throw Error("バイナリファイルは responses/ 以下に置いてください");
  }
  return file;
}

/**
 * レスポンス例の本文をファイル参照または JSON 文字列に変換する。
 *
 * @param context - 参照先の解決に使う解析設定
 * @param source - レスポンス例の定義
 * @param mime - 本文のメディアタイプ
 * @param pattern - レスポンスパターンの名前
 * @returns ファイルの実パスまたはシリアライズした本文を持つオブジェクト
 * @throws 本文の指定が重複・欠落している場合や、形式または参照先が不正な場合
 */
function parseBody(context: ParseContext, source: Fields, mime: string, pattern: string) {
  if ("externalValue" in source === "value" in source)
    throw Error(context.id + ": value または externalValue が必要です");
  const isJson = mime === "application/json" || mime.endsWith("+json");
  if ("externalValue" in source)
    return {
      file: resolveExampleFile(context, validateText(source.externalValue, pattern), isJson),
    };
  if (!isJson) throw Error("ファイルの externalValue を指定してください: " + mime);
  return { body: JSON.stringify(source.value) };
}

/**
 * ステータスごとの本文形式を確認し、単一の example には normal という名前を付ける。
 *
 * @param responseContent - レスポンスの content 定義
 * @param code - HTTP ステータスコード
 * @param id - 操作を識別する operationId
 * @returns メディアタイプと名前ごとのレスポンス例
 * @throws 本文形式が一つに定まらない場合や、形式またはレスポンス例が不正な場合
 */
function parseContent(responseContent: unknown, code: string, id: string) {
  const content = Object.entries(validateObject(responseContent, code));
  if (content.length !== 1)
    throw Error(id + ": ステータスごとに1種類のContent-Typeを指定してください");
  const [mime, media] = content[0]!;
  // application/json のように / の両側に英数字・_・.・+・- が1文字以上必要。 \/ は区切りのスラッシュを表す。
  if (!/^[\w.+-]+\/[\w.+-]+$/.test(mime)) throw Error("不正なContent-Type: " + mime);

  const json = validateObject(media, id + " " + mime);
  if ("example" in json && "examples" in json) throw Error(id + ": example と examples の重複");
  const variants =
    "example" in json
      ? { normal: { value: json.example } }
      : validateObject(json.examples, id + " examples");
  if (!Object.keys(variants).length) throw Error(id + ": examples が空です");
  return { mime, variants };
}

/**
 * 一つの HTTP ステータスに定義されたレスポンス例を展開する。
 *
 * @param code - ステータスコードを表す文字列
 * @param entry - そのコードに対応するレスポンス定義
 * @param context - 操作 ID とファイル参照の解析設定
 * @returns そのステータスで選択できるレスポンス候補の一覧
 * @throws ステータス、ヘッダー、本文または参照先に不備がある場合
 */
function parseStatus(code: string, entry: unknown, context: ParseContext): Example[] {
  const { id } = context;
  // 先頭は2〜5、残りは数字2桁（\d\d）。200〜599 のHTTPステータスだけを受け付ける。
  if (!/^[2-5]\d\d$/.test(code)) throw Error(id + ": 不正なステータス " + code);
  const status = Number(code);
  const response = validateObject(entry, code);
  const headers = headersOf(response.headers);
  const summary = validateText(response.description, id + " description");
  if (!("content" in response)) return [{ status, pattern: "noContent", summary, headers }];
  if (NO_BODY_STATUSES.includes(status)) throw Error(code + " に本文は指定できません");
  const { mime, variants } = parseContent(response.content, code, id);
  return Object.entries(variants).map(([pattern, item]) => {
    const source = validateObject(item, pattern);
    const metadata = {
      ...(mime === "application/json" ? {} : { mediaType: mime }),
      status,
      pattern: validateText(pattern, "pattern"),
      headers,
      summary: validateText(source.summary ?? summary, pattern),
    };
    return { ...metadata, ...parseBody(context, source, mime, pattern) };
  });
}

/**
 * 操作ごとに本文・ヘッダー・外部ファイルを検証して選択候補を列挙する。
 *
 * @param responses - ステータスコードごとのレスポンス定義
 * @param context - 操作 ID とファイル参照の解析設定
 * @returns すべてのステータスのレスポンス候補をまとめた配列
 * @throws 候補がない場合や、定義または参照先に不備がある場合
 */
export function readExamples(responses: Fields, context: ParseContext) {
  const examples = Object.entries(responses).flatMap(([code, entry]) =>
    parseStatus(code, entry, context)
  );
  if (!examples.length) throw Error(context.id + ": 応答がありません");
  return examples;
}
