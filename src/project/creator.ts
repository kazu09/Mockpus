import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { stringify } from "yaml";

import { DEFAULT_CONFIG } from "../config/constants.ts";

/**
 * API が未定義のプロジェクトに初期設定と空のディレクトリを作る。
 *
 * @param root - 新しく作るプロジェクトのディレクトリ
 * @param title - OpenAPI の info.title に設定する名前
 * @throws ディレクトリが既に存在する場合や、初期ファイルを作成できない場合
 */
export function createProject(root: string, title: string) {
  mkdirSync(root);
  for (const directory of ["paths", "responses", "settings"]) {
    mkdirSync(join(root, directory));
  }

  const openApi = {
    openapi: "3.1.0",
    info: { title, version: "1.0.0" },
    paths: {},
  };
  writeFileSync(join(root, "config.yaml"), stringify(DEFAULT_CONFIG), { flag: "wx" });
  writeFileSync(join(root, "openapi.yaml"), stringify(openApi), { flag: "wx" });
}
