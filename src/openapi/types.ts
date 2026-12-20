/** ステータスとパターンの組み合わせで選択される応答例。 */
export type Example = {
  status: number;
  pattern: string;
  summary: string;
  headers: Record<string, string>;
  mediaType?: string;
  /** 送信時に再読込する外部ファイルの実パス。 */
  file?: string;
  /** インライン定義をシリアライズした JSON。 */
  body?: string;
};

/** HTTP メソッドとパスで識別する操作。key は設定 YAML のキーと一致する。 */
export type Route = {
  key: string;
  id: string;
  group: string;
  summary: string;
  method: string;
  path: string;
  expressPath: string;
  examples: Example[];
};

/** ルートディレクトリと解決済みの OpenAPI 操作一覧。 */
export type Project = { root: string; title: string; routes: Route[] };
