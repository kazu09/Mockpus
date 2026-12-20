# レスポンスの切り替え

対象バージョン **Mockpus v0.1.0-beta.1** <!-- mockpus-version -->

[English](en/response-settings.md) · [ガイド](README.md)

`sample-user-management/settings/users.yaml` の該当キーだけを置き換えます。ほかのメソッドは残してください。候補はファイル内のコメントと `paths/users.yaml` で確認できます。

```yaml
GET /users:
  status: 200
  pattern: empty
  delay: 1500
```

次の `GET /users` は1.5秒後に空配列を返します。以下はそれぞれ独立した指定です。

| 設定 | 結果 |
|---|---|
| `GET /users: normal` | 通常の一覧 |
| `GET /users: 401` | 定義済みの認証エラー |
| `GET /users: { delay: [100, 500] }` | 100〜500ミリ秒のランダムな遅延 |
| `GET /users: { fault: disconnect }` | 応答前に切断 |
| `GET /users: { fault: invalidJson }` | 壊れたJSONを送信 |
| `GET /users: { sequence: [500, 500, normal] }` | 2回失敗後、成功を維持 |

ステータスは整数、パターンは文字列です。同名の候補が複数あれば両方を指定します。省略時は200、最初の2xx、先頭の順に選び、その中で normal を優先します。遅延は0〜600000ミリ秒で、0で全体設定を解除します。

`sequence` の位置は同じサーバーの全端末で共有します。応答設定の変更や再起動で先頭に戻ります。`rules` との併用はできません。`invalidJson` は本文がある JSON 応答用です。HEAD には使えません。

JSON 本文は送信時に読み直します。保存した JSON が不正なら500になります。設定の読込失敗時は直前の正常な設定を維持します。[条件分岐](mobile-testing.md)と[シナリオ](scenarios.md)も参照してください。
