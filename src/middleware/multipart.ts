import { Busboy } from "@fastify/busboy";
import type { Request, RequestHandler } from "express";
import { PassThrough, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createBrotliDecompress, createGunzip, createInflate } from "node:zlib";
import type { Fields } from "../shared/types.ts";

/** ファイルと文字列、区切りを含む展開後の本文全体の上限（10 MiB）。 */
const MAX_BODY_BYTES = 10 * 1024 * 1024;

/**
 * 同じ名前の項目が複数あれば配列にまとめて保持する。
 *
 * @param target - 項目を追加するオブジェクト
 * @param key - フォームの項目名
 * @param formEntry - 受信した文字列またはファイル情報
 */
function append(target: Fields, key: string, formEntry: unknown) {
  const previous = target[key];
  if (Array.isArray(previous)) previous.push(formEntry);
  else target[key] = previous === undefined ? formEntry : [previous, formEntry];
}

/**
 * フォームの文字列とファイル情報を分けて読み取る。
 *
 * @param contentType - 境界文字列を含む Content-Type ヘッダー
 * @param fields - 文字列の保存先
 * @param files - ファイル名やサイズなどの保存先
 * @returns multipart 本文を解析する Busboy インスタンス
 * @throws Content-Type の形式や境界文字列が不正な場合
 */
function createParser(contentType: string, fields: Fields, files: Fields) {
  const parser = new Busboy({
    headers: { "content-type": contentType },
    limits: { fieldSize: MAX_BODY_BYTES },
  });

  parser.on("field", (key, fieldText) => append(fields, key, fieldText));
  parser.on("file", (key, stream, name, _encoding, type) => {
    const metadata = { name, type, size: 0 };
    append(files, key, metadata);
    stream.on("error", (error) => parser.destroy(error));
    stream.once("end", () => {
      metadata.size = stream.bytesRead;
    });
    stream.resume();
  });
  return parser;
}

/**
 * 本文の圧縮方式に合わせて展開処理を選ぶ。
 *
 * @param encoding - Content-Encoding の値。省略時は無圧縮
 * @returns 本文を展開するかそのまま通すストリーム
 * @throws 未対応の圧縮方式が指定された場合
 */
function createDecoder(encoding = "identity") {
  switch (encoding.toLowerCase()) {
    case "identity":
      return new PassThrough();
    case "gzip":
      return createGunzip();
    case "deflate":
      return createInflate();
    case "br":
      return createBrotliDecompress();
    default:
      throw Object.assign(new Error("未対応の圧縮形式です"), { status: 415 });
  }
}

/**
 * 展開後の本文を合計し、上限を超えるとステータス 413 のエラーを通知する。
 *
 * @returns 本文サイズを監視する変換ストリーム
 */
function limitBody() {
  let bytes = 0;
  return new Transform({
    /**
     * 受信したデータを累計し、容量の範囲内なら次の処理に渡す。
     *
     * @param chunk - 今回受け取ったバイト列
     * @param _encoding - ストリームが渡す文字コード。バイト列なので使用しない
     * @param callback - 受信データまたは容量超過を通知する関数
     */
    transform(chunk: Buffer, _encoding, callback) {
      bytes += chunk.length;
      if (bytes > MAX_BODY_BYTES) {
        callback(Object.assign(new Error("multipartの容量超過です"), { status: 413 }));
        return;
      }
      callback(null, chunk);
    },
  });
}

/**
 * 圧縮を展開しながら容量を確認し、フォームの各項目を読み込む。
 *
 * @param req - multipart 形式のリクエスト
 * @returns 文字列の項目とファイル情報
 * @throws 形式や容量が不正な場合、または受信中に切断された場合
 */
async function readMultipart(req: Request) {
  const fields: Fields = Object.create(null);
  const files: Fields = Object.create(null);
  const parser = createParser(req.get("Content-Type")!, fields, files);
  const decoder = createDecoder(req.get("Content-Encoding"));

  // 本文の受信が終わる前に切断された場合は展開処理を中止する。
  const onClose = () => {
    if (!req.complete) decoder.destroy(new Error("受信中に切断されました"));
  };
  req.once("close", onClose);
  try {
    // pipeline は解析に失敗すると、渡されたストリームを破棄する。
    // リクエストまで破棄するとクライアントにエラーレスポンスを返せなくなるため、req は pipeline に直接渡さない。
    await pipeline(req.pipe(decoder), limitBody(), parser);
    return { fields, files };
  } finally {
    req.off("close", onClose);
    req.unpipe(decoder);
  }
}

/**
 * ファイル本体を保存せずに読み流し、文字列とファイル情報をログ・条件判定に渡す。
 *
 * @param req - フォームの本文を受け取るリクエスト
 * @param res - 解析したファイル情報を保持するレスポンス
 * @param next - 次の処理またはエラー処理へ渡す関数
 */
export const multipart: RequestHandler = async (req, res, next) => {
  if (!req.is("multipart/form-data")) return next();
  try {
    const { fields, files } = await readMultipart(req);
    req.body = fields;
    res.locals.files = files;
  } catch (error) {
    req.resume();
    if (error instanceof Error && "status" in error) return next(error);
    return next(Object.assign(new Error("multipartの形式が不正です"), { status: 400 }));
  }
  next();
};
