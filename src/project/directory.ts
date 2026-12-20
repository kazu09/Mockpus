import { mkdirSync, readdirSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { PROJECTS_DIR } from "../config/paths.ts";
import { resolveLocalPath } from "../shared/utils/fileLoader.ts";
import { validateName } from "../shared/utils/validator.ts";
import { createProject } from "./creator.ts";

/**
 * 既存プロジェクトの実パスを格納先の範囲内で解決する。
 *
 * @param project - 既存のプロジェクト名
 * @returns プロジェクトの実パス
 * @throws 名前が不正な場合や、格納先の中にプロジェクトが見つからない場合
 */
export function projectDirectory(project: string) {
  return resolveLocalPath(PROJECTS_DIR, validateName(project));
}

/**
 * OpenAPI 定義が存在するディレクトリだけを列挙する。
 *
 * @returns OpenAPI 定義を持つプロジェクト名の一覧
 * @throws プロジェクトの格納先を読み取れない場合
 */
export function listProjects() {
  return readdirSync(PROJECTS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(resolve(PROJECTS_DIR, d.name, "openapi.yaml")))
    .map((d) => d.name);
}

/**
 * 指定名でプロジェクトを作成する。既存のディレクトリは上書きしない。
 *
 * @param project - 作成するプロジェクト名
 * @throws 名前が不正な場合や、初期ファイルを作成できない場合
 */
export function initializeProject(project: string) {
  const path = resolve(PROJECTS_DIR, validateName(project));
  if (existsSync(path)) throw Error("既に存在します: " + project);
  mkdirSync(PROJECTS_DIR, { recursive: true });
  createProject(path, project);
}
