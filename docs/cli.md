# コマンド一覧

対象バージョン **Mockpus v0.1.0-beta.1** <!-- mockpus-version -->

[English](en/cli.md) · [ガイド](README.md)

リポジトリ直下で実行します。npm のスクリプト名の後の `--` は、続くオプションをツールに渡す区切りです。以下は目的ごとに選んでください。

| コマンド | 用途 |
|---|---|
| `npm run list` | プロジェクト名と設定上のポートを表示 |
| `npm run create -- --project my-app` | 空のプロジェクトを作成 |
| `npm run generate -- --project my-app` | 不足するJSONと設定、補完スキーマを生成 |
| `npm run validate -- --project my-app` | 定義と全シナリオを検証。引数なしなら全プロジェクト |
| `npm start -- --project my-app` | 手前のターミナルで起動。Ctrl+C で終了 |
| `npm run dev -- --project my-app` | src 内の TypeScript 変更時に再起動 |
| `npm run status` | 稼働中のポート・PID・経過秒数と停止中のプロジェクト |
| `npm run restart -- --port 3010` | 元の起動引数で再起動を要求 |
| `npm run stop -- --project my-app` | 1台を停止 |
| `npm run stop:all` | この作業ディレクトリで管理する全サーバーに停止を要求 |
| `npm run logs -- --project my-app` | [保存ログを検索](logging.md) |
| `npm run cert -- --project my-app` | [開発用証明書を作成](https.md) |

## 起動オプション

```sh
npm start -- --project sample-social --port 3012 --scenario mobile --verbose
```

`start` と `dev` では `--port`、`--scenario`、`--verbose`、`--https`、`--lan` で[設定](configuration.md)を上書きできます。`--lan` は全IPv4インターフェースに認証なしで公開します。

`stop` と `restart` は `--project` または `--port` で1台に絞ります。要求の受付後、完了は起動側のログか `status` で確認します。`validate` の APIs はメソッドとパスの組の数です。

## 開発用

`npm run check` は型チェック、`npm run test:core` はポート不要の単体テスト、`npm test` は統合テストを含む全テストです。統合テストにはローカルポートと OpenSSL が必要です。
