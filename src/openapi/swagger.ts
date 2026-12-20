import type { Express } from "express";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { loadDataFile, resolveLocalPath } from "../shared/utils/fileLoader.ts";
import { validateObject } from "../shared/utils/validator.ts";

const assets = dirname(createRequire(import.meta.url).resolve("swagger-ui-dist/package.json"));

/**
 * Swagger UI の表示に使うローカル参照を展開する。
 *
 * @param root - 対象プロジェクトのルートディレクトリ
 * @returns 参照先を展開した OpenAPI 文書
 * @throws 仕様書や参照先が読み込めない場合や、循環参照がある場合
 */
export function apiDocument(root: string) {
  const active = new Set<string>();
  /**
   * 仕様書の各項目をたどり、外部 YAML と JSON の参照を展開する。
   *
   * @param schemaNode - 現在処理している定義の一部
   * @param base - 参照元ファイルのディレクトリ
   * @returns ローカル参照を展開した項目
   * @throws 参照先が不正な場合や、循環参照がある場合
   */
  function expand(schemaNode: unknown, base: string): unknown {
    if (Array.isArray(schemaNode)) return schemaNode.map((item) => expand(item, base));
    if (!schemaNode || typeof schemaNode !== "object") return schemaNode;
    const obj = validateObject(schemaNode, "OpenAPI");
    if (typeof obj.$ref === "string" && !obj.$ref.startsWith("#")) {
      const file = resolveLocalPath(root, obj.$ref, base);
      // 参照先の末尾（$）が .yaml か .yml かを確認する。a? は a を省略できるという意味。
      if (!/\.ya?ml$/.test(file) || active.has(file)) throw Error("未対応の参照: " + obj.$ref);
      active.add(file);
      const out = expand(loadDataFile(file), dirname(file));
      active.delete(file);
      return out;
    }
    if (typeof obj.externalValue === "string") {
      const { externalValue, ...other } = obj;
      const file = resolveLocalPath(root, externalValue, base);
      return file.endsWith(".json") ? { ...other, value: loadDataFile(file) } : other;
    }
    return Object.fromEntries(
      Object.entries(obj).map(([key, v]) => [
        key,
        key === "example" || key === "value" ? v : expand(v, base),
      ])
    );
  }
  return expand(loadDataFile(resolveLocalPath(root, "openapi.yaml")), root);
}

/**
 * 公開する仕様書と静的ファイルを限定し、閲覧専用の Swagger UI を登録する。
 *
 * @param app - ドキュメントの URL を登録する Express アプリ
 * @param root - 仕様書を読み込むプロジェクトのルートディレクトリ
 */
export function registerDocs(app: Express, root: string) {
  const html = `<!doctype html><html lang="ja"><meta charset="UTF-8"><title>Mock API | OpenAPI</title>
<link rel="stylesheet" href="/__docs/swagger-ui.css">
<div id="swagger-ui"></div><script src="/__docs/swagger-ui-bundle.js"></script>
<script>SwaggerUIBundle({url:"/__docs/openapi.json",dom_id:"#swagger-ui",validatorUrl:null,
supportedSubmitMethods:[],tryItOutEnabled:false,deepLinking:true})</script></html>`;
  app.get("/__docs", (_req, res) => {
    res.set(
      "Content-Security-Policy",
      "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'"
    );
    res.type("html").send(html);
  });
  app.get("/__docs/openapi.json", (_req, res) => res.json(apiDocument(root)));
  for (const asset of ["swagger-ui.css", "swagger-ui-bundle.js"]) {
    app.get("/__docs/" + asset, (_req, res) => res.sendFile(join(assets, asset)));
  }
}
