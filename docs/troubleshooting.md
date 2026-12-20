# 困ったときの確認手順

対象バージョン **Mockpus v0.1.0-beta.1** <!-- mockpus-version -->

[English](en/troubleshooting.md) · [ガイド](README.md)

まず `npm run status` で実際のポートを確認し、対象の名前で `npm run validate -- --project my-app` を実行します。

| 症状 | 確認すること |
|---|---|
| 操作がありません | create 直後なら [API を追加](api-definition.md) し generate を実行 |
| ポートが使用中 | `--port 3010` など空きポートで起動 |
| 未定義のAPIです | メソッド、大文字小文字、パスを照合。`/users/{id}` は `/users/42` で呼ぶ |
| 500 | `curl -i` で `X-Mock-Error: true` があれば本文ファイルや起動側ログを確認。なければ選択中の応答を確認 |
| 設定が反映されない | 起動時の `--scenario`、シナリオの all、YAML エラーを確認。API定義変更時は再生成と再起動 |
| 端末だけ接続できない | [接続先](mobile-testing.md)、同一LAN、ファイアウォール、アプリの通信許可、HTTPとHTTPSの違いを確認 |
| 通信ログが見えない | curl 側ではなく起動側を見る。履歴検索には事前に [保存設定](logging.md) が必要 |
| 証明書エラー | 有効期限、接続先IP、開発用クライアントの[信頼設定](https.md)を確認 |

`validate` はJSONの型とアプリのモデルの一致までは確認しません。デコード失敗時は実際の本文とモデルを比較します。
