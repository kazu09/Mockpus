# 🐙Mockpus

対象バージョン **Mockpus v0.1.0-beta.1** <!-- mockpus-version -->

[English](README.md) · [利用ガイド](docs/README.md) · [コマンド一覧](docs/cli.md) · [AIプロンプト](docs/ai-guide.md)

Mockpus（モックパス）はモバイルアプリ開発用のローカルモックAPIサーバーです。アプリの接続先を一度設定すれば、YAMLやJSONを編集するだけで、空の一覧、通信の遅延、ログイン失敗などを再ビルドなしで確認できます。

OpenAPI 3.1でAPIを定義し、JSONファイルに本文を用意して、YAMLで返す応答を選びます。依存パッケージの導入後はオフラインで使えます。

## サンプルを動かす

Node.js 26とnpmを使います。nvmを利用している場合は `nvm install 26.15.0` で動作確認済みのバージョンを導入できます。リポジトリ直下で実行してください。

```sh
npm ci
npm start -- --project sample-user-management
```

起動したまま、別のターミナルでユーザー一覧を取得します。

```sh
curl -i http://127.0.0.1:3000/users
```

HTTP 200とユーザー2件が返り、起動側に通信ログが表示されます。[Swagger UI](http://127.0.0.1:3000/__docs) でAPIの仕様も確認できます。

## リトライを再現する

[settings/users.yaml](projects/sample-user-management/settings/users.yaml) の `GET /users` の設定だけを以下に置き換えます。`POST /users` は残してください。

```yaml
GET /users:
  sequence: [500, 500, normal]
```

ほかの端末から通信がない状態で先ほどのcurlを4回実行すると、**500 → 500 → 200 → 200** の順に応答します。最後の応答はそのまま維持されます。通常の応答に戻すには、設定を `GET /users: normal` の1行に置き換えます。

| 確認したい状態 | 同じファイルでの設定 |
|---|---|
| 空の一覧 | `GET /users: empty` |
| 認証切れ | `GET /users: 401` |
| ローディング表示 | `GET /users: { pattern: normal, delay: 3000 }` |
| 壊れたJSON | `GET /users: { fault: invalidJson }` |
| 通信切断 | `GET /users: { fault: disconnect }` |

一覧の中身は [normal.json](projects/sample-user-management/responses/users/get/normal.json) で編集できます。応答設定と外部JSONの変更は次の通信から反映されます。API定義を変更したら設定を再生成し、サーバーを再起動してください。停止は Ctrl+C です。

## アプリから接続する

| 接続元 | サンプルの接続先 |
|---|---|
| PC・iOS Simulator | `http://localhost:3000` |
| Android Emulator | `http://10.0.2.2:3000` |
| 実機 | `--lan` を付けて起動し、表示されたPCのLANアドレスを使用 |

架空のデータを使ってください。既定ではPC内からの接続のみ受け付けます。`--lan` は全IPv4インターフェースでAPIと仕様書を認証なしで公開するため、信頼できるネットワークで使ってください。[端末の接続方法](docs/mobile-testing.md) · [HTTPS](docs/https.md) · [ログとマスキング](docs/logging.md)

## サンプルプロジェクト

| プロジェクト | ポート | 試せること |
|---|---:|---|
| [ユーザー管理](projects/sample-user-management) | 3000 | リトライ、キー欠損、型不一致 |
| [ショッピング](projects/sample-shopping) | 3001 | 在庫切れ、注文失敗 |
| [SNS](projects/sample-social) | 3002 | ページネーション、画像アップロード、リクエストによる条件分岐 |

[自分のAPIを作る手順](docs/getting-started.md)と[複数APIの応答をまとめて切り替える方法](docs/scenarios.md)を用意しています。モデルや画面仕様からAPI定義、テストデータ、打鍵テストの観点を作る際は、[AIプロンプト](docs/ai-guide.md)も利用できます。

## ベータ版の制約

- [OpenAPI 3.1の一部](docs/api-definition.md)に対応しています。登録や更新では設定済みの応答を返し、その後の一覧取得に変更は反映されません。
- JavaScriptで正確に扱える範囲を超えた整数は値が変わることがあります。大きな数値のIDは実際の応答を確認してください。
- 末尾のスラッシュだけが異なるパスの併用は避けてください。`/__docs` はSwagger UI用です。外部スキーマ参照は検証後にSwagger UIでも確認してください。
- CLIのメッセージとサンプルのコメントは主に日本語です。

## 開発とテスト

```sh
npm run check
npm run validate
npm test
```

全テストの実行にはローカルポートと `req -addext` が使えるOpenSSLが必要です。ポートを開かずに単体テストを実行する場合は `npm run test:core` を使います。

[コードガイド](docs/architecture.md) · [トラブルシューティング](docs/troubleshooting.md) · [MITライセンス](LICENSE)
