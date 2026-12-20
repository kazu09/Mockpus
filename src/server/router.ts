import express, { type Express } from "express";
import { requestLogger } from "../middleware/requestLogger.ts";
import { multipart } from "../middleware/multipart.ts";
import { errorHandler, notFound } from "../middleware/errorHandler.ts";
import { createSelector } from "../response/selector.ts";
import { sendResponse } from "../response/sender.ts";
import { registerDocs } from "../openapi/swagger.ts";
import type { Project } from "../openapi/types.ts";
import type { LogOptions } from "../logger/types.ts";

/**
 * API ごとにリクエストを照合し、選択した応答を送る処理を登録する。
 *
 * @param app - ルートを登録する Express アプリ
 * @param project - 登録する API を含むプロジェクト
 * @param selector - リクエストに応じて応答を選ぶ処理
 * @throws Express がパスを登録できない場合
 */
function registerRoutes(
  app: Express,
  project: Project,
  selector: ReturnType<typeof createSelector>
) {
  // GET は明示的な HEAD がない場合のみ HEAD にも応答する。
  const routes = [...project.routes].sort(
    (a, b) => Number(b.method === "HEAD") - Number(a.method === "HEAD")
  );
  for (const route of routes) {
    app.all(route.expressPath, async (req, res, next) => {
      if (req.method !== route.method && !(req.method === "HEAD" && route.method === "GET"))
        return next();
      const step = selector.select(route.key, {
        params: req.params,
        query: req.query,
        headers: req.headers,
        body: req.body,
        files: res.locals.files,
      });
      Object.assign(res.locals, {
        params: req.params,
        pattern: step.fault ?? step.pattern,
        delay: step.delay,
      });
      await sendResponse(project.root, res, step);
    });
  }
}

/**
 * 仕様書、通信ログ、入力解析、モック操作、エラー処理の順で登録する。
 *
 * @param project - API 定義を含むプロジェクト
 * @param log - 通信ログの表示・保存設定
 * @param scenario - 起動時に優先するシナリオ名
 * @returns 設定済みの Express アプリと応答選択用のオブジェクト
 * @throws 初期設定の読み込みやルートの登録に失敗した場合
 */
export function createApp(project: Project, log: LogOptions, scenario?: string) {
  const app = express();
  const selector = createSelector(project, scenario);
  app.disable("x-powered-by");
  app.disable("etag");
  app.enable("case sensitive routing");
  registerDocs(app, project.root);
  app.use(requestLogger(log, project.root));
  app.use(express.json({ limit: "2mb", strict: false }));
  app.use(express.urlencoded({ extended: false }));
  app.use(express.text({ type: "text/*" }));
  app.use(multipart);

  registerRoutes(app, project, selector);
  app.use(notFound);
  app.use(errorHandler);
  return { app, selector };
}
