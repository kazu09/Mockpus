import type { Fields } from "../types.ts";

/**
 * 配列や null を除くオブジェクトであることを検証する。
 *
 * @param objectInput - 検証する入力
 * @param label - エラー表示に使う項目名
 * @returns 検証済みのオブジェクト
 * @throws 入力が配列、null、またはオブジェクト以外の場合
 */
export function validateObject(objectInput: unknown, label: string): Fields {
  if (!objectInput || typeof objectInput !== "object" || Array.isArray(objectInput)) {
    throw Error(label + " はオブジェクトで指定してください");
  }
  return objectInput as Fields;
}

/**
 * 空文字や空白だけの文字列を拒否する。
 *
 * @param textInput - 検証する入力
 * @param label - エラー表示に使う項目名
 * @returns 検証済みの元の文字列
 * @throws 文字列以外、空文字列、空白のみの文字列が指定された場合
 */
export function validateText(textInput: unknown, label: string): string {
  if (typeof textInput !== "string" || !textInput.trim())
    throw Error(label + " は空でない文字列が必要です");
  return textInput;
}

/**
 * プロジェクト・グループ・シナリオのファイル名に使える識別子を検証する。
 *
 * @param identifier - ファイル名などに使う識別子
 * @returns 検証済みの識別子
 * @throws 空文字列や許可されていない文字を含む名前などを指定した場合
 */
export function validateName(identifier: unknown): string {
  const result = validateText(identifier, "名前");
  // \w は半角英数字と下線。名前全体がその文字かハイフンで構成され、1文字以上あることを確認する。
  if (!/^[\w-]+$/.test(result)) throw Error("名前は英数字、_、- のみ使用できます: " + result);
  return result;
}

/**
 * 両端を含む範囲内の整数であることを検証する。
 *
 * @param integerInput - 検証する入力
 * @param label - エラー表示に使う項目名
 * @param min - 許可する最小値
 * @param max - 許可する最大値
 * @returns 指定範囲内の整数
 * @throws 整数以外または範囲外の値が指定された場合
 */
export function validateInteger(integerInput: unknown, label: string, min: number, max: number): number {
  if (
    typeof integerInput !== "number" ||
    !Number.isInteger(integerInput) ||
    integerInput < min ||
    integerInput > max
  ) {
    throw Error(label + " は " + min + "〜" + max + " の整数で指定してください");
  }
  return integerInput;
}

/**
 * 設定に未知のキーが存在する場合、設定名とキーを含む例外を投げる。
 *
 * @param obj - 検証するオブジェクト
 * @param allowed - 使用を許可するキーの一覧
 * @param label - エラー表示に使う項目名
 * @throws 許可されていないキーがある場合
 */
export function validateKeys(obj: Fields, allowed: string[], label: string) {
  for (const key of Object.keys(obj)) {
    if (!allowed.includes(key)) throw Error(label + ": 未定義の設定 " + key);
  }
}
