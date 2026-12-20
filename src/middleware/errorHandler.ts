import type { ErrorRequestHandler, RequestHandler } from "express";

/**
 * パスと HTTP メソッドに一致する API がない場合に 404 を返す。
 *
 * @param _request - 受信したリクエスト。この処理では内容を参照しない。
 * @param response - エラー本文を送信し、詳細ログ用にも保持するレスポンス。
 */
export const notFound: RequestHandler = (_request, response) => {
  response.locals.body = { error: "未定義のAPIです" };
  response.status(404).json(response.locals.body);
};

/**
 * リクエストの解析やモックの読み込みで発生したエラーを JSON で返す。
 * 設定で意図的に返すエラーと区別できるよう、X-Mock-Error ヘッダーを付ける。
 *
 * @param error - 先行する処理で発生したエラー。
 * @param _request - 受信したリクエスト。Express が引数の数でエラー処理を判別するため省略しない。
 * @param response - クライアントへの送信状況を確認し、エラーを返すためのレスポンス。
 * @param forwardError - 次のエラー処理に引き継ぐために Express が渡す関数。
 */
export const errorHandler: ErrorRequestHandler = (error, _request, response, forwardError) => {
  // 送信開始後はステータスやヘッダーを変更できないため、Express の標準エラー処理に任せる。
  if (response.headersSent) return forwardError(error);

  const status = [400, 413, 415].includes(error.status) ? error.status : 500;
  if (status === 500) console.error("Mock API:", error.code ?? error.name);
  response.locals.body = {
    error: status === 500 ? "モックの読み込み失敗" : "リクエスト形式を確認してください",
  };
  response
    .status(status)
    .type("application/json")
    .set("X-Mock-Error", "true")
    .json(response.locals.body);
};
