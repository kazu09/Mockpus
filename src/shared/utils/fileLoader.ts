import { readFileSync, realpathSync } from "node:fs";
import { resolve, sep, isAbsolute } from "node:path";
import { parse } from "yaml";

/**
 * 相対参照を実パスへ解決する。
 *
 * @param root - 参照を許可するルートディレクトリ
 * @param ref - 参照先の相対パス
 * @param base - 相対パスを解決する基準ディレクトリ
 * @returns 参照先の実パス
 * @throws 絶対パスや範囲外の参照を指定した場合や、参照先が存在しない場合
 */
export function resolveLocalPath(root: string, ref: string, base = root): string {
  // 冒頭が英字とコロン（https: など）の参照、または途中に # を含む参照を拒否する。| は「または」を表す。
  if (isAbsolute(ref) || /^[a-z]+:|#/i.test(ref)) throw Error("相対パスを指定してください: " + ref);
  const file = realpathSync(resolve(base, ref));
  if (!file.startsWith(realpathSync(root) + sep)) throw Error("プロジェクト外への参照: " + ref);
  return file;
}

/**
 * JSON または YAML を読み込み、呼び出し側で検証するため unknown で返す。
 *
 * @param file - 読み込むファイルのパス
 * @returns 解析後の型をまだ検証していないデータ
 * @throws ファイルの読み込みまたは解析に失敗した場合
 */
export function loadDataFile(file: string): unknown {
  try {
    const source = readFileSync(file, "utf8");
    return file.endsWith(".json") ? JSON.parse(source) : parse(source);
  } catch (error) {
    throw Error(file + ": " + String(error));
  }
}
