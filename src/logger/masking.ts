const MAX_DEPTH = 20;
// 項目名に | で区切った語のどれかが含まれれば伏せる。i で大文字小文字を区別しない。
const SENSITIVE_KEY =
  // [-_]? はハイフンか下線が0個か1個。apiKey、api-key、api_key のすべてに一致する。
  /authorization|cookie|password|passwd|secret|token|api[-_]?key|email|phone|session/i;

/**
 * 機密項目を伏せたコピーを作り、応答に使う元データは変更しない。
 * 
 * @param logData - マスキング対象の通信ログ。
 * @param extra - 追加で伏せる項目名の一覧（小文字）。
 * @param depth - 現在の階層の深さ。
 * @returns 機密項目を伏せたログデータ。
 */
export function maskSensitiveFields(logData: unknown, extra: string[] = [], depth = 0): unknown {
  if (depth > MAX_DEPTH) return "[omitted]";
  if (Array.isArray(logData)) return logData.map((item) => maskSensitiveFields(item, extra, depth + 1));
  if (!logData || typeof logData !== "object") return logData;
  return Object.fromEntries(
    Object.entries(logData).map(([key, item]) => [
      key,
      SENSITIVE_KEY.test(key) || extra.includes(key.toLowerCase())
        ? "***"
        : maskSensitiveFields(item, extra, depth + 1),
    ])
  );
}
