import { parseArgs } from "node:util";
import { validatePort } from "../config/config.ts";
import { validateName } from "../shared/utils/validator.ts";


/**
 * コマンド名より後ろの引数を解析し、ポートとプロジェクト名を検証する。
 *
 * @param args - コマンド名を除いたオプションの配列
 * @returns プロジェクト名や数値に変換したポート番号を含むオプション
 * @throws 未知のオプションや不正な引数を指定した場合
 */
export function parseOptions(args: string[]) {
  const { values } = parseArgs({
    args,
    options: {
      project: { type: "string" },
      port: { type: "string" },
      scenario: { type: "string" },
      verbose: { type: "boolean" },
      lan: { type: "boolean" },
      https: { type: "boolean" },
      method: { type: "string" },
      status: { type: "string" },
      search: { type: "string" },
      ip: { type: "string" },
    },
  });
  const project = values.project ? validateName(values.project) : undefined;
  const port = values.port === undefined ? undefined : validatePort(Number(values.port));
  return { ...values, project, port };
}
