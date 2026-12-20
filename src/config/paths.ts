import { resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "../..");

/** カレントディレクトリに依存しないプロジェクトの格納先。 */
export const PROJECTS_DIR = resolve(ROOT, "projects");

/** 稼働中のサーバーの管理情報を格納するディレクトリ。 */
export const RUNTIME_DIR = resolve(ROOT, ".runtime");
