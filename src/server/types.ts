/** 起動引数で上書きできるサーバー設定。 */
export type StartOptions = {
  port?: number | undefined;
  https?: boolean | undefined;
  lan?: boolean | undefined;
  verbose?: boolean | undefined;
  scenario?: string | undefined;
};

/** 同じ作業ディレクトリから管理するサーバーの識別情報。 */
export type RecordInfo = {
  project: string;
  port: number;
  pid: number;
  since: number;
  control: number;
  token: string;
};
